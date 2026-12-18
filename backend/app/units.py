"""Weight unit conversion.

The database stores every weight in kg. These helpers convert at the
edges: when a lb value comes in from the user, and when we display a
weight in the user's preferred unit.
"""

from enum import StrEnum

KG_PER_LB = 0.45359237  # exact, by international definition


class WeightUnit(StrEnum):
    KG = "kg"
    LB = "lb"


def to_kg(value: float, unit: WeightUnit) -> float:
    """Convert a weight entered in `unit` to kg for storage."""
    return value if unit == WeightUnit.KG else value * KG_PER_LB


def from_kg(value_kg: float, unit: WeightUnit) -> float:
    """Convert a stored kg weight to `unit` for display."""
    return value_kg if unit == WeightUnit.KG else value_kg / KG_PER_LB
