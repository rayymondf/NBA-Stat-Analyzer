from nba_pipeline.cli import main


def test_cli_unimplemented_command_runs() -> None:
    assert main(["train"]) == 0
