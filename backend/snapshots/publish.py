"""Publish immutable catalogue generations while FastAPI continues to read."""

import json
import os
import sqlite3
from contextlib import closing
from pathlib import Path
from tempfile import TemporaryDirectory
from typing import BinaryIO
from urllib.parse import urlencode
from urllib.request import urlopen

from .ingest import MAX_BYTES, SnapshotError, convert, read_export, version_key


def sync_path(path: Path) -> None:
    """Flush a closed file before changing the active link."""
    with path.open("rb") as file:
        os.fsync(file.fileno())


def sync_directory(path: Path) -> None:
    """Make link changes and published filenames durable on the Linux host."""
    descriptor = os.open(path, os.O_RDONLY | os.O_DIRECTORY)
    try:
        os.fsync(descriptor)
    finally:
        os.close(descriptor)


def stage_export(stream: BinaryIO, destination: Path) -> None:
    """Copy into an isolated directory so validation sees precisely the bytes deployed."""
    with destination.open("xb") as file:
        left = MAX_BYTES
        while chunk := stream.read(1024 * 1024):
            left -= len(chunk)
            if left < 0:
                raise SnapshotError("Snapshot exceeds the supported file size")
            file.write(chunk)


def identity_key(value: str) -> str:
    """Allow cosmetic case and whitespace corrections to existing source labels."""
    return " ".join(value.casefold().split())


def check_continuity(previous: Path, candidate: Path) -> None:
    """Reject recycled IDs and silent removals from a full published history."""
    with read_export(previous) as old, read_export(candidate) as new:
        for table, columns in [
            ("cities", "id, name"), ("categories", "id, name"),
            ("products", "id, category_id, produit_fr, unite_fr"),
        ]:
            query = f"SELECT {columns} FROM {table}"
            # Read the same identifier representation on each side of the comparison.
            prior = {row[0]: tuple(map(identity_key, map(str, row[1:]))) for row in old.execute(query)}
            fresh = {row[0]: tuple(map(identity_key, map(str, row[1:]))) for row in new.execute(query)}
            if any(fresh.get(key) != value for key, value in prior.items()):
                raise SnapshotError(f"An existing {table} identity was removed or changed")
        query = "SELECT city_id, product_id, annee, price_mad FROM prices"
        prices = {tuple(row[:3]): row[3] for row in new.execute(query)}
        for row in old.execute(query):
            key = tuple(row[:3])
            if key not in prices or (row[3] is not None and prices[key] is None):
                raise SnapshotError("An existing observation or known price was withdrawn")


def catalogue_for(directory: Path, version: str) -> Path:
    """Use a fixed, relative path so the current link also works inside Docker."""
    version_key(version)
    return directory / "releases" / version / "catalogue.sqlite"


def active_version(directory: Path) -> str | None:
    """Read only links created by this publisher in the snapshot directory."""
    current = directory / "current.sqlite"
    if not current.is_symlink():
        if current.exists():
            raise SnapshotError("current.sqlite must be a publisher-managed symlink")
        return None
    target = current.readlink()
    version = target.parent.name
    if target != catalogue_for(Path(), version) or not current.is_file():
        raise SnapshotError("Active snapshot link does not point to a managed catalogue")
    return version


def switch_link(directory: Path, version: str | None) -> None:
    """Atomically advance or restore the link without opening a live database for writes."""
    current = directory / "current.sqlite"
    if version is None:
        current.unlink(missing_ok=True)
    else:
        target = catalogue_for(Path(), version)
        if not (directory / target).is_file():
            raise SnapshotError("Catalogue to activate is missing")
        with TemporaryDirectory(dir=directory, prefix=".switch-") as temporary:
            link = Path(temporary) / "current.sqlite"
            link.symlink_to(target)
            os.replace(link, current)
    sync_directory(directory)


def probe(url: str, catalogue: Path, version: str) -> None:
    """Check health and one known price through the running API after switching."""
    uri = catalogue.resolve().as_uri() + "?mode=ro&immutable=1"
    with closing(sqlite3.connect(uri, uri=True)) as db:
        city, product, price, quantity, period = db.execute(
            "SELECT p.city_id, p.product_id, p.price_milli_mad, p.reference_quantity, c.reference_year "
            "FROM prices p JOIN cities c ON c.id=p.city_id WHERE p.price_milli_mad IS NOT NULL "
            "ORDER BY p.city_id, p.product_id LIMIT 1"
        ).fetchone()
    try:
        with urlopen(url.rstrip("/") + "/health", timeout=5) as response:
            if json.load(response).get("status") != "ok":
                raise SnapshotError("API health probe failed")
        query = urlencode({"city_id": city, "product_id": product})
        with urlopen(url.rstrip("/") + "/api/v1/products/lookup?" + query, timeout=5) as response:
            lookup = json.load(response)
        row, = lookup["products"]
        if lookup["publication"]["dataset_version"] != version or (
            row["id"], row["price_milli_mad"], row["reference_quantity"], row["reference_period"]
        ) != (product, price, quantity, period):
            raise SnapshotError("API is not serving the expected snapshot and price")
    except (OSError, ValueError, KeyError, TypeError, AttributeError) as error:
        raise SnapshotError(f"Live API probe failed: {error}") from error


def record_pending(directory: Path, previous: str | None, version: str) -> None:
    """Record enough information to roll back after an interrupted activation."""
    with TemporaryDirectory(dir=directory, prefix=".pending-") as temporary:
        path = Path(temporary) / "pending.json"
        path.write_text(json.dumps({"previous": previous, "candidate": version}), encoding="utf-8")
        sync_path(path)
        os.replace(path, directory / "pending.json")
    sync_directory(directory)


def recover(directory: Path, probe_url: str | None) -> None:
    """Restore the last verified link and block an automatic retry of the failed version."""
    pending = directory / "pending.json"
    if not pending.exists():
        return
    record = json.loads(pending.read_text(encoding="utf-8"))
    previous, version = record["previous"], record["candidate"]
    if active_version(directory) not in (previous, version):
        raise SnapshotError("Pending activation disagrees with the active catalogue")
    switch_link(directory, previous)
    rejected = catalogue_for(directory, version).with_name("rejected")
    rejected.write_text("Activation failed or was interrupted. Publish a new version.\n", encoding="utf-8")
    sync_path(rejected)
    sync_directory(rejected.parent)
    if probe_url and previous:
        probe(probe_url, catalogue_for(directory, previous), previous)
    pending.unlink()
    sync_directory(directory)


def publish(stream: BinaryIO, directory: Path, version: str, sha256: str, probe_url: str | None) -> str:
    """Validate, stage and activate one full delivery under a host-side writer lock."""
    from fcntl import LOCK_EX, flock

    candidate = catalogue_for(directory, version)
    candidate.parent.parent.mkdir(parents=True, exist_ok=True)
    with (directory / ".publish.lock").open("a") as lock:
        flock(lock, LOCK_EX)
        recover(directory, probe_url)
        previous = active_version(directory)
        if previous and version_key(previous) > version_key(version):
            raise SnapshotError("Refusing to activate an older snapshot")
        if candidate.with_name("rejected").exists():
            raise SnapshotError("This release failed activation. Publish a new version")
        # Stage and verify even a replay. A matching tag with different bytes must fail.
        with TemporaryDirectory(dir=candidate.parent.parent, prefix=".stage-") as temporary:
            stage = Path(temporary)
            raw = stage / "source.sqlite"
            stage_export(stream, raw)
            convert(raw, stage / "catalogue.sqlite", version, sha256)
            if candidate.exists():
                if candidate.with_name("sha256").read_text().strip() != sha256:
                    raise SnapshotError("This dataset version already exists with a different checksum")
                if previous == version:
                    if probe_url:
                        probe(probe_url, candidate, version)
                    return f"{version} is already active"
            if previous:
                if not probe_url:
                    raise SnapshotError("An update needs the running API URL for the post-switch probe")
                probe(probe_url, catalogue_for(directory, previous), previous)
                check_continuity(catalogue_for(directory, previous).with_name("source.sqlite"), raw)
            if not candidate.exists():
                (stage / "sha256").write_text(sha256 + "\n", encoding="utf-8")
                for file in stage.iterdir():
                    file.chmod(0o644)
                    sync_path(file)
                stage.chmod(0o755)
                sync_directory(stage)
                os.rename(stage, candidate.parent)
                sync_directory(candidate.parent.parent)
        record_pending(directory, previous, version)
        try:
            switch_link(directory, version)
            if probe_url:
                probe(probe_url, candidate, version)
        except BaseException:
            recover(directory, probe_url)
            raise
        (directory / "pending.json").unlink()
        sync_directory(directory)
        return f"Activated {version}"
