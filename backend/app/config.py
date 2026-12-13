import os
from dataclasses import dataclass
from pathlib import Path
from typing import Dict, Set

from dotenv import load_dotenv

# Load backend/.env if present
load_dotenv(Path(__file__).resolve().parent.parent / ".env")


@dataclass(frozen=True)
class Settings:
    app_name: str = "GenAI Inventory Assistant"
    database_url: str = os.getenv("DATABASE_URL", "sqlite:///./inventory_assistant.db")
    llm_provider: str = os.getenv("LLM_PROVIDER", "auto")  # auto | groq | local
    groq_api_key: str = os.getenv("GROQ_API_KEY", "")
    groq_model: str = os.getenv("GROQ_MODEL", "openai/gpt-oss-120b")


settings = Settings()

ROLE_PERMISSIONS: Dict[str, Set[str]] = {
    "admin": {"read", "forecast", "ingest", "draft_po", "approve_po", "view_audit"},
    "planner": {"read", "forecast", "ingest", "draft_po"},
    "viewer": {"read", "forecast"},
}


def has_permission(role: str, permission: str) -> bool:
    perms = ROLE_PERMISSIONS.get(role.lower(), ROLE_PERMISSIONS["viewer"])
    return permission in perms
