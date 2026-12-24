from pydantic import AwareDatetime, BaseModel, Field

from app.schemas.feedback import Score


class Evaluation(BaseModel):
    accuracy: Score
    macro: dict[str, Score] = Field(serialization_alias="macro avg")


class ModelInfo(BaseModel):
    available: bool = True
    model_version: str = Field(pattern=r"^[\w.+-]{1,64}$")
    category_algorithm: str
    urgency_algorithm: str
    supported_categories: list[str]
    supported_urgencies: list[str]
    training_size: int = Field(gt=0)
    training_timestamp: AwareDatetime
    dataset_provenance: str
    urgency_threshold: Score
    urgent_recall: Score
    synthetic_test_metrics: dict[str, Evaluation]
