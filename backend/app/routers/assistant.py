from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlmodel import Session

from ..assistant import Assistant
from ..auth import require_role
from ..db import get_session
from ..models import User
from .customer import _household

router = APIRouter(prefix="/api/assistant", tags=["assistant"])
customer = require_role("customer")


class ChatIn(BaseModel):
    message: str = Field(min_length=1, max_length=500)
    history: list[dict] = []
    lang: str = "en"


class DoIn(BaseModel):
    action: str = Field(max_length=40)
    lang: str = "en"


@router.post("/chat")
def chat(body: ChatIn, user: User = Depends(customer), session: Session = Depends(get_session)):
    return Assistant(session, _household(session, user), body.lang).reply(body.message, body.history[-8:])


@router.post("/do")
def do(body: DoIn, user: User = Depends(customer), session: Session = Depends(get_session)):
    """Buttons in the chat (swap a day, add breakfasts, make it cheaper) run here."""
    return Assistant(session, _household(session, user), body.lang).do(body.action)
