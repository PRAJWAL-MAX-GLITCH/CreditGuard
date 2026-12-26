from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.ai.chat_service import (
    RateLimitExceededError,
    delete_conversation,
    get_conversation,
    handle_chat,
    list_conversations,
)
from app.ai.financial_analyzer import analyze_user_finances
from app.ai.recommendation_engine import generate_recommendations
from app.api.auth import get_current_user
from app.database.connection import get_db
from app.models.user import User
from app.schemas.ai import (
    AIChatRequest,
    AIChatResponse,
    AIConversationDetail,
    AIConversationSummary,
    AIInsightsResponse,
)

router = APIRouter(prefix="/api/v1/ai", tags=["AI Assistant"])


@router.post("/chat", response_model=AIChatResponse)
def chat_with_assistant(
    payload: AIChatRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Send a question to the AI financial assistant grounded in the user's own data."""
    try:
        return handle_chat(
            db=db,
            user_id=current_user.id,
            message=payload.message,
            conversation_id=payload.conversation_id,
        )
    except RateLimitExceededError as exc:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=str(exc),
        ) from exc
    except LookupError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        ) from exc


@router.get("/insights", response_model=AIInsightsResponse)
def read_ai_insights(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Return transparent financial analysis and rule-based educational recommendations."""
    analysis = analyze_user_finances(db, current_user.id)
    rec_bundle = generate_recommendations(analysis)
    return {
        "analysis": analysis,
        "utilization_insight": rec_bundle["utilization_insight"],
        "recommendations": rec_bundle["recommendations"],
    }


@router.get("/conversations", response_model=list[AIConversationSummary])
def get_conversations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List AI conversations belonging to the authenticated user."""
    return list_conversations(db, current_user.id)


@router.get("/conversations/{conversation_id}", response_model=AIConversationDetail)
def get_conversation_detail(
    conversation_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Retrieve messages for a single conversation owned by the authenticated user."""
    conv = get_conversation(db, current_user.id, conversation_id)
    if conv is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Conversation not found.",
        )
    return conv


@router.delete("/conversations/{conversation_id}")
def remove_conversation(
    conversation_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Delete a conversation owned by the authenticated user."""
    deleted = delete_conversation(db, current_user.id, conversation_id)
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Conversation not found.",
        )
    return {"message": "Conversation deleted successfully.", "id": conversation_id}
