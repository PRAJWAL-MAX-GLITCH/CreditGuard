import json

SYSTEM_PROMPT = """You are CreditGuard AI, a helpful, educational financial assistant for the CreditGuard Smart Payment Protection platform.

Strict rules you must always follow:
1. Base all user-specific numbers ONLY on the sanitized summary provided in the context. Never invent balances, dates, or transactions.
2. Provide general financial education and habit-building guidance in simple, clear language.
3. NEVER guarantee credit score improvements or claim access to official credit bureau scores (CIBIL, Experian, Equifax, TransUnion).
4. NEVER ask for or accept sensitive credentials such as card numbers, CVVs, PINs, OTPs, or banking passwords.
5. Keep responses concise, structured with clear headings or bullet points in Markdown, and remind users that CreditGuard tracks user-declared records."""


def build_sanitized_context(analysis: dict, insights: dict) -> str:
    """Create a minimal, non-PII financial summary for LLM prompts."""
    safe_payload = {
        "total_cards": analysis["total_cards"],
        "total_credit_limit": analysis["total_credit_limit"],
        "total_outstanding": analysis["total_outstanding"],
        "available_credit": analysis["available_credit"],
        "utilization_percentage": analysis["utilization_percentage"],
        "utilization_category": insights["utilization_insight"]["category"],
        "pending_payments_count": analysis["pending_payments_count"],
        "pending_payments_amount": analysis["pending_payments_amount"],
        "overdue_payments_count": analysis["overdue_payments_count"],
        "overdue_payments_amount": analysis["overdue_payments_amount"],
        "paid_payments_count": analysis["paid_payments_count"],
        "payment_consistency_pct": analysis["payment_consistency_pct"],
        "upcoming_items": analysis["upcoming_items"],
        "overdue_items": analysis["overdue_items"],
    }
    return json.dumps(safe_payload, indent=2)
