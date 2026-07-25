import logging
import requests
from sqlalchemy.orm import Session
from app.core.config import settings
from app.database.models import Notification, Student

logger = logging.getLogger(__name__)

class NotificationService:
    def create_notification(
        self, db: Session, student_id: str, message: str, noti_type: str = "INFO"
    ) -> Notification:
        """Create a database notification for a student."""
        new_noti = Notification(
            student_id=student_id,
            message=message,
            type=noti_type,
            is_read=False
        )
        db.add(new_noti)
        db.commit()
        db.refresh(new_noti)

        # Trigger simulated WhatsApp notification push in background
        student = db.query(Student).filter(Student.id == student_id).first()
        if student:
            self.send_whatsapp_message(student.phone_number, message)

        return new_noti

    def send_whatsapp_message(self, phone_number: str, text: str) -> bool:
        """
        Sends a WhatsApp message using Meta WhatsApp Cloud API.
        If credentials are mock, falls back to logging/console output for simulation.
        """
        logger.info(f"[WHATSAPP OUTBOX] Target: {phone_number} | Message: {text}")

        # Check if production credentials are set
        if (
            not settings.WHATSAPP_TOKEN 
            or settings.WHATSAPP_TOKEN == "MOCK_WHATSAPP_TOKEN"
            or not settings.WHATSAPP_PHONE_NUMBER_ID
            or settings.WHATSAPP_PHONE_NUMBER_ID == "MOCK_PHONE_NUMBER_ID"
        ):
            # Development Mode
            try:
                print(f"\n=======================================================")
                print(f"WHATSAPP SIMULATED MESSAGE SENT TO {phone_number}")
                print(f"Content: {text}")
                print(f"=======================================================\n")
            except Exception:
                logger.info(f"WHATSAPP SIMULATED MESSAGE SENT TO {phone_number}: {text}")
            return True

        # Production Mode (Meta WhatsApp Cloud API)
        url = f"https://graph.facebook.com/v18.0/{settings.WHATSAPP_PHONE_NUMBER_ID}/messages"
        headers = {
            "Authorization": f"Bearer {settings.WHATSAPP_TOKEN}",
            "Content-Type": "application/json"
        }
        payload = {
            "messaging_product": "whatsapp",
            "recipient_type": "individual",
            "to": phone_number,
            "type": "text",
            "text": {
                "body": text
            }
        }

        try:
            response = requests.post(url, json=payload, headers=headers, timeout=10)
            if response.status_code in [200, 201]:
                logger.info(f"WhatsApp Cloud API message successfully sent to {phone_number}")
                return True
            else:
                logger.error(f"WhatsApp API returned error {response.status_code}: {response.text}")
                return False
        except Exception as e:
            logger.error(f"Failed to connect to WhatsApp Cloud API: {str(e)}")
            return False

notification_service = NotificationService()
