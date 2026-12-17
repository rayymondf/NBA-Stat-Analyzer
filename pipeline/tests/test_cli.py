from nba_pipeline.cli import main


def test_cli_runs() -> None:
    assert main(["refresh"]) == 0
