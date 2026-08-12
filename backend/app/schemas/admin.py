from datetime import datetime

from pydantic import BaseModel


class OnboardingMetrics(BaseModel):
    total_started: int
    total_completed: int
    completion_rate: float | None


class TimeToRecommendationMetrics(BaseModel):
    avg_minutes: float | None
    p50_minutes: float | None
    p90_minutes: float | None


class EngagementMetrics(BaseModel):
    children_with_interactions: int
    total_children: int
    engagement_rate: float | None


class OutcomeMetrics(BaseModel):
    total_tried: int
    total_helpful: int
    tried_to_helpful_ratio: float | None


class RetentionMetrics(BaseModel):
    active_last_30d: int
    total_with_history: int
    return_rate_estimate: float | None


class SuccessMetricsOut(BaseModel):
    as_of: datetime
    period_days: int
    onboarding: OnboardingMetrics
    time_to_recommendation: TimeToRecommendationMetrics
    engagement: EngagementMetrics
    outcomes: OutcomeMetrics
    retention: RetentionMetrics
