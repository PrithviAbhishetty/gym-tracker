import pytest

from app.units import WeightUnit, from_kg, to_kg


def test_kg_is_unchanged():
    assert to_kg(100, WeightUnit.KG) == 100
    assert from_kg(100, WeightUnit.KG) == 100


def test_lb_to_kg():
    assert to_kg(100, WeightUnit.LB) == pytest.approx(45.359237)


@pytest.mark.parametrize("value", [0, 2.5, 45, 135, 315.5])
def test_round_trip_lb(value):
    assert from_kg(to_kg(value, WeightUnit.LB), WeightUnit.LB) == pytest.approx(value)
