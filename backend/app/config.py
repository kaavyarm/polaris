from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

_WEAK_JWT_SECRET = "change-me-in-production"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "postgresql+asyncpg://polaris:polaris@localhost:5432/polaris"
    redis_url: str = "redis://localhost:6379/0"
    jwt_secret: str = _WEAK_JWT_SECRET
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 60
    refresh_token_expire_days: int = 30
    magic_link_expire_minutes: int = 15
    frontend_url: str = "http://localhost:5173"
    rate_limit_enabled: bool = True
    rate_limit_auth: str = "5/minute"
    rate_limit_complete: str = "10/hour"
    recommendation_cache_ttl: int = 0  # seconds; 0 = disabled
    resend_api_key: str = ""
    email_from: str = "onboarding@resend.dev"
    anthropic_api_key: str = ""  # empty = journal suggestions are turned off
    journal_ai_model: str = "claude-opus-5-6"
    rate_limit_ai: str = "20/hour"
    admin_emails: str = ""  # comma-separated; empty = nobody can read /admin routes

    @property
    def admin_email_set(self) -> set[str]:
        return {e.strip().lower() for e in self.admin_emails.split(",") if e.strip()}

    @field_validator("jwt_secret")
    @classmethod
    def jwt_secret_must_not_be_default(cls, v: str) -> str:
        if v == _WEAK_JWT_SECRET:
            import logging

            logging.getLogger(__name__).critical(
                "JWT_SECRET is still the default weak value. "
                "Set a strong random secret via the JWT_SECRET environment variable. "
                'Generate one with: python -c "import secrets; print(secrets.token_hex(32))"'
            )
        return v


settings = Settings()
