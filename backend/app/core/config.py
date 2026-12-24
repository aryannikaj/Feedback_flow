from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.engine import make_url

ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ROOT / ".env", extra="ignore")
    app_name: str = "FeedbackFlow API"
    app_version: str = "0.1.0"
    app_env: str = "development"
    debug: bool = False
    api_v1_prefix: str = "/api/v1"
    cors_origins: list[str] = ["http://localhost:5173", "http://127.0.0.1:5173"]
    database_url: str = "sqlite:///data/feedbackflow.db"

    ml_model_directory: Path = ROOT.parent / "ml/models"
    ml_low_confidence_threshold: float = Field(0.60, ge=0, le=1)

    @property
    def url(self):
        url = make_url(self.database_url)
        if url.get_backend_name() != "sqlite" or not url.database:
            raise ValueError("Provide a SQLite file URL")
        return url.set(database=str((ROOT / url.database).resolve()))


settings = Settings()
