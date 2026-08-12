from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "postgresql+asyncpg://polaris:polaris@localhost:5432/polaris"
    redis_url: str = "redis://localhost:6379/0"
    jwt_secret: str = "change-me-in-production"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 60
    refresh_token_expire_days: int = 30
    magic_link_expire_minutes: int = 15
    frontend_url: str = "http://localhost:5173"
    rate_limit_enabled: bool = True
    rate_limit_auth: str = "5/minute"
    rate_limit_complete: str = "10/hour"
    recommendation_cache_ttl: int = 0  # seconds; 0 = disabled


settings = Settings()
