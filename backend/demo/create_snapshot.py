"""Build the local synthetic database from the shared draft schema."""

import sqlite3
from contextlib import closing
from pathlib import Path
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[2]
DEMO_PATH = ROOT / "data/demo/gofti.sqlite"


def build_demo(destination: Path):
    """Build into a temporary file beside the destination. Apply the schema and demo
    rows there, then replace the previous snapshot only after the build succeeds."""
    destination.parent.mkdir(parents=True, exist_ok=True)
    # Replace the previous demo only after the new file is complete and closed.
    with TemporaryDirectory(dir=destination.parent) as temp:
        candidate = Path(temp) / "gofti.sqlite"
        with closing(sqlite3.connect(candidate)) as db:
            db.executescript((ROOT / "contracts/snapshot.draft.sql").read_text())
            db.executescript(Path(__file__).with_name("seed.sql").read_text())
        candidate.replace(destination)


if __name__ == "__main__":
    build_demo(DEMO_PATH)
    print(DEMO_PATH)
