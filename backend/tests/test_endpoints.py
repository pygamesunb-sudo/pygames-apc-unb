"""teste automatico do backend (test_endpoints.py).

Branch comment: leitura academica do codigo, sem mudar o comportamento.
"""
import asyncio
import json

import pytest
from fastapi.testclient import TestClient
from unittest.mock import AsyncMock, patch

from app.main import app

client = TestClient(app)
TEST_AUTH = {"Authorization": "Bearer mock-testing-token-apc"}


def _allow_test_user(monkeypatch):
    """O token ficticio so vale dentro do teste. A API publicada continua exigindo o Firebase."""
    from app.config import settings

    monkeypatch.setattr(settings, "testing_bypass_auth", True)


def test_health_check():
    """Testa se a rota de status da API esta operacional."""
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert "version" in data


@patch("app.routers.submissions.firebase_service.save_submission_to_db", new_callable=AsyncMock)
@patch("app.routers.submissions.firebase_service.get_problem")
def test_submit_code_success(mock_get_problem, mock_save, monkeypatch):
    _allow_test_user(monkeypatch)
    mock_save.return_value = {"coding_points": 50, "total_score": 50}
    """Testa submissao de codigo correta com mock de banco de dados."""
    # Configura o mock para retornar um problema valido com casos de teste
    mock_get_problem.return_value = {
        "title": "Soma de Dois Numeros",
        "test_cases": [
            {"input": "3\n5\n", "expected_output": "8"},
            {"input": "10\n-2\n", "expected_output": "8"}
        ],
        "solution": "a = int(input())\nb = int(input())\nprint(a + b)"
    }

    # Codigo enviado pelo usuario (correto)
    user_code = "a = int(input())\nb = int(input())\nprint(a + b)"

    response = client.post(
        "/api/submissions/submit",
        json={"problem_id": "test-problem-id", "code": user_code},
        headers=TEST_AUTH,
    )

    assert response.status_code == 200
    data = response.json()
    assert "all_passed" in data
    assert data["all_passed"] is True
    assert data["score"] == 100
    assert len(data["results"]) == 2
    assert data["results"][0]["passed"] is True


@patch("app.routers.submissions.firebase_service.save_submission_to_db", new_callable=AsyncMock)
@patch("app.routers.submissions.firebase_service.get_problem")
def test_submit_code_failure(mock_get_problem, mock_save, monkeypatch):
    _allow_test_user(monkeypatch)
    mock_save.return_value = {"coding_points": 0, "total_score": 0}
    """Testa submissao de codigo incorreta que falha nos casos de teste."""
    mock_get_problem.return_value = {
        "title": "Soma de Dois Numeros",
        "test_cases": [
            {"input": "3\n5\n", "expected_output": "8"}
        ]
    }

    # Codigo enviado pelo usuario (incorreto)
    user_code = "a = int(input())\nb = int(input())\nprint(a * b)"

    response = client.post(
        "/api/submissions/submit",
        json={"problem_id": "test-problem-id", "code": user_code},
        headers=TEST_AUTH,
    )

    assert response.status_code == 200
    data = response.json()
    assert data["all_passed"] is False
    assert data["score"] == 0
    assert len(data["results"]) == 1
    assert data["results"][0]["passed"] is False
    assert data["results"][0]["actual_output"] == "15"


@patch("app.routers.submissions.firebase_service.get_problem")
def test_submit_code_not_found(mock_get_problem, monkeypatch):
    _allow_test_user(monkeypatch)
    """Testa erro 404 ao submeter para ID de problema inexistente."""
    mock_get_problem.return_value = None

    response = client.post(
        "/api/submissions/submit",
        json={"problem_id": "non-existent-id", "code": "print(1)"},
        headers=TEST_AUTH,
    )

    assert response.status_code == 404
    assert "nao encontrado" in response.json()["detail"].lower()


def test_submit_code_too_long(monkeypatch):
    _allow_test_user(monkeypatch)
    """Testa se rejeita codigo acima do limite de caracteres."""
    huge_code = "print(1)\n" * 2000  # Excede limite MAX_CODE_LENGTH
    response = client.post(
        "/api/submissions/submit",
        json={"problem_id": "test-id", "code": huge_code},
        headers=TEST_AUTH,
    )
    assert response.status_code == 400
    assert "excede o limite" in response.json()["detail"].lower()


def test_score_row_hides_private_fields_and_keeps_points():
    from app.services.firebase_service import public_score_row

    row = public_score_row({
        "uid": "ana",
        "name": "Ana",
        "email": "ana@example.com",
        "photo_url": "https://example.com/ana.png",
        "gemini_api_key": "secreta",
        "use_custom_key": True,
        "total_score": 80,
        "coding_points": 50,
        "solved_problems": ["ex-1", "ex-2"],
        "games": {"doodle": 10, "snake": 20, "invaders": 0},
    })

    assert row["name"] == "Ana"
    assert row["total_score"] == 80
    assert row["coding_points"] == 50
    assert row["solved_count"] == 2
    assert row["games"]["doodle"] == 10
    assert "gemini_api_key" not in row
    assert "use_custom_key" not in row
    assert "solved_problems" not in row


def test_learning_row_requires_real_progress_and_hides_email():
    from app.services.firebase_service import learning_board_row

    assert learning_board_row({"coding_points": 0, "solved_problems": []}) is None
    row = learning_board_row({
        "uid": "ana",
        "name": "Ana",
        "email": "ana@example.com",
        "gemini_api_key": "secreta",
        "coding_points": 50,
        "solved_problems": ["ex-1"],
    })
    assert row["coding_points"] == 50
    assert row["solved_count"] == 1
    assert "email" not in row
    assert "gemini_api_key" not in row


def test_leaderboard_requires_authentication():
    response = client.get("/api/users/leaderboard")
    assert response.status_code == 401


@patch("app.routers.users.firebase_service.get_leaderboard_data", new_callable=AsyncMock)
def test_leaderboard_with_data(mock_board, monkeypatch):
    from app.config import settings

    monkeypatch.setattr(settings, "testing_bypass_auth", True)
    mock_board.return_value = [{
        "uid": "ana",
        "name": "Ana",
        "total_score": 80,
        "coding_points": 50,
        "games": {"doodle": 10, "snake": 20, "invaders": 0},
    }]
    response = client.get(
        "/api/users/leaderboard",
        headers={"Authorization": "Bearer mock-testing-token-apc"},
    )
    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"
    assert response.json()[0]["total_score"] == 80
    assert "gemini_api_key" not in response.json()[0]


@patch("app.routers.users.firebase_service.get_leaderboard_data", new_callable=AsyncMock)
def test_leaderboard_without_data(mock_board, monkeypatch):
    from app.config import settings

    monkeypatch.setattr(settings, "testing_bypass_auth", True)
    mock_board.return_value = []
    response = client.get(
        "/api/users/leaderboard",
        headers={"Authorization": "Bearer mock-testing-token-apc"},
    )
    assert response.status_code == 200
    assert response.json() == []


@patch("app.routers.users.firebase_service.get_learning_leaderboard_data", new_callable=AsyncMock)
def test_learning_board_with_and_without_data(mock_board, monkeypatch):
    from app.config import settings

    monkeypatch.setattr(settings, "testing_bypass_auth", True)
    mock_board.return_value = [{"uid": "ana", "name": "Ana", "coding_points": 50, "solved_count": 1}]
    response = client.get(
        "/api/users/leaderboard?kind=learning",
        headers={"Authorization": "Bearer mock-testing-token-apc"},
    )
    assert response.status_code == 200
    assert response.json()[0]["solved_count"] == 1

    mock_board.return_value = []
    empty = client.get(
        "/api/users/leaderboard?kind=learning",
        headers={"Authorization": "Bearer mock-testing-token-apc"},
    )
    assert empty.status_code == 200
    assert empty.json() == []


def test_leaderboard_rejects_expired_token(monkeypatch):
    from firebase_admin import auth as firebase_auth

    def expired(token, *args, **kwargs):
        raise firebase_auth.ExpiredIdTokenError("token expirado", None)

    monkeypatch.setattr("app.dependencies.auth.verify_id_token", expired)
    response = client.get(
        "/api/users/leaderboard",
        headers={"Authorization": "Bearer token-expirado"},
    )
    assert response.status_code == 401
    assert "expirou" in response.json()["detail"].lower()


def test_score_row_missing_fields_become_zero():
    from app.services.firebase_service import public_score_row

    row = public_score_row({"uid": "sem", "name": "Sem campo"})
    assert row["total_score"] == 0
    assert row["coding_points"] == 0
    assert row["solved_count"] == 0
    assert row["email"] == ""
    assert row["games"] == {"doodle": 0, "snake": 0, "invaders": 0}
    assert "gemini_api_key" not in row


def test_leaderboard_orders_by_points_and_keeps_incomplete_documents(monkeypatch):
    from app.services.firebase_service import get_leaderboard_data

    async def fake_load(order_field):
        assert order_field == "total_score"
        return [
            {"uid": "baixo", "name": "Baixo", "total_score": 1},
            {"uid": "alto", "name": "Alto", "total_score": 30, "gemini_api_key": "nao-enviar"},
            {"uid": "sem", "name": "Sem campo"},
        ]

    monkeypatch.setattr("app.services.firebase_service._load_ranked_profiles", fake_load)
    rows = asyncio.run(get_leaderboard_data())
    assert [row["name"] for row in rows] == ["Alto", "Baixo", "Sem campo"]
    assert [row["total_score"] for row in rows] == [30, 1, 0]
    assert all("gemini_api_key" not in row for row in rows)


def test_leaderboard_firestore_connection_error_returns_empty(monkeypatch):
    from app.config import settings
    import app.services.firebase_service as firebase_service

    monkeypatch.setattr(settings, "testing_bypass_auth", True)

    class Offline:
        def collection(self, name):
            raise ConnectionError("offline")

    monkeypatch.setattr(firebase_service, "get_db", lambda: Offline())
    monkeypatch.setattr(firebase_service, "_use_local_fallback", False)
    response = client.get(
        "/api/users/leaderboard",
        headers={"Authorization": "Bearer mock-testing-token-apc"},
    )
    assert response.status_code == 200
    assert response.json() == []
    assert firebase_service._use_local_fallback is False


def test_cli_credentials_stay_out_of_cloud_and_ignore_empty_files(monkeypatch, tmp_path):
    from app.services.firebase_service import _load_cli_google_credentials

    empty = tmp_path / "firebase-tools.json"
    empty.write_text(json.dumps({"tokens": {}}), encoding="utf-8")
    monkeypatch.setattr(
        "app.services.firebase_service._firebase_cli_config_path",
        lambda: str(empty),
    )
    assert _load_cli_google_credentials() is None

    monkeypatch.setenv("K_SERVICE", "api")
    filled = tmp_path / "filled.json"
    filled.write_text(
        json.dumps({"tokens": {"access_token": "nao-usar", "refresh_token": "nao-usar"}}),
        encoding="utf-8",
    )
    monkeypatch.setattr(
        "app.services.firebase_service._firebase_cli_config_path",
        lambda: str(filled),
    )
    assert _load_cli_google_credentials() is None
