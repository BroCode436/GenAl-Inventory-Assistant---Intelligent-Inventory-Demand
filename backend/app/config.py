import os
from dataclasses import dataclass
from typing import Dict, Set


@dataclass(frozen=True)
class Settings:
    app_name: str = "GenAI Inventory Assistant"
    database_url: str = os.getenv("DATABASE_URL", "sqlite:///./inventory_assistant.db")
    llm_provider: str = os.getenv("LLM_PROVIDER", "auto")  # auto | gemini | openai | local
    gemini_api_key: str = os.getenv("GEMINI_API_KEY", "")
    openai_api_key: str = os.getenv("OPENAI_API_KEY", "")
    llm_model: str = os.getenv("LLM_MODEL", "gemini-2.0-flash")


settings = Settings()

ROLE_PERMISSIONS: Dict[str, Set[str]] = {
    "admin": {"read", "forecast", "ingest", "draft_po", "approve_po", "view_audit"},
    "planner": {"read", "forecast", "ingest", "draft_po"},
    "viewer": {"read", "forecast"},
}


def has_permission(role: str, permission: str) -> bool:
    perms = ROLE_PERMISSIONS.get(role.lower(), ROLE_PERMISSIONS["viewer"])
    return permission in perms
