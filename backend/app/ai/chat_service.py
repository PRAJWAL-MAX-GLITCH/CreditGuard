from collections import defaultdict, deque
import logging
import time

import redis
from sqlalchemy.orm import Session

from app.ai.financial_analyzer import analyze_user_finances
from app.ai.llm_service import generate_llm_response
from app.ai.prompt_templates import SYSTEM_PROMPT, build_sanitized_context
from app.ai.recommendation_engine import generate_recommendations
from app.core.config import settings
from app.models.ai_chat import AIConversation, AIMessage

logger = logging.getLogger(__name__)

# In-memory fallback sliding-window rate limiter if Redis is unavailable
_rate_limit_buckets: dict[int, deque[float]] = defaultdict(deque)
_redis_client: redis.Redis | None = None


def _get_redis_client() -> redis.Redis | None:
    global _redis_client
    if _redis_client is None:
        _redis_client = redis.Redis.from_url(
            settings.REDIS_URL,
            decode_responses=True,
            socket_connect_timeout=1,
            socket_timeout=1,
        )
    return _redis_client


class RateLimitExceededError(Exception):
    """Raised when a user exceeds the allowed AI chat requests per minute."""


def check_rate_limit(user_id: int) -> None:
    """Enforce per-user AI chat rate limiting via Redis (with in-memory fallback)."""
    limit = max(1, settings.AI_RATE_LIMIT_PER_MINUTE)
    key = f"creditguard:ai_ratelimit:{user_id}"

    try:
        client = _get_redis_client()
        if client is not None:
            current_count = client.incr(key)
            if current_count == 1:
                client.expire(key, 60)
            if current_count > limit:
                raise RateLimitExceededError(
                    f"Rate limit exceeded. Maximum {limit} AI requests per minute allowed."
                )
            return
    except RateLimitExceededError:
        raise
    except Exception as exc:
        logger.warning("Redis rate limiter unavailable (%s); using in-memory fallback.", exc.__class__.__name__)

    now = time.monotonic()
    window_start = now - 60.0
    bucket = _rate_limit_buckets[user_id]

    while bucket and bucket[0] < window_start:
        bucket.popleft()

    if len(bucket) >= limit:
        raise RateLimitExceededError(
            f"Rate limit exceeded. Maximum {limit} AI requests per minute allowed."
        )
    bucket.append(now)


def reset_rate_limits() -> None:
    """Helper for automated tests to reset both Redis and in-memory rate limit counters."""
    _rate_limit_buckets.clear()
    try:
        client = _get_redis_client()
        if client is not None:
            for key in client.scan_iter("creditguard:ai_ratelimit:*"):
                client.delete(key)
    except Exception:
        pass


def _build_fallback_answer(question: str, analysis: dict, insights: dict) -> str:
    """Generate a deterministic, data-grounded educational answer when LLM is local or unavailable."""
    q = question.lower()
    util_info = insights["utilization_insight"]
    recs = insights["recommendations"]

    lines: list[str] = []

    if any(word in q for word in ("utilization", "limit", "high", "reduce")):
        lines.append("### Credit Utilization Overview")
        lines.append(util_info["explanation"])
        if analysis["total_cards"] > 0:
            lines.append(
                f"- **Total Limit:** INR {analysis['total_credit_limit']}\n"
                f"- **Total Outstanding:** INR {analysis['total_outstanding']}\n"
                f"- **Available Credit:** INR {analysis['available_credit']}"
            )
        lines.append(
            "**Educational Tips:**\n"
            "- Consider paying down balances before your monthly statement billing date.\n"
            "- Keeping utilization below **30%** is a common educational guideline (not a guaranteed score rule)."
        )
    elif any(word in q for word in ("due", "upcoming", "month", "emi", "miss", "overdue")):
        lines.append("### Upcoming & Overdue Obligations")
        if analysis["overdue_payments_count"] > 0:
            lines.append(
                f"- **Overdue:** {analysis['overdue_payments_count']} payment(s) totaling **INR {analysis['overdue_payments_amount']}**."
            )
            for item in analysis["overdue_items"]:
                lines.append(
                    f"  - {item['payment_title']} ({item['payment_type']}): INR {item['amount']} (due {item['due_date']})"
                )
        if analysis["pending_payments_count"] > 0:
            lines.append(
                f"- **Pending:** {analysis['pending_payments_count']} payment(s) totaling **INR {analysis['pending_payments_amount']}**."
            )
            for item in analysis["upcoming_items"]:
                lines.append(
                    f"  - {item['payment_title']} ({item['payment_type']}): INR {item['amount']} (due {item['due_date']})"
                )
        if analysis["overdue_payments_count"] == 0 and analysis["pending_payments_count"] == 0:
            lines.append("You currently have no pending or overdue payments tracked in CreditGuard.")
        lines.append(
            "\n**Tip:** Enable 7-day, 3-day, and 1-day reminders in **Settings** to avoid missed EMI or bill due dates."
        )
    elif any(word in q for word in ("history", "habit", "score", "explain", "behavior")):
        lines.append("### Payment History & Credit Habits")
        lines.append(
            f"- **Completed Payments:** {analysis['paid_payments_count']} (INR {analysis['paid_payments_amount']})\n"
            f"- **Payment Consistency:** {analysis['payment_consistency_pct']}%\n"
            f"- **Current Utilization:** {analysis['utilization_percentage']}%"
        )
        lines.append(
            "\n**About Credit Scores:** CreditGuard calculates educational indicators from your self-tracked records. "
            "Official credit bureau scores depend on lender reporting and bureau models, and cannot be guaranteed."
        )
    else:
        lines.append("### Your CreditGuard Financial Snapshot")
        if not analysis["has_financial_data"]:
            lines.append(
                "You haven't added any credit cards or payment records yet. "
                "Add a card or bill in **My Cards** or **Payments** to get personalized insights."
            )
        else:
            lines.append(
                f"- **Utilization:** {analysis['utilization_percentage']}% ({util_info['category']})\n"
                f"- **Available Credit:** INR {analysis['available_credit']}\n"
                f"- **Pending Payments:** {analysis['pending_payments_count']} (INR {analysis['pending_payments_amount']})\n"
                f"- **Overdue Payments:** {analysis['overdue_payments_count']} (INR {analysis['overdue_payments_amount']})"
            )

    if recs:
        lines.append("\n### Personalized Suggestions")
        for rec in recs[:3]:
            lines.append(f"- **{rec['title']}:** {rec['suggestion']}")

    lines.append(
        "\n*Note: For financial education only — not an official credit bureau score or guaranteed financial outcome.*"
    )
    return "\n\n".join(lines)


def handle_chat(
    db: Session,
    user_id: int,
    message: str,
    conversation_id: int | None = None,
) -> dict:
    """Process a user's AI chat message, persist history, and return answer + insights."""
    check_rate_limit(user_id)

    conversation: AIConversation | None = None
    if conversation_id is not None:
        conversation = (
            db.query(AIConversation)
            .filter(
                AIConversation.id == conversation_id,
                AIConversation.user_id == user_id,
            )
            .first()
        )
        if conversation is None:
            raise LookupError("Conversation not found.")
    else:
        title = message.strip()[:60] or "Financial Assistant Chat"
        conversation = AIConversation(user_id=user_id, title=title)
        db.add(conversation)
        db.flush()

    history_rows = (
        db.query(AIMessage)
        .filter(AIMessage.conversation_id == conversation.id)
        .order_by(AIMessage.id.asc())
        .all()
    )
    history_payload = [
        {"role": row.role, "content": row.content} for row in history_rows
    ]

    analysis = analyze_user_finances(db, user_id)
    insights = generate_recommendations(analysis)
    context_json = build_sanitized_context(analysis, insights)

    answer = generate_llm_response(
        system_prompt=SYSTEM_PROMPT,
        context_json=context_json,
        history_messages=history_payload,
        user_message=message,
    )
    if not answer:
        answer = _build_fallback_answer(message, analysis, insights)

    user_msg = AIMessage(
        conversation_id=conversation.id,
        user_id=user_id,
        role="user",
        content=message.strip(),
    )
    assistant_msg = AIMessage(
        conversation_id=conversation.id,
        user_id=user_id,
        role="assistant",
        content=answer,
    )
    db.add(user_msg)
    db.add(assistant_msg)
    db.commit()

    return {
        "answer": answer,
        "conversation_id": conversation.id,
        "relevant_insights": insights["recommendations"],
    }


def list_conversations(db: Session, user_id: int) -> list[AIConversation]:
    return (
        db.query(AIConversation)
        .filter(AIConversation.user_id == user_id)
        .order_by(AIConversation.updated_at.desc(), AIConversation.id.desc())
        .all()
    )


def get_conversation(
    db: Session,
    user_id: int,
    conversation_id: int,
) -> AIConversation | None:
    return (
        db.query(AIConversation)
        .filter(
            AIConversation.id == conversation_id,
            AIConversation.user_id == user_id,
        )
        .first()
    )


def delete_conversation(
    db: Session,
    user_id: int,
    conversation_id: int,
) -> bool:
    conv = get_conversation(db, user_id, conversation_id)
    if conv is None:
        return False
    db.delete(conv)
    db.commit()
    return True
