from decimal import Decimal

# Configurable educational utilization thresholds
UTILIZATION_LOW_THRESHOLD = Decimal("30.00")
UTILIZATION_MODERATE_THRESHOLD = Decimal("50.00")


def classify_utilization(utilization_pct: Decimal, total_cards: int) -> dict:
    """Classify credit utilization into an educational guideline band."""
    if total_cards == 0:
        return {
            "category": "No Active Cards",
            "level": "neutral",
            "explanation": (
                "You do not have any active credit cards tracked yet. "
                "Add a card (without sensitive card numbers or CVV) to view utilization insights."
            ),
            "guideline_note": (
                "Educational guideline only: utilization thresholds are general habits, "
                "not universal credit bureau scoring rules."
            ),
        }

    if utilization_pct < UTILIZATION_LOW_THRESHOLD:
        return {
            "category": "Lower Utilization Range (<30%)",
            "level": "healthy",
            "explanation": (
                f"Your current credit utilization is {utilization_pct:.2f}%, which is below the 30% "
                "general educational guideline."
            ),
            "guideline_note": (
                "General educational guideline: keeping reported balances lower relative to limits "
                "helps preserve available credit buffer, though it does not guarantee a specific credit score."
            ),
        }

    if utilization_pct <= UTILIZATION_MODERATE_THRESHOLD:
        return {
            "category": "Increasing Utilization (30%–50%)",
            "level": "moderate",
            "explanation": (
                f"Your current credit utilization is {utilization_pct:.2f}%, which is in the 30%–50% range."
            ),
            "guideline_note": (
                "General educational guideline: paying down balances before statement generation "
                "may help keep utilization lower. This is an educational guideline, not a scoring guarantee."
            ),
        }

    return {
        "category": "Elevated Utilization (>50%)",
        "level": "high",
        "explanation": (
            f"Your current credit utilization is {utilization_pct:.2f}%, which is above 50% of your total limit."
        ),
        "guideline_note": (
            "General educational guideline: consider reviewing spending and reducing outstanding "
            "balances to free up available credit. Lower utilization does not guarantee an official score change."
        ),
    }


def generate_recommendations(analysis: dict) -> dict:
    """Generate rule-based, data-grounded educational insights and recommendations."""
    utilization_pct = Decimal(analysis["utilization_percentage"])
    total_cards = analysis["total_cards"]
    overdue_count = analysis["overdue_payments_count"]
    pending_count = analysis["pending_payments_count"]
    paid_count = analysis["paid_payments_count"]
    consistency_pct = analysis["payment_consistency_pct"]

    utilization_insight = classify_utilization(utilization_pct, total_cards)
    recommendations: list[dict] = []

    if not analysis["has_financial_data"]:
        recommendations.append(
            {
                "title": "Start Tracking Cards & Bills",
                "category": "onboarding",
                "priority": "info",
                "reasoning": "No active credit cards or payment records were found in your account.",
                "suggestion": (
                    "Add your credit card limits and upcoming bills or EMIs so CreditGuard can "
                    "calculate utilization and send timely reminders."
                ),
            }
        )
        return {
            "utilization_insight": utilization_insight,
            "recommendations": recommendations,
        }

    # Utilization-based guidance
    if total_cards > 0 and utilization_pct > UTILIZATION_MODERATE_THRESHOLD:
        recommendations.append(
            {
                "title": "Consider Reducing Outstanding Card Balances",
                "category": "utilization",
                "priority": "high",
                "reasoning": (
                    f"Your total outstanding is INR {analysis['total_outstanding']} out of "
                    f"INR {analysis['total_credit_limit']} ({utilization_pct:.2f}% utilization)."
                ),
                "suggestion": (
                    "Review recent card spending and consider making an interim payment before your "
                    "statement billing date. Lower reported utilization is generally healthier for credit profiles."
                ),
            }
        )
    elif total_cards > 0 and utilization_pct >= UTILIZATION_LOW_THRESHOLD:
        recommendations.append(
            {
                "title": "Keep an Eye on Rising Utilization",
                "category": "utilization",
                "priority": "medium",
                "reasoning": (
                    f"Utilization is currently {utilization_pct:.2f}% with INR {analysis['available_credit']} available."
                ),
                "suggestion": (
                    "Try keeping balances below 30% of your total limit when possible to maintain a comfortable buffer."
                ),
            }
        )

    # Overdue payment guidance
    if overdue_count > 0:
        recommendations.append(
            {
                "title": f"Address {overdue_count} Overdue Payment(s)",
                "category": "overdue",
                "priority": "high",
                "reasoning": (
                    f"You have {overdue_count} overdue payment(s) totaling INR {analysis['overdue_payments_amount']}."
                ),
                "suggestion": (
                    "Review your overdue due dates immediately, settle them if already paid, and enable "
                    "7-day, 3-day, and 1-day reminders in Settings."
                ),
            }
        )

    # Upcoming payment guidance
    if pending_count > 0:
        recommendations.append(
            {
                "title": f"Plan Funds for {pending_count} Upcoming Payment(s)",
                "category": "upcoming",
                "priority": "medium",
                "reasoning": (
                    f"You have {pending_count} pending bill(s)/EMI(s) totaling INR {analysis['pending_payments_amount']}."
                ),
                "suggestion": (
                    "Set aside funds ahead of your upcoming due dates to avoid late fees and missed-payment stress."
                ),
            }
        )

    # Positive payment discipline recognition
    if overdue_count == 0 and paid_count > 0 and consistency_pct >= 80:
        recommendations.append(
            {
                "title": "Consistent Payment Discipline",
                "category": "habit",
                "priority": "positive",
                "reasoning": (
                    f"You have {paid_count} completed payment(s) with zero overdue items "
                    f"({consistency_pct}% consistency)."
                ),
                "suggestion": (
                    "Keep maintaining your reminder schedule and paying bills on or before the due date."
                ),
            }
        )

    return {
        "utilization_insight": utilization_insight,
        "recommendations": recommendations,
    }
