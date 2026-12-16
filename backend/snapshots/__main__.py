"""Command-line receiver used by GitHub Actions and the app host."""

import argparse
import re
import sqlite3
import sys
from contextlib import nullcontext
from pathlib import Path
from tempfile import TemporaryDirectory

from .ingest import SnapshotError, convert, version_key
from .publish import publish, stage_export


def delivery_hash(args) -> str:
    """Parse the publisher's single checksum line or an explicitly supplied digest."""
    if args.checksum_file:
        expected = f"hcp-{args.version}.sqlite"
        line = args.checksum_file.read_text(encoding="ascii").rstrip("\n")
        match = re.fullmatch(r"([0-9a-f]{64})  " + re.escape(expected), line)
        if not match:
            raise SnapshotError("Invalid checksum file or snapshot filename")
        return match[1]
    if not re.fullmatch(r"[0-9a-f]{64}", args.sha256):
        raise SnapshotError("Expected a lowercase SHA-256 checksum")
    return args.sha256


def main() -> int:
    """Provide one shared validation path for a manual handoff and an automated release."""
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("version", help="validate a version before using it in a release path").add_argument("version")
    for command in ("check", "apply"):
        operation = commands.add_parser(command)
        operation.add_argument("snapshot", help="SQLite path or - for standard input")
        operation.add_argument("--version", required=True)
        digest = operation.add_mutually_exclusive_group(required=True)
        digest.add_argument("--sha256")
        digest.add_argument("--checksum-file", type=Path)
        if command == "apply":
            operation.add_argument("--directory", type=Path, required=True)
            operation.add_argument("--probe-url", help="origin of the running Gofti API")
    args = parser.parse_args()
    try:
        version_key(args.version)
        if args.command == "version":
            print(args.version)
            return 0
        sha256 = delivery_hash(args)
        if args.snapshot != "-" and any(
            Path(args.snapshot + suffix).exists() for suffix in ("-wal", "-shm", "-journal")
        ):
            raise SnapshotError("Close the publisher snapshot and remove SQLite sidecar files before export")
        input_file = nullcontext(sys.stdin.buffer) if args.snapshot == "-" else Path(args.snapshot).open("rb")
        with input_file as stream:
            if args.command == "apply":
                print(publish(stream, args.directory, args.version, sha256, args.probe_url))
            else:
                with TemporaryDirectory(prefix="gofti-check-") as temporary:
                    path = Path(temporary)
                    stage_export(stream, path / "source.sqlite")
                    convert(path / "source.sqlite", path / "catalogue.sqlite", args.version, sha256)
                print(f"Validated HCP {args.version} ({sha256})")
        return 0
    except (OSError, sqlite3.Error, ValueError) as error:
        print(f"Snapshot rejected: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
