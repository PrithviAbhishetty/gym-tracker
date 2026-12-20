def test_settings_default_to_kg_and_can_change(client):
    assert client.get("/api/settings").json() == {"preferred_unit": "kg"}
    client.patch("/api/settings", json={"preferred_unit": "lb"})
    assert client.get("/api/settings").json() == {"preferred_unit": "lb"}


def test_unknown_unit_is_rejected(client):
    response = client.patch("/api/settings", json={"preferred_unit": "stone"})
    assert response.status_code == 422


def test_create_and_list_exercises(client):
    created = client.post("/api/exercises", json={"name": " Rowing ", "kind": "cardio"})
    assert created.status_code == 201
    assert created.json()["name"] == "Rowing"
    assert client.get("/api/exercises").json() == [created.json()]


def test_exercise_names_are_unique_ignoring_case(client, bench):
    response = client.post("/api/exercises", json={"name": "bench press"})
    assert response.status_code == 409


def test_bad_exercises_are_rejected(client):
    assert client.post("/api/exercises", json={"name": "  "}).status_code == 422
    bad_kind = {"name": "Yoga", "kind": "stretching"}
    assert client.post("/api/exercises", json=bad_kind).status_code == 422
