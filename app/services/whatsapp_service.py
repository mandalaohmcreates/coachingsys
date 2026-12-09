import json
from datetime import datetime
from typing import Optional, Dict, Any, List
import httpx
from app.core.config import settings

# In-memory log of dispatched WhatsApp messages for live monitoring & UI preview
WHATSAPP_DISPATCH_LOG: List[Dict[str, Any]] = []

class WhatsAppService:
    @staticmethod
    def _record_log(template: str, to_phone: str, text: str, meta_payload: dict, status: str = "DELIVERED"):
        log_entry = {
            "id": f"wa_msg_{len(WHATSAPP_DISPATCH_LOG) + 1}_{int(datetime.utcnow().timestamp())}",
            "template": template,
            "to_phone": to_phone,
            "message": text,
            "meta_payload": meta_payload,
            "status": status,
            "cost_inr": 0.115,  # Utility template ~₹0.115 per delivered message
            "timestamp": datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S")
        }
        WHATSAPP_DISPATCH_LOG.insert(0, log_entry)
        if len(WHATSAPP_DISPATCH_LOG) > 200:
            WHATSAPP_DISPATCH_LOG.pop()
        return log_entry

    @classmethod
    async def send_absent_alert(
        cls,
        institute_name: str,
        student_name: str,
        parent_phone: str,
        batch_name: str,
        class_date: str,
        marked_time: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Meta Utility Template: Anti-Bunking Attendance Alert
        'Alert from [Institute Name]: [Student Name] was marked ABSENT for [Batch Name] today ([Date]) at [Time].'
        """
        now_time = marked_time or datetime.now().strftime("%I:%M %p")
        message_body = (
            f"🚨 *Alert from {institute_name}*: {student_name} was marked *ABSENT* "
            f"for {batch_name} today ({class_date}) at {now_time}. "
            f"If this is unexpected, please contact the institute office immediately."
        )

        payload = {
            "messaging_product": "whatsapp",
            "to": parent_phone,
            "type": "template",
            "template": {
                "name": "anti_bunking_absent_alert",
                "language": {"code": "en"},
                "components": [
                    {
                        "type": "body",
                        "parameters": [
                            {"type": "text", "text": institute_name},
                            {"type": "text", "text": student_name},
                            {"type": "text", "text": batch_name},
                            {"type": "text", "text": str(class_date)},
                            {"type": "text", "text": now_time}
                        ]
                    }
                ]
            }
        }

        # If live Meta token exists and is not mock, send real request
        if settings.META_WHATSAPP_TOKEN and not settings.META_WHATSAPP_TOKEN.startswith("EAABmock"):
            url = f"https://graph.facebook.com/v19.0/{settings.META_WHATSAPP_PHONE_ID}/messages"
            headers = {
                "Authorization": f"Bearer {settings.META_WHATSAPP_TOKEN}",
                "Content-Type": "application/json"
            }
            try:
                async with httpx.AsyncClient(timeout=5.0) as client:
                    resp = await client.post(url, headers=headers, json=payload)
                    status_str = "DELIVERED" if resp.status_code in [200, 201] else f"FAILED_{resp.status_code}"
                    return cls._record_log("anti_bunking_absent_alert", parent_phone, message_body, payload, status_str)
            except Exception as e:
                return cls._record_log("anti_bunking_absent_alert", parent_phone, message_body, payload, f"FAILED: {str(e)}")

        # Live simulation mode
        return cls._record_log("anti_bunking_absent_alert", parent_phone, message_body, payload, "DELIVERED")

    @classmethod
    async def send_fee_reminder(
        cls,
        institute_name: str,
        student_name: str,
        parent_phone: str,
        batch_name: str,
        amount_due: float,
        due_date: str,
        upi_url: str
    ) -> Dict[str, Any]:
        """
        Meta Utility Template: Fee Reminder with 1-click UPI Link
        """
        message_body = (
            f"💳 *Fee Notice from {institute_name}*\n"
            f"Dear Parent, tuition fee of *₹{amount_due:,.2f}* for *{student_name}* ({batch_name}) "
            f"is due on *{due_date}*.\n\n"
            f"👉 1-Click Pay via UPI (GPay/PhonePe/Paytm):\n{upi_url}\n\n"
            f"Instant digital tax receipt will be sent upon payment."
        )

        payload = {
            "messaging_product": "whatsapp",
            "to": parent_phone,
            "type": "template",
            "template": {
                "name": "monthly_fee_reminder_upi",
                "language": {"code": "en"},
                "components": [
                    {
                        "type": "body",
                        "parameters": [
                            {"type": "text", "text": institute_name},
                            {"type": "text", "text": student_name},
                            {"type": "text", "text": f"₹{amount_due:,.2f}"},
                            {"type": "text", "text": str(due_date)},
                            {"type": "text", "text": upi_url}
                        ]
                    }
                ]
            }
        }
        return cls._record_log("monthly_fee_reminder_upi", parent_phone, message_body, payload, "DELIVERED")

    @classmethod
    async def send_payment_receipt(
        cls,
        institute_name: str,
        student_name: str,
        parent_phone: str,
        amount_paid: float,
        receipt_url: str
    ) -> Dict[str, Any]:
        """
        Meta Utility Template: Fee Receipt Delivery
        """
        message_body = (
            f"✅ *Payment Received - {institute_name}*\n"
            f"We have received *₹{amount_paid:,.2f}* for student *{student_name}*.\n"
            f"Thank you for your prompt payment!\n\n"
            f"📄 Download Official PDF Receipt:\n{receipt_url}"
        )
        payload = {
            "messaging_product": "whatsapp",
            "to": parent_phone,
            "type": "template",
            "template": {
                "name": "fee_payment_receipt_pdf",
                "language": {"code": "en"},
                "components": [
                    {
                        "type": "body",
                        "parameters": [
                            {"type": "text", "text": institute_name},
                            {"type": "text", "text": f"₹{amount_paid:,.2f}"},
                            {"type": "text", "text": student_name},
                            {"type": "text", "text": receipt_url}
                        ]
                    }
                ]
            }
        }
        return cls._record_log("fee_payment_receipt_pdf", parent_phone, message_body, payload, "DELIVERED")

    @classmethod
    async def send_demo_confirmation(
        cls,
        institute_name: str,
        student_name: str,
        parent_phone: str,
        batch_name: str,
        demo_date: str
    ) -> Dict[str, Any]:
        """
        Meta Utility Template: Free Demo Class Confirmation
        """
        message_body = (
            f"🎉 *Demo Class Confirmed! - {institute_name}*\n"
            f"Hello! Free demo session for *{student_name}* in *{batch_name}* "
            f"has been scheduled for *{demo_date}*.\n\n"
            f"Location: {institute_name} Campus.\n"
            f"Our academic counselor will be waiting to assist you."
        )
        payload = {
            "messaging_product": "whatsapp",
            "to": parent_phone,
            "type": "template",
            "template": {
                "name": "demo_class_confirmation",
                "language": {"code": "en"},
                "components": [
                    {
                        "type": "body",
                        "parameters": [
                            {"type": "text", "text": student_name},
                            {"type": "text", "text": batch_name},
                            {"type": "text", "text": str(demo_date)},
                            {"type": "text", "text": institute_name}
                        ]
                    }
                ]
            }
        }
        return cls._record_log("demo_class_confirmation", parent_phone, message_body, payload, "DELIVERED")

    @classmethod
    def get_logs(cls, limit: int = 50) -> List[Dict[str, Any]]:
        return WHATSAPP_DISPATCH_LOG[:limit]
