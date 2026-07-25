import os
import json
import logging
import re
from uuid import UUID
from datetime import datetime, timedelta
from typing import Dict, Any, List
from fastapi import HTTPException
from sqlalchemy.orm import Session
import google.generativeai as genai
from app.core.config import settings
from app.database.models import Student, FoodStall, Category, MenuItem, Order
from app.repositories.stall_repo import stall_repo, menu_item_repo
from app.repositories.order_repo import order_repo
from app.services.order_service import order_service
from app.services.recommendation_service import recommendation_service
from app.services.slot_service import slot_service
from app.ai.rag.rag_engine import rag_engine
from app.schemas.order import OrderCreate, OrderItemCreate

logger = logging.getLogger(__name__)
PROMPTS_DIR = os.path.abspath(os.path.join(os.path.dirname(os.path.dirname(__file__)), "prompts"))

def load_prompt(filename: str) -> str:
    """Helper to load system prompts from app/prompts folder."""
    try:
        path = os.path.join(PROMPTS_DIR, filename)
        with open(path, "r", encoding="utf-8") as f:
            data = json.load(f)
        return data["system_prompt"]
    except Exception as e:
        logger.error(f"Error loading prompt file {filename}: {str(e)}")
        return "You are a helpful AI assistant."

class SessionManager:
    """Stores multi-step conversation state per phone number."""
    def __init__(self):
        self.sessions: Dict[str, Dict[str, Any]] = {}

    def get_session(self, phone: str) -> Dict[str, Any]:
        if phone not in self.sessions:
            self.sessions[phone] = {
                "selected_stall_id": None,
                "selected_stall_name": None,
                "selected_category": None,
                "selected_food_item_id": None,
                "selected_food_name": None,
                "selected_price": None,
                "quantity": None,
                "pickup_time": None,
                "step": "NONE",
                "cached_stalls": [],
                "cached_categories": [],
                "cached_items": []
            }
        return self.sessions[phone]

    def reset_flow(self, phone: str, keep_stall: bool = True):
        sess = self.get_session(phone)
        stall_id = sess["selected_stall_id"] if keep_stall else None
        stall_name = sess["selected_stall_name"] if keep_stall else None
        sess.update({
            "selected_stall_id": stall_id,
            "selected_stall_name": stall_name,
            "selected_category": None,
            "selected_food_item_id": None,
            "selected_food_name": None,
            "selected_price": None,
            "quantity": None,
            "pickup_time": None,
            "step": "NONE",
            "cached_stalls": [],
            "cached_categories": [],
            "cached_items": []
        })

session_mgr = SessionManager()

class AIAgent:
    def is_gemini_active(self) -> bool:
        """Verify if a valid Gemini API key is configured."""
        return bool(
            settings.GEMINI_API_KEY 
            and settings.GEMINI_API_KEY != "YOUR_GEMINI_API_KEY"
            and settings.GEMINI_API_KEY != ""
        )

    def _extract_entities_with_gemini(self, message: str) -> Dict[str, Any]:
        """Extract food items, quantities, and pickup time using Gemini and entity_extraction.json."""
        try:
            genai.configure(api_key=settings.GEMINI_API_KEY)
            now = datetime.now()
            current_date_str = now.strftime("%Y-%m-%d")
            current_day_name = now.strftime("%A")
            
            system_prompt_template = load_prompt("entity_extraction.json")
            system_prompt = system_prompt_template.replace("{current_date}", current_date_str).replace("{current_day_of_week}", current_day_name)
            
            model = genai.GenerativeModel(
                model_name=settings.GEMINI_MODEL,
                generation_config={
                    "temperature": 0.1,
                    "response_mime_type": "application/json"
                }
            )
            prompt = f"{system_prompt}\n\nUser Message: {message}"
            res = model.generate_content(prompt)
            data = json.loads(res.text.strip())
            return data
        except Exception as e:
            logger.error(f"Gemini entity extraction failed: {str(e)}")
            return {}

    def route_message(self, db: Session, phone_number: str, message: str) -> str:
        """
        Main entry point for incoming WhatsApp / Simulator text messages.
        Enforces shop-context stateful multi-step ordering flow.
        """
        normalized_msg = message.strip().lower()
        session = session_mgr.get_session(phone_number)
        current_step = session.get("step", "NONE")
        clean_phone = phone_number.strip()
        alt_phone = "+" + clean_phone if not clean_phone.startswith("+") else clean_phone[1:]
        student = db.query(Student).filter(
            (Student.phone_number == clean_phone) | (Student.phone_number == alt_phone)
        ).first()

        # 1. Greetings / Help / Reset Trigger
        if self._is_greeting(normalized_msg):
            return self._start_stall_selection_flow(db, session)

        if normalized_msg in ["help", "info", "commands"]:
            return self._handle_help_command(session)

        # 2. Check override intents (e.g. asking a question, status, recommendations)
        # We detect the intent first so explicit commands always take precedence over multi-step selections.
        intent = self._detect_intent(message)
        logger.info(f"Routed message intent: {intent} (Session Stall: {session.get('selected_stall_name')}, Step: {current_step})")

        # Specific commands override any flow step
        if intent == "view_menu":
            return self._start_stall_selection_flow(db, session)
        elif intent == "food_availability":
            return self._handle_food_availability(db, session, message)
        elif intent == "order_status" and student:
            return self._handle_order_status(db, student)
        elif intent == "view_history" and student:
            return self._handle_view_history(db, student)
        elif intent == "recommendation":
            return self._handle_recommendations(db, session, message)
        elif intent == "faq":
            return self._handle_faq(message)
        elif intent == "cancel_order" and student:
            return self._handle_cancel_order_intent(db, student, session, message)
        elif intent == "modify_order" and student:
            return self._handle_modify_order_intent(db, student, session, message)
        elif intent == "time_slots":
            return self._handle_available_time_slots(db, session)
        elif intent == "book_food":
            return self._handle_book_food(db, student, session, message)

        # 3. Check Active Multi-Step Flow Steps (Fallback for index/selection replies)
        if current_step == "AWAITING_STALL":
            return self._process_stall_selection(db, session, message)

        if current_step == "AWAITING_CATEGORY":
            return self._process_category_selection(db, session, message)

        if current_step == "AWAITING_FOOD":
            return self._process_food_selection(db, session, message, phone_number)

        if current_step == "AWAITING_QUANTITY":
            return self._process_quantity_input(session, message)

        if current_step == "AWAITING_TIME":
            if not student:
                return "❌ Student account not registered. Please register to complete booking."
            return self._process_time_and_confirm(db, student, session, message)

        if current_step == "AWAITING_CANCEL_SELECTION" and student:
            return self._process_cancel_selection(db, student, session, message)

        if current_step == "AWAITING_MODIFY_SELECTION":
            return self._process_modify_selection(session, message)

        if current_step == "AWAITING_MODIFY_TIME" and student:
            return self._process_modify_time(db, student, session, message)

        # 4. Fallback selection by index or name when shop is already selected
        if session.get("selected_stall_id") and not self._is_intent_keyword(normalized_msg):
            if session.get("selected_category"):
                food_reply = self._process_food_selection(db, session, message, phone_number)
                if not food_reply.startswith("❌ Invalid"):
                    return food_reply
            cat_reply = self._process_category_selection(db, session, message)
            if not cat_reply.startswith("❌ Invalid"):
                return cat_reply

        return self._handle_conversation(message)

    def _handle_book_food(self, db: Session, student: Student, session: Dict[str, Any], message: str) -> str:
        """
        Processes direct pre-booking flow from a detailed message.
        Attempts to resolve food stall, category, item, quantity, and time.
        """
        extracted = {}
        if self.is_gemini_active():
            extracted = self._extract_entities_with_gemini(message)
        
        # 1. Resolve Food Stall
        stalls = db.query(FoodStall).filter(FoodStall.is_open == True).all()
        selected_stall = None

        # Try to match from Gemini extracted stall_name
        gemini_stall = extracted.get("stall_name")
        if gemini_stall:
            for s in stalls:
                if gemini_stall.lower() in s.name.lower() or s.name.lower() in gemini_stall.lower():
                    selected_stall = s
                    break

        # Fallback substring match on the user message
        if not selected_stall:
            for s in stalls:
                # Remove common prefixes like BH1 to match "Tripti"
                words = [w.lower() for w in s.name.split() if len(w) > 2]
                if s.name.lower() in message.lower() or any(w in message.lower() for w in words):
                    selected_stall = s
                    break

        # If we already have a selected stall in session and didn't find a new one, keep the session one
        if not selected_stall and session.get("selected_stall_id"):
            try:
                selected_stall = db.query(FoodStall).filter(FoodStall.id == UUID(session["selected_stall_id"])).first()
            except Exception:
                pass

        if not selected_stall:
            # No stall matched. Start stall selection flow
            return self._start_stall_selection_flow(db, session)

        # Set selected stall context in session
        session["selected_stall_id"] = str(selected_stall.id)
        session["selected_stall_name"] = selected_stall.name

        # 2. Resolve Food Item
        extracted_items = extracted.get("items", [])
        food_name_query = ""
        extracted_qty = None
        extracted_time = extracted.get("pickup_time")

        if extracted_items:
            food_name_query = extracted_items[0].get("food_name", "")
            extracted_qty = extracted_items[0].get("quantity")

        # Fallback local regex parsing for quantity if not extracted by Gemini
        if not extracted_qty:
            WORD_TO_NUM = {"one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6, "seven": 7, "eight": 8, "nine": 9, "ten": 10}
            msg_lower = message.lower()
            for word, num in WORD_TO_NUM.items():
                if f"{word} " in msg_lower or f" {word}" in msg_lower:
                    extracted_qty = num
                    break
            if not extracted_qty:
                match = re.search(r"\b(\d+)\b", msg_lower)
                if match:
                    extracted_qty = int(match.group(1))

        # Fallback local regex parsing for pickup time if not extracted by Gemini
        if not extracted_time:
            time_match = re.search(r"(\d{1,2}:\d{2})", message)
            if time_match:
                extracted_time = time_match.group(1)

        # Retrieve menu items for the selected stall to perform matching
        menu_items = db.query(MenuItem).filter(
            MenuItem.stall_id == selected_stall.id,
            MenuItem.is_available == True
        ).all()

        selected_item = None
        
        # Match using the extracted food name query
        if food_name_query:
            for item in menu_items:
                if item.name.lower() in food_name_query.lower() or food_name_query.lower() in item.name.lower():
                    selected_item = item
                    break

        # Fallback: Match by checking if any menu item name is in the user message
        if not selected_item:
            # Sort items by length of name descending to match longer names first
            sorted_items = sorted(menu_items, key=lambda x: len(x.name), reverse=True)
            for item in sorted_items:
                if item.name.lower() in message.lower():
                    selected_item = item
                    break

        if not selected_item:
            # We matched the stall but not the specific food item.
            # Transition to category selection
            categories = db.query(Category).filter(Category.stall_id == selected_stall.id).order_by(Category.name).all()
            cat_names = [c.name for c in categories] if categories else []
            if not cat_names:
                cat_strings = db.query(MenuItem.category).filter(
                    MenuItem.stall_id == selected_stall.id,
                    MenuItem.is_available == True
                ).distinct().all()
                cat_names = [c[0] for c in cat_strings]

            session["cached_categories"] = cat_names
            session["step"] = "AWAITING_CATEGORY"

            lines = [
                f"📍 *{selected_stall.name}* selected!",
                "🔍 We couldn't match the specific food item. Please choose a category to browse:"
            ]
            numbers_map = ["1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣", "6️⃣", "7️⃣", "8️⃣", "9️⃣", "🔟"]
            for idx, cat_name in enumerate(cat_names):
                emoji = numbers_map[idx] if idx < len(numbers_map) else f"{idx+1}."
                lines.append(f"{emoji} {cat_name}")

            return "\n".join(lines)

        # Set food item context in session
        session["selected_food_item_id"] = str(selected_item.id)
        session["selected_food_name"] = selected_item.name
        session["selected_price"] = float(selected_item.price)
        session["selected_category"] = selected_item.category

        if extracted_qty and extracted_qty > 0:
            session["quantity"] = extracted_qty
        if extracted_time:
            session["pickup_time"] = extracted_time

        # Determine next step
        if session.get("quantity") and session.get("pickup_time"):
            if not student:
                return "❌ Student account not registered. Please register to complete booking."
            return self._process_time_and_confirm(db, student, session, session["pickup_time"])

        if not session.get("quantity"):
            session["step"] = "AWAITING_QUANTITY"
            return f"How many *{selected_item.name}* (₹{selected_item.price:.2f}) would you like to order?"

        session["step"] = "AWAITING_TIME"
        return f"What time would you like to pick up your order? (e.g. 12:30 or 13:15):"

    def _is_greeting(self, msg: str) -> bool:
        greetings = {"hi", "hello", "hey", "good morning", "good afternoon", "yo", "start", "menu", "reset"}
        clean_msg = msg.strip("?,.!")
        if clean_msg in greetings:
            return True
        
        words = [w.strip("?,.!") for w in msg.split() if w]
        if len(words) <= 2 and words[0] in greetings:
            return True
            
        return False

    def _is_intent_keyword(self, msg: str) -> bool:
        keywords = ["status", "history", "help", "recommend", "rules", "search", "availability"]
        return any(k in msg for k in keywords)

    def _start_stall_selection_flow(self, db: Session, session: Dict[str, Any]) -> str:
        stalls = db.query(FoodStall).filter(FoodStall.is_open == True).all()
        if not stalls:
            return "🏪 Sorry, all food stalls are currently closed."

        session["cached_stalls"] = stalls
        session["step"] = "AWAITING_STALL"

        numbers_map = ["1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣"]
        lines = ["Welcome 👋", "\nChoose a food stall:"]
        for idx, stall in enumerate(stalls):
            emoji = numbers_map[idx] if idx < len(numbers_map) else f"{idx+1}."
            lines.append(f"{emoji} {stall.name}")

        return "\n".join(lines)

    def _process_stall_selection(self, db: Session, session: Dict[str, Any], message: str) -> str:
        msg = message.strip()
        stalls: List[FoodStall] = session.get("cached_stalls", [])
        if not stalls:
            stalls = db.query(FoodStall).filter(FoodStall.is_open == True).all()

        selected_stall = None
        if msg.isdigit():
            idx = int(msg) - 1
            if 0 <= idx < len(stalls):
                selected_stall = stalls[idx]
        else:
            for s in stalls:
                if s.name.lower() in msg.lower() or msg.lower() in s.name.lower():
                    selected_stall = s
                    break

        if not selected_stall:
            stall_names = ", ".join([f"'{s.name}'" for s in stalls])
            return f"❌ Please select a valid stall by entering its number (e.g. 1) or name ({stall_names})."

        # Remember selected shop
        session["selected_stall_id"] = str(selected_stall.id)
        session["selected_stall_name"] = selected_stall.name

        # Query categories for selected stall ONLY
        categories = db.query(Category).filter(Category.stall_id == selected_stall.id).order_by(Category.name).all()
        if not categories:
            # Fallback to unique MenuItem.category strings for this stall
            cat_strings = db.query(MenuItem.category).filter(
                MenuItem.stall_id == selected_stall.id,
                MenuItem.is_available == True
            ).distinct().all()
            cat_names = [c[0] for c in cat_strings]
        else:
            cat_names = [c.name for c in categories]

        session["cached_categories"] = cat_names
        session["step"] = "AWAITING_CATEGORY"

        lines = [f"📍 *{selected_stall.name}* selected!\n", "Choose a category:"]
        numbers_map = ["1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣", "6️⃣", "7️⃣", "8️⃣", "9️⃣", "🔟"]
        for idx, cat_name in enumerate(cat_names):
            emoji = numbers_map[idx] if idx < len(numbers_map) else f"{idx+1}."
            lines.append(f"{emoji} {cat_name}")

        return "\n".join(lines)

    def _process_category_selection(self, db: Session, session: Dict[str, Any], message: str) -> str:
        msg = message.strip()
        stall_id = session.get("selected_stall_id")
        cat_names: List[str] = session.get("cached_categories", [])

        if not cat_names and stall_id:
            categories = db.query(Category).filter(Category.stall_id == stall_id).order_by(Category.name).all()
            cat_names = [c.name for c in categories]

        selected_cat = None
        if msg.isdigit():
            idx = int(msg) - 1
            if 0 <= idx < len(cat_names):
                selected_cat = cat_names[idx]
        else:
            for cn in cat_names:
                if cn.lower() in msg.lower() or msg.lower() in cn.lower():
                    selected_cat = cn
                    break

        if not selected_cat:
            return f"❌ Invalid category choice. Please reply with a valid category number or name."

        session["selected_category"] = selected_cat

        # Query menu items ONLY for selected stall and selected category
        items = db.query(MenuItem).filter(
            MenuItem.stall_id == stall_id,
            MenuItem.category == selected_cat,
            MenuItem.is_available == True
        ).all()

        if not items:
            return f"📂 No items currently available in *{selected_cat}* for {session.get('selected_stall_name')}."

        session["cached_items"] = items
        session["step"] = "AWAITING_FOOD"

        lines = [f"📂 *{selected_cat}* ({session.get('selected_stall_name')}):\n"]
        for idx, item in enumerate(items):
            veg_tag = "🟢 Veg" if item.is_veg else "🔴 Non-Veg"
            lines.append(f"{idx+1}️⃣ *{item.name}* - ₹{item.price:.2f} ({veg_tag})")

        lines.append("\nPlease select a dish by number or name:")
        return "\n".join(lines)

    def _process_food_selection(self, db: Session, session: Dict[str, Any], message: str, phone_number: str) -> str:
        msg = message.strip()
        items: List[MenuItem] = session.get("cached_items", [])
        stall_id = session.get("selected_stall_id")
        category = session.get("selected_category")

        if not items and stall_id:
            items = db.query(MenuItem).filter(
                MenuItem.stall_id == stall_id,
                MenuItem.category == category,
                MenuItem.is_available == True
            ).all()

        selected_item = None
        extracted_qty = None
        extracted_time = None

        if self.is_gemini_active():
            extracted = self._extract_entities_with_gemini(message)
            extracted_items = extracted.get("items", [])
            if extracted_items:
                food_name = extracted_items[0].get("food_name", "")
                qty = extracted_items[0].get("quantity")
                time_val = extracted.get("pickup_time")
                
                # Match food item
                for item in items:
                    if item.name.lower() in food_name.lower() or food_name.lower() in item.name.lower() or item.name.lower() in msg.lower():
                        selected_item = item
                        if qty and qty > 0:
                            extracted_qty = qty
                        if time_val:
                            extracted_time = time_val
                        break

        if not selected_item:
            # Fallback to simple matching
            if msg.isdigit():
                idx = int(msg) - 1
                if 0 <= idx < len(items):
                    selected_item = items[idx]
            else:
                for item in items:
                    if item.name.lower() in msg.lower() or msg.lower() in item.name.lower():
                        selected_item = item
                        break

        if not selected_item:
            return "❌ Invalid selection. Please reply with the item number or dish name."

        session["selected_food_item_id"] = str(selected_item.id)
        session["selected_food_name"] = selected_item.name
        session["selected_price"] = float(selected_item.price)

        if extracted_qty:
            session["quantity"] = extracted_qty
        if extracted_time:
            session["pickup_time"] = extracted_time

        # Determine next step
        if session.get("quantity") and session.get("pickup_time"):
            student = db.query(Student).filter(Student.phone_number == phone_number).first()
            if student:
                # Direct confirmation!
                return self._process_time_and_confirm(db, student, session, session["pickup_time"])

        if session.get("quantity"):
            session["step"] = "AWAITING_TIME"
            return f"What time would you like to pick up your order? (e.g. 12:30 or 13:15):"

        session["step"] = "AWAITING_QUANTITY"
        return f"How many *{selected_item.name}* (₹{selected_item.price:.2f}) would you like to order?"

    def _process_quantity_input(self, session: Dict[str, Any], message: str) -> str:
        msg = message.strip().lower()
        WORD_TO_NUM = {"one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6, "seven": 7, "eight": 8, "nine": 9, "ten": 10}
        
        qty = None
        if msg in WORD_TO_NUM:
            qty = WORD_TO_NUM[msg]
        else:
            match = re.search(r"\b(\d+)\b", msg)
            if match:
                qty = int(match.group(1))

        if not qty or qty <= 0:
            return "❌ Please specify a valid numeric quantity (e.g. 1, 2, 3)."

        session["quantity"] = qty
        session["step"] = "AWAITING_TIME"

        return f"What time would you like to pick up your order? (e.g. 12:30 or 13:15):"

    def _process_time_and_confirm(self, db: Session, student: Student, session: Dict[str, Any], message: str) -> str:
        msg = message.strip()
        time_match = re.search(r"(\d{1,2}:\d{2})", msg)
        pickup_time_str = time_match.group(1) if time_match else msg

        pickup_date = datetime.now().date()
        try:
            h, m = map(int, pickup_time_str.split(":"))
            is_pm = "pm" in msg.lower()
            if not is_pm and "am" not in msg.lower():
                if 1 <= h < 9:
                    is_pm = True
            if is_pm and h < 12:
                h += 12
            elif "am" in msg.lower() and h == 12:
                h = 0
            slot_start_m = (m // 15) * 15
            start_time = datetime.combine(pickup_date, datetime.min.time()).replace(hour=h, minute=slot_start_m)
            end_time = start_time + timedelta(minutes=15)
            slot_string = f"{start_time.strftime('%H:%M')}-{end_time.strftime('%H:%M')}"
        except Exception:
            slot_string = "12:30-12:45"

        food_id = session.get("selected_food_item_id")
        qty = session.get("quantity", 1)
        stall_id = session.get("selected_stall_id")

        if not food_id or not stall_id:
            return "❌ Order session expired. Please type *hi* to start a new booking."

        order_in = OrderCreate(
            registration_number=student.registration_number,
            stall_id=stall_id,
            items=[OrderItemCreate(menu_item_id=UUID(food_id), quantity=qty)],
            pickup_date=pickup_date,
            pickup_time_slot=slot_string
        )

        try:
            order = order_service.create_order(db, order_in)
            items_desc = ", ".join([f"{item.quantity}x {item.menu_item.name}" for item in order.items])
            
            # Reset step to NONE while keeping stall context
            session_mgr.reset_flow(student.phone_number, keep_stall=True)

            return (
                f"✅ *Pre-booking Confirmed!*\n"
                f"Order ID: {str(order.id)[:8]}...\n"
                f"Stall: *{order.stall.name}*\n"
                f"Items: {items_desc}\n"
                f"Pickup Time: *{order.pickup_time_slot}* ({str(order.pickup_date)})\n"
                f"Est. Wait Time: *{order.estimated_waiting_time} minutes*\n"
                f"Queue Position: *#{order.queue_priority}*\n"
                f"Total Price: *₹{order.total_price:.2f}*\n"
                f"Verification Code: *{order.verification_code}*\n\n"
                f"We will message you when your food is ready! 😊"
            )
        except HTTPException as e:
            return f"❌ Booking failed: {e.detail}"

    def _handle_food_availability(self, db: Session, session: Dict[str, Any], message: str) -> str:
        """Search menu items directly using SQL queries, restricted to selected stall context."""
        query = message.lower().replace("search", "").replace("do you have", "").replace("is there", "").replace("availability of", "").strip()
        stall_id = session.get("selected_stall_id")

        if not stall_id:
            return "🏪 Please choose a food stall first by typing *hi* to search items."

        items = menu_item_repo.search_menu(db, query, stall_id=stall_id)
        stall_name = session.get("selected_stall_name")
        
        if not items:
            return f"🔍 No items matching '{query}' found inside *{stall_name}*."

        reply = f"🔍 *Search results for '{query}' at {stall_name}:*\n\n"
        for item in items:
            status_str = "🟢 Available" if item.is_available else "❌ Out of Stock"
            veg_tag = "🟢 Veg" if item.is_veg else "🔴 Non-Veg"
            reply += f"• *{item.name}* - ₹{item.price:.2f} ({veg_tag})\n  Category: {item.category} | Status: {status_str}\n\n"
        return reply

    def _handle_recommendations(self, db: Session, session: Dict[str, Any], message: str) -> str:
        """Fetch recommendations restricted strictly to the selected shop context."""
        stall_id = session.get("selected_stall_id")
        stall_name = session.get("selected_stall_name")

        if not stall_id:
            return "🏪 Please choose a food stall first by typing *hi* to see recommendations."

        popular = recommendation_service.get_popular_foods(db, stall_id=stall_id)
        veg = recommendation_service.get_vegetarian_options(db, stall_id=stall_id)
        combos = recommendation_service.get_frequently_ordered_combos(db, stall_id=stall_id)

        # Check if the user specified a budget/price limit (e.g. "under 150", "below 100")
        budget = None
        budget_match = re.search(r"(?:under|below|less than|within|around)\s*₹?\s*(\d+)", message.lower())
        if not budget_match:
            if any(k in message.lower() for k in ["under", "below", "price", "budget"]):
                num_match = re.search(r"\b(\d+)\b", message)
                if num_match:
                    budget = float(num_match.group(1))
        else:
            budget = float(budget_match.group(1))

        if budget:
            popular = [p for p in popular if p["price"] <= budget]
            veg = [v for v in veg if v["price"] <= budget]
            combos = [c for c in combos if c["combined_price"] <= budget]

        title = f"🌟 *Specials & Recommendations for {stall_name}:*"
        if budget:
            title = f"🌟 *Specials & Recommendations for {stall_name} under ₹{budget:.0f}:*"

        if not popular and not veg and not combos:
            if budget:
                return f"🔍 Sorry, we couldn't find any menu recommendations under ₹{budget:.0f} at *{stall_name}*."
            return f"🔍 No specials currently available for *{stall_name}*."

        reply = title + "\n\n"
        if popular:
            reply += "🔥 *Popular Items:*\n"
            for p in popular[:3]:
                reply += f"  • {p['name']} (₹{p['price']:.2f})\n"
        
        if veg:
            reply += "\n🟢 *Vegetarian Specials:*\n"
            for v in veg[:3]:
                reply += f"  • {v['name']} (₹{v['price']:.2f})\n"

        if combos:
            reply += "\n🍱 *Recommended Combos:*\n"
            for c in combos[:2]:
                items_str = " + ".join([i["name"] for i in c["items"]])
                reply += f"  • {items_str} for ₹{c['combined_price']:.2f}\n"

        return reply

    def _handle_help_command(self, session: Dict[str, Any]) -> str:
        stall_info = f"Current Stall: *{session.get('selected_stall_name')}*" if session.get("selected_stall_name") else "No stall selected."
        return (
            f"📚 *University Canteen Bot instructions:*\n"
            f"{stall_info}\n\n"
            "1. *Select Stall & Browse*: Type 'hi' or 'menu' to select a stall.\n"
            "2. *Search Items*: Type 'search dosa' or 'search noodles'.\n"
            "3. *Recommendations*: Type 'recommend' or 'popular'. For budgets: 'recommend under 150'.\n"
            "4. *Track Order*: Type 'status' or 'where is my food'.\n"
            "5. *Cancel/Reschedule*: Type 'cancel order' or 'modify order'.\n"
            "6. *Canteen Rules & Hours*: Ask questions like 'what are the hours?' or 'refund rules'."
        )

    def _detect_intent(self, message: str) -> str:
        """Detect the user's intent."""
        if self.is_gemini_active():
            try:
                genai.configure(api_key=settings.GEMINI_API_KEY)
                system_prompt = load_prompt("intent_detection.json")
                model = genai.GenerativeModel(
                    model_name=settings.GEMINI_MODEL,
                    generation_config={
                        "temperature": 0.1,
                        "response_mime_type": "application/json"
                    }
                )
                prompt = f"{system_prompt}\n\nUser Message: {message}"
                res = model.generate_content(prompt)
                data = json.loads(res.text.strip())
                intent = data.get("intent")
                valid_intents = ["view_menu", "order_status", "view_history", "food_availability", "book_food", "recommendation", "faq", "conversation", "cancel_order", "modify_order", "time_slots"]
                if intent in valid_intents:
                    return intent
            except Exception as e:
                logger.error(f"Gemini intent detection failed, falling back to keywords: {str(e)}")

        msg = message.lower()
        if any(k in msg for k in ["cancel", "delete order", "remove order", "remove booking"]):
            return "cancel_order"
        if ("change" in msg or "modify" in msg or "edit" in msg or "reschedule" in msg) and ("slot" in msg or "time" in msg or "pickup" in msg or "order" in msg):
            return "modify_order"
        if any(k in msg for k in ["reschedule", "modify", "change time", "edit slot", "change slot", "change pickup", "change my time"]):
            return "modify_order"
        if any(k in msg for k in ["slot", "pickup times", "opening hours", "available slots", "slots"]):
            return "time_slots"
        if any(k in msg for k in ["menu", "stall", "food", "eat", "price", "list"]):
            if any(k in msg for k in ["recommend", "combo", "popular", "best", "veg"]):
                return "recommendation"
            return "view_menu"
        if any(k in msg for k in ["status", "track", "ready", "active", "where"]):
            return "order_status"
        if any(k in msg for k in ["history", "previous", "past", "already ordered"]):
            return "view_history"
        if any(k in msg for k in ["search", "find", "do you have", "is there"]):
            return "food_availability"
        if any(k in msg for k in ["order", "book", "reserve", "buy", "want"]):
            return "book_food"
        if any(k in msg for k in ["recommend", "special", "popular", "combos"]):
            return "recommendation"
        if any(k in msg for k in ["rules", "refund", "hours", "policy", "close", "open"]):
            return "faq"
        return "conversation"

    def _handle_order_status(self, db: Session, student: Student) -> str:
        active_orders = db.query(Order).filter(
            Order.student_id == student.id,
            Order.status.in_(["Pending", "Accepted", "Preparing", "Ready"])
        ).order_by(Order.created_at).all()

        if not active_orders:
            return "📋 You do not have any active pre-booked orders at the moment. Type *hi* to start pre-booking!"

        reply = "📋 *Your Active Orders status:*\n\n"
        for order in active_orders:
            reply += f"📍 *Stall*: {order.stall.name}\n"
            reply += f"  • *Status*: *{order.status.upper()}*\n"
            reply += f"  • *Slot Time*: {order.pickup_time_slot} ({str(order.pickup_date)})\n"
            reply += f"  • *Total Price*: ₹{order.total_price:.2f}\n\n"
        return reply

    def _handle_view_history(self, db: Session, student: Student) -> str:
        history = order_repo.get_student_history(db, str(student.id), limit=5)
        if not history:
            return "📋 You have not placed any orders yet."

        reply = "📋 *Your Past 5 Pre-Bookings:*\n\n"
        for order in history:
            items_str = ", ".join([f"{i.quantity}x {i.menu_item.name}" for i in order.items])
            reply += f"• *Date*: {str(order.pickup_date)} | *Slot*: {order.pickup_time_slot}\n  Stall: {order.stall.name} | Items: {items_str} | Price: ₹{order.total_price:.2f} | Status: *{order.status}*\n\n"
        return reply

    def _handle_faq(self, message: str) -> str:
        context = rag_engine.search_faq(message)
        if self.is_gemini_active():
            try:
                genai.configure(api_key=settings.GEMINI_API_KEY)
                system_prompt_template = load_prompt("faq_answering.json")
                system_prompt = system_prompt_template.replace("{context}", context).replace("{question}", message)
                model = genai.GenerativeModel(model_name=settings.GEMINI_MODEL)
                res = model.generate_content(system_prompt)
                return res.text.strip()
            except Exception as e:
                logger.error(f"Gemini FAQ generation failed, falling back: {str(e)}")
        return f"📌 *University Canteen Guidelines:*\n\n{context}"

    def _handle_conversation(self, message: str) -> str:
        if self.is_gemini_active():
            try:
                genai.configure(api_key=settings.GEMINI_API_KEY)
                model = genai.GenerativeModel(model_name=settings.GEMINI_MODEL)
                system_prompt = (
                    "You are a friendly, helpful university canteen AI assistant. "
                    "Respond to the student's chit-chat briefly and politely. "
                    "Keep the tone engaging and remind them they can type 'hi' or 'menu' "
                    "anytime to start booking food pre-orders or ask canteen FAQs!"
                )
                prompt = f"{system_prompt}\n\nStudent: {message}\nAssistant:"
                res = model.generate_content(prompt)
                return res.text.strip()
            except Exception as e:
                logger.error(f"Gemini conversation failed: {str(e)}")
        return (
            "🤖 I'm your Canteen AI assistant. Please type *hi* to select a stall and pre-book food!"
        )

    def _handle_available_time_slots(self, db: Session, session: Dict[str, Any]) -> str:
        stall_id = session.get("selected_stall_id")
        stall_name = session.get("selected_stall_name")
        if not stall_id:
            return "🏪 Please choose a food stall first by typing *hi* to see available time slots."

        target_date = datetime.now().date()
        slots = slot_service.get_or_create_slots_for_date(db, stall_id, target_date)
        
        open_slots = [s for s in slots if s.status == "Open" and s.current_orders < s.max_orders]
        if not open_slots:
            return f"🏪 All pickup slots for *{stall_name}* today are currently full. Please try booking for tomorrow."

        slot_strings = []
        for s in open_slots[:12]:
            slot_str = slot_service.get_slot_string(s)
            slot_strings.append(f"• {slot_str} (Available)")
        
        reply = (
            f"🕒 *Available Pre-Booking Time Slots for {stall_name} today ({target_date.strftime('%b %d')}):*\n\n"
            + "\n".join(slot_strings)
            + "\n\nSlots are available every 15 minutes between 09:00 AM and 09:00 PM."
        )
        return reply

    def _handle_cancel_order_intent(self, db: Session, student: Student, session: Dict[str, Any], message: str) -> str:
        if not student:
            return "❌ Student account not registered."

        active_orders = db.query(Order).filter(
            Order.student_id == student.id,
            Order.status.in_(["Pending", "Accepted"])
        ).all()

        if not active_orders:
            return "📋 You don't have any active orders that can be cancelled at this time. (Orders can only be cancelled before preparation starts)."

        words = message.lower().split()
        for w in words:
            if len(w) >= 4:
                for order in active_orders:
                    if str(order.id).startswith(w):
                        try:
                            order_service.update_order_status(db, order.id, "Cancelled")
                            session_mgr.reset_flow(student.phone_number, keep_stall=True)
                            return f"✅ Order #{str(order.id)[:8]} at *{order.stall.name}* has been cancelled successfully."
                        except Exception as e:
                            return f"❌ Cancellation failed: {str(e)}"

        session["cancel_order_ids"] = [str(o.id) for o in active_orders]
        session["step"] = "AWAITING_CANCEL_SELECTION"

        lines = ["📋 *Select the order you want to cancel:*"]
        for idx, order in enumerate(active_orders):
            items_str = ", ".join([f"{i.quantity}x {i.menu_item.name}" for i in order.items])
            lines.append(f"{idx+1}️⃣ *{order.stall.name}* - {items_str} ({order.pickup_time_slot})")
        lines.append("\nReply with the number to confirm cancellation.")
        return "\n".join(lines)

    def _process_cancel_selection(self, db: Session, student: Student, session: Dict[str, Any], message: str) -> str:
        msg = message.strip()
        order_ids = session.get("cancel_order_ids", [])
        if not order_ids:
            session["step"] = "NONE"
            return "❌ No cancellation session active."

        selected_order_id = None
        if msg.isdigit():
            idx = int(msg) - 1
            if 0 <= idx < len(order_ids):
                selected_order_id = order_ids[idx]
        
        if not selected_order_id:
            return "❌ Invalid selection. Please reply with a valid number from the list."

        try:
            order_uuid = UUID(selected_order_id)
            order = order_service.update_order_status(db, order_uuid, "Cancelled")
            session_mgr.reset_flow(student.phone_number, keep_stall=True)
            return f"✅ Order #{str(order.id)[:8]} at *{order.stall.name}* has been cancelled successfully."
        except Exception as e:
            return f"❌ Cancellation failed: {str(e)}"

    def _handle_modify_order_intent(self, db: Session, student: Student, session: Dict[str, Any], message: str) -> str:
        if not student:
            return "❌ Student account not registered."

        active_orders = db.query(Order).filter(
            Order.student_id == student.id,
            Order.status.in_(["Pending", "Accepted"])
        ).all()

        if not active_orders:
            return "📋 You don't have any active orders that can be rescheduled at this time. (Orders can only be modified before preparation starts)."

        words = message.lower().split()
        matched_order = None
        for w in words:
            if len(w) >= 4:
                for order in active_orders:
                    if str(order.id).startswith(w):
                        matched_order = order
                        break
        
        if matched_order:
            session["modify_order_id"] = str(matched_order.id)
            session["step"] = "AWAITING_MODIFY_TIME"
            return f"Order #{str(matched_order.id)[:8]} at *{matched_order.stall.name}* selected. What new pickup time slot would you like? (e.g. 12:30 or 13:15):"

        if len(active_orders) == 1:
            order = active_orders[0]
            session["modify_order_id"] = str(order.id)
            session["step"] = "AWAITING_MODIFY_TIME"
            return f"What new pickup time slot would you like for your order at *{order.stall.name}* ({order.pickup_time_slot})? (e.g. 12:30 or 13:15):"

        session["modify_order_ids"] = [str(o.id) for o in active_orders]
        session["step"] = "AWAITING_MODIFY_SELECTION"

        lines = ["📋 *Select the order you want to reschedule:*"]
        for idx, order in enumerate(active_orders):
            items_str = ", ".join([f"{i.quantity}x {i.menu_item.name}" for i in order.items])
            lines.append(f"{idx+1}️⃣ *{order.stall.name}* - {items_str} ({order.pickup_time_slot})")
        lines.append("\nReply with the number to select.")
        return "\n".join(lines)

    def _process_modify_selection(self, session: Dict[str, Any], message: str) -> str:
        msg = message.strip()
        order_ids = session.get("modify_order_ids", [])
        if not order_ids:
            session["step"] = "NONE"
            return "❌ No rescheduling session active."

        selected_order_id = None
        if msg.isdigit():
            idx = int(msg) - 1
            if 0 <= idx < len(order_ids):
                selected_order_id = order_ids[idx]

        if not selected_order_id:
            return "❌ Invalid selection. Please reply with a valid number from the list."

        session["modify_order_id"] = selected_order_id
        session["step"] = "AWAITING_MODIFY_TIME"
        return "Rescheduling order. What new pickup time slot would you like? (e.g. 12:30 or 13:15):"

    def _process_modify_time(self, db: Session, student: Student, session: Dict[str, Any], message: str) -> str:
        msg = message.strip()
        order_id = session.get("modify_order_id")
        if not order_id:
            session["step"] = "NONE"
            return "❌ Rescheduling session expired."

        time_match = re.search(r"(\d{1,2}:\d{2})", msg)
        pickup_time_str = time_match.group(1) if time_match else msg

        pickup_date = datetime.now().date()
        try:
            h, m = map(int, pickup_time_str.split(":"))
            is_pm = "pm" in msg.lower()
            if not is_pm and "am" not in msg.lower():
                if 1 <= h < 9:
                    is_pm = True
            if is_pm and h < 12:
                h += 12
            elif "am" in msg.lower() and h == 12:
                h = 0
            slot_start_m = (m // 15) * 15
            start_time = datetime.combine(pickup_date, datetime.min.time()).replace(hour=h, minute=slot_start_m)
            end_time = start_time + timedelta(minutes=15)
            slot_string = f"{start_time.strftime('%H:%M')}-{end_time.strftime('%H:%M')}"
        except Exception:
            return "❌ Invalid time format. Please specify a time like 12:30 or 13:15."

        try:
            order_uuid = UUID(order_id)
            order = order_service.modify_order_pickup_slot(db, order_uuid, slot_string)
            session_mgr.reset_flow(student.phone_number, keep_stall=True)
            return (
                f"✅ *Rescheduling Confirmed!*\n"
                f"Order ID: {str(order.id)[:8]}...\n"
                f"Stall: *{order.stall.name}*\n"
                f"New Pickup Time: *{order.pickup_time_slot}* ({str(order.pickup_date)})\n"
                f"Est. Wait Time: *{order.estimated_waiting_time} minutes*\n"
                f"Queue Position: *#{order.queue_priority}*"
            )
        except HTTPException as e:
            return f"❌ Rescheduling failed: {e.detail.get('message') if isinstance(e.detail, dict) else e.detail}"

ai_agent = AIAgent()
