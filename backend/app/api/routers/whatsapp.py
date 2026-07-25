import logging
from fastapi import APIRouter, Depends, Query, HTTPException, status
from sqlalchemy.orm import Session
from pydantic import BaseModel
from datetime import datetime
from typing import List
from app.database.connection import get_db
from app.core.config import settings
from app.database.models import Student, Notification
from app.ai.agent import ai_agent
from app.services.notification_service import notification_service

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/whatsapp", tags=["WhatsApp Webhook & Simulator"])

# Pydantic schema for simulator request
class SimulatorRequest(BaseModel):
    phone_number: str
    message_text: str

class SimulatorResponse(BaseModel):
    phone_number: str
    incoming_message: str
    reply_text: str
    timestamp: datetime

class NotificationItem(BaseModel):
    id: str
    message: str
    type: str
    created_at: datetime

# Meta Webhook Validation (GET)
@router.get("/webhook")
def verify_whatsapp_webhook(
    hub_mode: str = Query(None, alias="hub.mode"),
    hub_challenge: str = Query(None, alias="hub.challenge"),
    hub_verify_token: str = Query(None, alias="hub.verify_token")
):
    """
    Validation endpoint called by Meta when configuring the Webhook.
    Verifies the secret token and returns the challenge value.
    """
    logger.info(f"Received webhook verification check. token: {hub_verify_token}")
    if hub_mode == "subscribe" and hub_verify_token == settings.WHATSAPP_WEBHOOK_VERIFY_TOKEN:
        logger.info("Webhook validation successful.")
        from fastapi.responses import Response
        return Response(content=hub_challenge, media_type="text/plain")
        
    logger.error("Webhook verification token mismatch.")
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Verification token mismatch"
    )

# Meta Webhook Receiver (POST)
@router.post("/webhook")
def receive_whatsapp_message(payload: dict, db: Session = Depends(get_db)):
    """
    Receives incoming WhatsApp message payload from Meta.
    Processes the request via AI Agent and responds back using the WhatsApp Cloud API.
    """
    logger.info(f"Incoming WhatsApp webhook payload: {payload}")
    
    try:
        entry = payload.get("entry", [])[0]
        changes = entry.get("changes", [])[0]
        value = changes.get("value", {})
        messages = value.get("messages", [])
        
        if messages:
            message_obj = messages[0]
            phone_number = message_obj.get("from")
            message_type = message_obj.get("type")
            
            if message_type == "text":
                text_body = message_obj.get("text", {}).get("body", "")
                logger.info(f"Extracted message: '{text_body}' from phone number: {phone_number}")
                
                reply_text = ai_agent.route_message(db, phone_number, text_body)
                notification_service.send_whatsapp_message(phone_number, reply_text)
                
        return {"status": "success", "message": "Payload processed successfully"}
        
    except Exception as e:
        logger.error(f"Error parsing Meta WhatsApp Webhook: {str(e)}")
        return {"status": "error", "message": "Failed to parse webhook"}

# WhatsApp Simulator Endpoint (POST)
@router.post("/simulator/message", response_model=SimulatorResponse)
def simulate_whatsapp_message(req: SimulatorRequest, db: Session = Depends(get_db)):
    """
    Simulates sending a WhatsApp message to the chatbot.
    Used by the developer simulator panel inside the React dashboard.
    """
    if not req.phone_number or not req.message_text:
        raise HTTPException(status_code=400, detail="phone_number and message_text are required")

    logger.info(f"[SIMULATOR INCOMING] Phone: {req.phone_number} | Message: '{req.message_text}'")
    
    reply = ai_agent.route_message(db, req.phone_number, req.message_text)
    
    return SimulatorResponse(
        phone_number=req.phone_number,
        incoming_message=req.message_text,
        reply_text=reply,
        timestamp=datetime.now()
    )

# WhatsApp Simulator Notifications Polling Endpoint (GET)
@router.get("/simulator/notifications", response_model=List[NotificationItem])
def get_simulator_notifications(phone_number: str, db: Session = Depends(get_db)):
    """
    Fetch unread status notifications for a student by phone number and mark them as read.
    Enables real-time push notification updates in the WhatsApp Simulator UI.
    """
    clean_phone = phone_number.strip()
    if not clean_phone.startswith("+"):
        clean_phone = "+" + clean_phone

    student = db.query(Student).filter(
        (Student.phone_number == phone_number) | (Student.phone_number == clean_phone)
    ).first()
    
    if not student:
        return []

    unread_notis = db.query(Notification).filter(
        Notification.student_id == student.id,
        Notification.is_read == False
    ).order_by(Notification.created_at).all()

    result = []
    for noti in unread_notis:
        result.append(NotificationItem(
            id=str(noti.id),
            message=noti.message,
            type=noti.type,
            created_at=noti.created_at
        ))
        noti.is_read = True

    if unread_notis:
        db.commit()

    return result
