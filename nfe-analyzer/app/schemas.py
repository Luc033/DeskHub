from typing import Any, Literal

from pydantic import BaseModel, Field


AggregationType = Literal[
    "sum",
    "avg",
    "min",
    "max",
    "count",
    "countDistinct",
]


FilterOperator = Literal[
    "equals",
    "notEquals",
    "contains",
    "notContains",
    "startsWith",
    "endsWith",
    "gt",
    "gte",
    "lt",
    "lte",
    "between",
    "in",
    "notIn",
    "before",
    "after",
    "isEmpty",
    "isNotEmpty",
]


class MetricSpec(BaseModel):

    field: str

    aggregation: AggregationType

    alias: str | None = None


class FilterSpec(BaseModel):

    field: str

    operator: FilterOperator

    value: Any | None = None


class SortSpec(BaseModel):

    field: str

    direction: Literal[
        "asc",
        "desc"
    ] = "asc"


class AnalysisConfig(BaseModel):

    scope: Literal[
        "nfe",
        "item"
    ] = "nfe"

    groupBy: list[str] = Field(
        default_factory=list,
        max_length=3
    )

    metrics: list[MetricSpec] = Field(
        min_length=1
    )

    filters: list[FilterSpec] = Field(
        default_factory=list
    )

    sort: list[SortSpec] = Field(
        default_factory=list,
        max_length=5
    )

    includeCancelled: bool = False