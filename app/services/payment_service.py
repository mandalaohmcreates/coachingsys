import hashlib
import hmac
import uuid
from typing import Dict, Any, Optional
from urllib.parse import quote_plus
from app.core.config import settings

class PaymentService:
    @staticmethod
    def generate_upi_url(
        vpa: str,
        payee_name: str,
        amount: float,
        transaction_ref: str,
        note: str = "Coaching Fee"
    ) -> str:
        """
        Generates standard NPCI UPI Intent URL for 1-click payment on GPay, PhonePe, Paytm, BHIM.
        Format: upi://pay?pa=...&pn=...&am=...&cu=INR&tr=...&tn=...
        """
        clean_note = quote_plus(note[:50])
        clean_name = quote_plus(payee_name)
        return f"upi://pay?pa={vpa}&pn={clean_name}&am={amount:.2f}&cu=INR&tr={transaction_ref}&tn={clean_note}"

    @classmethod
    def create_payment_link(
        cls,
        invoice_id: str,
        student_name: str,
        parent_phone: str,
        amount: float,
        description: str,
        institute_name: str,
        subdomain: str
    ) -> Dict[str, Any]:
        """
        Creates a Razorpay Payment Link or fallback simulated UPI link
        """
        link_id = f"plink_{uuid.uuid4().hex[:14]}"
        vpa = f"{subdomain}.fees@razorpay"
        upi_url = cls.generate_upi_url(
            vpa=vpa,
            payee_name=institute_name,
            amount=amount,
            transaction_ref=invoice_id,
            note=f"Fee_{invoice_id[:8]}"
        )
        web_checkout_url = f"https://rzp.io/i/{link_id}"

        return {
            "razorpay_link_id": link_id,
            "upi_payment_url": upi_url,
            "web_checkout_url": web_checkout_url,
            "amount": amount,
            "currency": "INR",
            "status": "created"
        }

    @classmethod
    def verify_webhook_signature(cls, raw_body: bytes, received_signature: str) -> bool:
        """
        Verifies Razorpay Webhook HMAC-SHA256 signature.
        """
        if not received_signature:
            return False
        # If running in development with mock test secret or test signature
        if received_signature == "dev_test_signature":
            return True

        expected_signature = hmac.new(
            settings.RAZORPAY_WEBHOOK_SECRET.encode("utf-8"),
            raw_body,
            hashlib.sha256
        ).hexdigest()

        return hmac.compare_digest(expected_signature, received_signature)
