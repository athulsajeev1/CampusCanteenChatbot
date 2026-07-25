import os
import sys
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas

# Set path so we can import from app
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
from app.ai.rag.rag_engine import rag_engine

DOCS_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "app", "ai", "rag", "documents"))

def create_pdf(filename: str, title: str, paragraphs: list):
    os.makedirs(DOCS_DIR, exist_ok=True)
    filepath = os.path.join(DOCS_DIR, filename)
    print(f"Creating PDF: {filepath}")
    
    c = canvas.Canvas(filepath, pagesize=letter)
    width, height = letter
    
    # Title
    c.setFont("Helvetica-Bold", 16)
    c.drawString(50, height - 50, title)
    
    # Date
    c.setFont("Helvetica-Oblique", 9)
    c.drawString(50, height - 70, "Official Canteen Guidelines - Effective 2026")
    
    # Draw horizontal line
    c.line(50, height - 80, width - 50, height - 80)
    
    # Content Paragraphs
    y = height - 110
    c.setFont("Helvetica", 10)
    
    for para in paragraphs:
        if y < 100:  # Simple page break
            c.showPage()
            y = height - 50
            c.setFont("Helvetica", 10)
            
        words = para.split(" ")
        line = ""
        for word in words:
            if c.stringWidth(line + " " + word, "Helvetica", 10) < (width - 100):
                line += " " + word
            else:
                c.drawString(50, y, line.strip())
                y -= 15
                line = word
        if line:
            c.drawString(50, y, line.strip())
            y -= 25  # Space between paragraphs
            
    c.save()
    print(f"Finished PDF: {filename}")

def main():
    print("Generating canteen policy documents...")
    
    # 1. Canteen Rules
    canteen_rules_text = [
        "Welcome to the University Canteen Pre-booking system. These rules govern order pickups and canteen behavior.",
        "Pickup Codes: When an order status is marked as READY, students will receive a confirmation code. You must display your confirmation code or registration number to the cashier when collecting your food.",
        "Pickup Delays: To maintain food safety and warmth, food pre-bookings must be picked up within 20 minutes of the scheduled slot. If you fail to collect your food within 20 minutes, the order will be forfeited, returned to inventory, and no refund will be issued.",
        "Canteen Code of Conduct: Students are required to queue in a single line, return used plates and cups to the designated dish return station, and clean up any accidental spills. Failure to do so may result in your account status being marked as suspended by administrators."
    ]
    create_pdf("canteen_rules.pdf", "University Canteen General Code of Conduct & Rules", canteen_rules_text)
    
    # 2. Refund Policy
    refund_policy_text = [
        "University Canteen Pre-Booking System Refund & Rescheduling Guidelines.",
        "Order Cancellation: Students can cancel pre-booked orders up to 15 minutes before the start of the scheduled pickup slot. If cancelled in time, a full 100% refund is automatically processed.",
        "Late Cancellation: Cancellations requested less than 15 minutes before the pickup slot are not eligible for a refund. This is because food preparation has already commenced.",
        "Failed Pickups: If the order is prepared and the student does not collect the items, the system registers this as a 'No-Show'. No-show items are discarded or stored at the manager's discretion, and no refund is issued.",
        "Refund Credit Processing: All refunds are credited directly back to the student's digital wallet balance on the pre-booking portal. Credit returns are completed within 24 hours of successful cancellation."
    ]
    create_pdf("refund_policy.pdf", "Pre-Booking Cancellation & Refund Policies", refund_policy_text)

    # 3. Food Policy
    food_policy_text = [
        "Quality, Safety and Sourcing Food Guidelines.",
        "Fresh Ingredients: All food items, dairy, and vegetables are sourced fresh daily at 06:00 AM from verified organic local partners. Leftover meals are never reserved or sold the following day.",
        "Dietary Classifications: To protect student health, all items are classified clearly on the pre-booking menu: Vegetarian (marked with a green dot), Non-Vegetarian (marked with a red dot), and Vegan/Gluten-Free tags.",
        "Allergies: Our kitchen handles wheat, dairy, peanuts, and soy. If you have severe allergies, please check menu item descriptions or consult with the stall chef before pre-booking.",
        "Halal and Hygiene Standards: All stalls in the university cafeteria strictly adhere to regional food safety standards and maintain a Grade A hygiene certificate issued by the Health Department."
    ]
    create_pdf("food_policy.pdf", "Canteen Food Safety & Ingredients Policy", food_policy_text)

    # 4. Opening Hours
    opening_hours_text = [
        "University Canteen Operating Hours & Pre-Booking Schedule.",
        "General Working Hours: Stalls are open Monday through Saturday from 09:00 AM to 09:00 PM. Canteen is closed on Sundays and Public Holidays.",
        "Slot Booking Window: Students can pre-book meals up to 24 hours in advance. Pre-booking slots close exactly 15 minutes prior to the start of the slot. For example, to book for the 12:00-12:15 slot, your order must be placed before 11:45 AM.",
        "Pickup Slots: Pre-booking pickup slots are available every 15 minutes from 09:00 AM to 09:00 PM daily."
    ]
    create_pdf("opening_hours.pdf", "Cafeteria Operating Hours & Pre-Booking Slots", opening_hours_text)

    print("PDF generation completed. Prime vector database...")
    rag_engine.ingest_documents()
    print("RAG database initialized successfully!")

if __name__ == "__main__":
    main()
