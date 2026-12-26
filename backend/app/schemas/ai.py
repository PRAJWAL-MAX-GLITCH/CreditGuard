from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator


class AIChatRequest(BaseModel):
    """Payload for sending a message to the CreditGuard AI financial assistant."""

    message: str = Field(..., min_length=1, max_length=1000)
    conversation_id: int | None = Field(default=None, gt=0)

    @field_validator("message")
    @classmethod
    def clean_message(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Message cannot be empty.")
        return cleaned


class RecommendationItem(BaseModel):
    title: str
    category: str
    priority: str
    reasoning: str
    suggestion: str


class AIChatResponse(BaseModel):
    answer: str
    conversation_id: int
    relevant_insights: list[RecommendationItem] = []


class AIMessageResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    role: str
    content: str
    created_at: datetime


class AIConversationSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    created_at: datetime
    updated_at: datetime


class AIConversationDetail(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    created_at: datetime
    updated_at: datetime
    messages: list[AIMessageResponse]


class AIInsightsResponse(BaseModel):
    analysis: dict
    utilization_insight: dict
    recommendations: list[RecommendationItem]
