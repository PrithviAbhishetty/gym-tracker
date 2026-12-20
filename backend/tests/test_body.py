def test_log_list_and_delete_body_weight(client):
    for day, kg in (("2026-01-08", 75.4), ("2026-01-15", 75.1), ("2026-01-01", 75.0)):
        body = {"measured_on": day, "weight_kg": kg}
        assert client.post("/api/body/weights", json=body).status_code == 201

    entries = client.get("/api/body/weights").json()
    assert [e["weight_kg"] for e in entries] == [75.1, 75.4, 75.0]  # newest first
    assert len(client.get("/api/body/weights?limit=1").json()) == 1

    url = f"/api/body/weights/{entries[0]['id']}"
    assert client.delete(url).status_code == 204
    assert client.delete(url).status_code == 404


def test_body_weight_must_be_positive_and_dated(client):
    for body in ({"measured_on": "2026-01-01", "weight_kg": 0}, {"weight_kg": 75}):
        assert client.post("/api/body/weights", json=body).status_code == 422


def test_log_several_measurements_at_once(client):
    body = [
        {"measured_on": "2026-01-01", "site": "chest", "circumference_cm": 98.5},
        {"measured_on": "2026-01-01", "site": "left_arm", "circumference_cm": 34},
    ]
    assert client.post("/api/body/measurements", json=body).status_code == 201

    entries = client.get("/api/body/measurements").json()
    assert {e["site"]: e["circumference_cm"] for e in entries} == {
        "chest": 98.5,
        "left_arm": 34,
    }
    [chest] = client.get("/api/body/measurements?site=chest").json()
    assert chest["circumference_cm"] == 98.5

    assert (
        client.delete(f"/api/body/measurements/{entries[0]['id']}").status_code == 204
    )
    assert len(client.get("/api/body/measurements").json()) == 1


def test_one_bad_measurement_saves_none(client):
    body = [
        {"measured_on": "2026-01-01", "site": "chest", "circumference_cm": 98.5},
        {"measured_on": "2026-01-01", "site": "tail", "circumference_cm": 30},
    ]
    assert client.post("/api/body/measurements", json=body).status_code == 422
    assert client.get("/api/body/measurements").json() == []
