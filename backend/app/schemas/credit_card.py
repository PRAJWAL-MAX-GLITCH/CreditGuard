from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


class CreditCardCreate(BaseModel):
    """Payload for adding a non-sensitive credit card."""

    card_name: str = Field(..., min_length=2, max_length=100)
    bank_name: str = Field(..., min_length=2, max_length=100)
    credit_limit: Decimal = Field(..., gt=0, max_digits=12, decimal_places=2)
    current_outstanding: Decimal = Field(
        default=Decimal("0.00"),
        ge=0,
        max_digits=12,
        decimal_places=2,
    )
    billing_date: int = Field(..., ge=1, le=31)
    due_date: int = Field(..., ge=1, le=31)

    @field_validator("card_name", "bank_name")
    @classmethod
    def clean_text(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Must be at least 2 characters long.")
        return cleaned

    @model_validator(mode="after")
    def validate_outstanding_within_limit(self) -> "CreditCardCreate":
        if self.current_outstanding > self.credit_limit:
            raise ValueError("Current outstanding balance cannot exceed credit limit.")
        return self


class CreditCardUpdate(BaseModel):
    """Payload for updating credit card details."""

    card_name: str | None = Field(default=None, min_length=2, max_length=100)
    bank_name: str | None = Field(default=None, min_length=2, max_length=100)
    credit_limit: Decimal | None = Field(default=None, gt=0, max_digits=12, decimal_places=2)
    current_outstanding: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    billing_date: int | None = Field(default=None, ge=1, le=31)
    due_date: int | None = Field(default=None, ge=1, le=31)

    @field_validator("card_name", "bank_name")
    @classmethod
    def clean_optional_text(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Must be at least 2 characters long.")
        return cleaned


class CreditCardResponse(BaseModel):
    """Credit card response including computed available credit and utilization."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    card_name: str
    bank_name: str
    credit_limit: Decimal
    current_outstanding: Decimal
    available_credit: Decimal
    utilization_percentage: Decimal
    billing_date: int
    due_date: int
    is_active: bool
    created_at: datetime
    updated_at: datetime
