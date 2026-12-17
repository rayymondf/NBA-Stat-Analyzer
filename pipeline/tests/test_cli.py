import pytest

from nba_pipeline import cli


def test_status_runs_on_empty_db(tmp_path, monkeypatch: pytest.MonkeyPatch, capsys) -> None:
    monkeypatch.setenv("NBA_DB_PATH", str(tmp_path / "t.db"))
    assert cli.main(["status"]) == 0
    assert "shots" in capsys.readouterr().out


def test_score_without_model_is_a_no_op(tmp_path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("NBA_DB_PATH", str(tmp_path / "t.db"))
    assert cli.main(["score"]) == 0
