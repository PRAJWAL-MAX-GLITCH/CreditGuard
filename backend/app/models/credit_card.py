from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    SmallInteger,
    String,
    func,
)
from sqlalchemy.orm import relationship

from app.database.base import Base


class CreditCard(Base):
    """Stores non-sensitive credit card metadata for tracking bills and utilization.

    Real card numbers, CVVs, PINs, OTPs, and banking credentials are never stored.
    """

    __tablename__ = "credit_cards"
    __table_args__ = (
        CheckConstraint("credit_limit > 0", name="ck_credit_cards_limit_positive"),
        CheckConstraint(
            "current_outstanding >= 0",
            name="ck_credit_cards_outstanding_non_negative",
        ),
        CheckConstraint(
            "current_outstanding <= credit_limit",
            name="ck_credit_cards_outstanding_within_limit",
        ),
        CheckConstraint(
            "billing_date >= 1 AND billing_date <= 31",
            name="ck_credit_cards_billing_date_valid",
        ),
        CheckConstraint(
            "due_date >= 1 AND due_date <= 31",
            name="ck_credit_cards_due_date_valid",
        ),
    )

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    card_name = Column(String(100), nullable=False)
    bank_name = Column(String(100), nullable=False)
    credit_limit = Column(Numeric(12, 2), nullable=False)
    current_outstanding = Column(
        Numeric(12, 2),
        nullable=False,
        default=0,
        server_default="0",
    )
    billing_date = Column(SmallInteger, nullable=False)
    due_date = Column(SmallInteger, nullable=False)
    is_active = Column(Boolean, nullable=False, default=True, server_default="true")
    created_at = Column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )
    updated_at = Column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    user = relationship("User", back_populates="credit_cards")
    payments = relationship("Payment", back_populates="credit_card")

    def __repr__(self) -> str:
        return f"<CreditCard id={self.id} card_name={self.card_name!r} bank={self.bank_name!r}>"
