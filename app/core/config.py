import os
from typing import Optional
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    PROJECT_NAME: str = "Coaching POS SaaS"
    ENVIRONMENT: str = "development"
    SECRET_KEY: str = "supersecret-jwt-signing-key-for-coaching-pos-saas-2026"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 24 hours

    # Database
    DATABASE_URL: str = "sqlite:///./coaching_pos.db"

    # Redis & Celery
    REDIS_URL: str = "redis://localhost:6379/0"
    CELERY_BROKER_URL: str = "redis://localhost:6379/0"
    CELERY_RESULT_BACKEND: str = "redis://localhost:6379/0"

    # Razorpay
    RAZORPAY_KEY_ID: str = "rzp_test_ApexInstitute123"
    RAZORPAY_KEY_SECRET: str = "secretApexKey456789"
    RAZORPAY_WEBHOOK_SECRET: str = "apex_wh_secret_hmac_999"

    # Meta WhatsApp Cloud API
    META_WHATSAPP_TOKEN: str = "EAABmockMetaWhatsAppTokenForCoachingPOS"
    META_WHATSAPP_PHONE_ID: str = "109876543210987"
    META_WHATSAPP_ACCOUNT_ID: str = "123456789012345"
    META_WHATSAPP_VERIFY_TOKEN: str = "coaching_pos_verify_token_secure"

    # AWS S3 / Cloudflare R2
    AWS_ACCESS_KEY_ID: str = "mock_aws_key"
    AWS_SECRET_ACCESS_KEY: str = "mock_aws_secret"
    AWS_REGION: str = "ap-south-1"
    S3_BUCKET_NAME: str = "coaching-pos-assets"

    class Config:
        env_file = ".env"
        extra = "allow"

settings = Settings()
