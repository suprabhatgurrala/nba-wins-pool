from fastapi.testclient import TestClient

from nba_wins_pool.main_backend import app


def test_team_colors_may_be_kept_by_browsers():
    res = TestClient(app).get("/api/team-colors")

    assert res.status_code == 200
    assert res.headers["cache-control"] == "public, max-age=604800"
