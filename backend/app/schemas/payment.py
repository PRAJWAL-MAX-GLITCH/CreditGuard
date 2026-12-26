from datetime import date, datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.payment import PaymentStatus, PaymentType


class PaymentCreate(BaseModel):
    """Payload for creating a payment tracking record."""

    credit_card_id: int | None = Field(default=None, gt=0)
    payment_title: str = Field(..., min_length=2, max_length=150)
    amount: Decimal = Field(..., gt=0, max_digits=12, decimal_places=2)
    payment_type: PaymentType
    due_date: date
    description: str | None = Field(default=None, max_length=500)

    @field_validator("payment_title")
    @classmethod
    def clean_title(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Payment title must be at least 2 characters long.")
        return cleaned


class PaymentUpdate(BaseModel):
    """Payload for updating eligible fields of an unpaid payment record."""

    credit_card_id: int | None = Field(default=None, gt=0)
    payment_title: str | None = Field(default=None, min_length=2, max_length=150)
    amount: Decimal | None = Field(default=None, gt=0, max_digits=12, decimal_places=2)
    payment_type: PaymentType | None = None
    due_date: date | None = None
    description: str | None = Field(default=None, max_length=500)

    @field_validator("payment_title")
    @classmethod
    def clean_optional_title(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Payment title must be at least 2 characters long.")
        return cleaned


class PaymentResponse(BaseModel):
    """Safe payment record response."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    credit_card_id: int | None
    payment_title: str
    amount: Decimal
    payment_type: PaymentType
    payment_status: PaymentStatus
    due_date: date
    paid_at: datetime | None
    description: str | None
    is_overdue: bool = False
    created_at: datetime
    updated_at: datetime


class PaymentHistoryResponse(BaseModel):
    """Paginated payment history response."""

    items: list[PaymentResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class DashboardSummaryResponse(BaseModel):
    """Aggregated financial summary for the authenticated user."""

    total_cards: int
    total_credit_limit: Decimal
    total_outstanding: Decimal
    available_credit: Decimal
    utilization_percentage: Decimal
    pending_payments_count: int
    pending_payments_amount: Decimal
    overdue_payments_count: int
    overdue_payments_amount: Decimal
