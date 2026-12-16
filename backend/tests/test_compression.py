import gzip
import json

import pytest
from fastapi.testclient import TestClient
from starlette.routing import Mount
from starlette.staticfiles import StaticFiles

from app.main import app
from demo.create_snapshot import build_demo


@pytest.fixture
def snapshot(tmp_path, monkeypatch):
    """Give compression tests a temporary synthetic snapshot so API JSON is sizable
    without touching any real data."""
    path = tmp_path / "compression-demo.sqlite"
    build_demo(path)
    monkeypatch.setenv("GOFTI_SNAPSHOT", str(path))
    return path


@pytest.fixture
def static_site(tmp_path):
    """Mount a small built-style site on the real app so static requests pass through
    the production middleware in the same order as a packaged web build."""
    web = tmp_path / "web"
    (web / "assets").mkdir(parents=True)
    (web / "images").mkdir()
    (web / "fonts").mkdir()
    (web / "index.html").write_text(
        "<!doctype html><title>Gofti synthetic build</title>" + "<p>Built HTML</p>" * 80
    )
    (web / "assets" / "app.js").write_text(
        "const syntheticBanner = 'Gofti built-style JavaScript';" * 40
    )
    (web / "assets" / "app.css").write_text(
        "body { color: #17221B; background: #F8FAF8; }" * 40
    )
    (web / "images" / "photo.webp").write_bytes(b"RIFF" + b"\0" * 900)
    (web / "fonts" / "font.woff2").write_bytes(b"wOF2" + b"\0" * 900)
    route = Mount("/", app=StaticFiles(directory=web, html=True))
    app.router.routes.append(route)
    try:
        yield web
    finally:
        app.router.routes.remove(route)


def raw_get(client, url, headers):
    """Read the exact response bytes before the test client decodes gzip, so tests can
    check what a browser actually receives over HTTP."""
    with client.stream("GET", url, headers=headers) as response:
        raw = b"".join(response.iter_raw())
        return response.status_code, response.headers, raw


def test_sizable_api_json_is_gzipped_for_accepting_clients(snapshot):
    """A catalog page should shrink over the wire while decoding to the same JSON."""
    client = TestClient(app)
    identity_status, _, identity_raw = raw_get(
        client, "/api/v1/products?city_id=1", {"Accept-Encoding": "identity"}
    )
    gzip_status, headers, raw = raw_get(
        client, "/api/v1/products?city_id=1", {"Accept-Encoding": "gzip"}
    )
    assert identity_status == gzip_status == 200
    assert headers["content-type"] == "application/json"
    assert headers["content-encoding"] == "gzip"
    assert "Accept-Encoding" in headers["vary"]
    assert raw[:2] == b"\x1f\x8b"
    assert len(raw) < len(identity_raw)
    assert json.loads(gzip.decompress(raw)) == json.loads(identity_raw)


def test_api_identity_response_for_clients_declining_gzip(snapshot):
    """Clients that do not accept gzip still get plain JSON and a Vary header so
    shared caches keep encodings apart."""
    client = TestClient(app)
    status, headers, raw = raw_get(
        client, "/api/v1/products?city_id=1", {"Accept-Encoding": "identity"}
    )
    assert status == 200
    assert "content-encoding" not in headers
    assert "Accept-Encoding" in headers["vary"]
    assert len(json.loads(raw)) == 20


def test_explicit_gzip_refusal_stays_identity(snapshot):
    """Accept-Encoding: gzip;q=0 declines gzip even though the word gzip appears."""
    client = TestClient(app)
    status, headers, raw = raw_get(
        client, "/api/v1/products?city_id=1", {"Accept-Encoding": "gzip;q=0"}
    )
    assert status == 200
    assert "content-encoding" not in headers
    assert json.loads(raw)


@pytest.mark.parametrize(
    ("path", "content_type", "marker"),
    [
        ("/", "text/html", b"Built HTML"),
        ("/assets/app.js", "javascript", b"syntheticBanner"),
        ("/assets/app.css", "text/css", b"#17221B"),
    ],
)
def test_built_style_text_assets_are_gzipped(static_site, path, content_type, marker):
    """HTML, JS and CSS from a packaged web build should be compressed on request."""
    client = TestClient(app)
    status, headers, raw = raw_get(client, path, {"Accept-Encoding": "br, GZip"})
    assert status == 200
    assert content_type in headers["content-type"]
    assert headers["content-encoding"] == "gzip"
    assert "Accept-Encoding" in headers["vary"]
    assert raw[:2] == b"\x1f\x8b"
    assert marker in gzip.decompress(raw)


def test_static_text_stays_identity_when_gzip_is_declined(static_site):
    """A client sending Accept-Encoding: identity receives the original asset bytes."""
    client = TestClient(app)
    status, headers, raw = raw_get(
        client, "/assets/app.js", {"Accept-Encoding": "identity"}
    )
    assert status == 200
    assert "content-encoding" not in headers
    assert "Accept-Encoding" in headers["vary"]
    assert raw.startswith(b"const syntheticBanner")


@pytest.mark.parametrize(
    ("path", "magic"),
    [
        ("/images/photo.webp", b"RIFF"),
        ("/fonts/font.woff2", b"wOF2"),
    ],
)
def test_already_compressed_assets_are_not_gzipped(static_site, path, magic):
    """Images and web fonts are already compressed, so the middleware leaves them
    untouched even when the browser advertises gzip support."""
    client = TestClient(app)
    status, headers, raw = raw_get(client, path, {"Accept-Encoding": "gzip"})
    assert status == 200
    assert "content-encoding" not in headers
    assert raw.startswith(magic)


def test_range_requests_are_not_gzipped(static_site):
    """Byte-range responses must keep their exact offsets and status 206."""
    client = TestClient(app)
    status, headers, raw = raw_get(
        client,
        "/assets/app.js",
        {"Accept-Encoding": "gzip", "Range": "bytes=0-99"},
    )
    assert status == 206
    assert "content-encoding" not in headers
    assert headers["content-range"].startswith("bytes 0-99/")
    assert len(raw) == 100
    assert raw.startswith(b"const syntheticBanner")


def test_static_cache_validators_survive_gzip(static_site):
    """The compressed response keeps a weak validator and Last-Modified so
    conditional caching can reuse it without treating its bytes as identical."""
    client = TestClient(app)
    _, identity_headers, _ = raw_get(
        client, "/assets/app.js", {"Accept-Encoding": "identity"}
    )
    _, gzip_headers, _ = raw_get(
        client, "/assets/app.js", {"Accept-Encoding": "gzip"}
    )
    assert gzip_headers["etag"] == "W/" + identity_headers["etag"]
    assert gzip_headers["last-modified"] == identity_headers["last-modified"]
    status, headers, raw = raw_get(
        client,
        "/assets/app.js",
        {"Accept-Encoding": "gzip", "If-None-Match": gzip_headers["etag"]},
    )
    assert status == 304
    assert headers["etag"] == gzip_headers["etag"]
    assert "accept-encoding" in headers["vary"].lower()
    assert raw == b""


def test_api_errors_keep_status_and_json_when_gzip_is_accepted(snapshot):
    """Compression negotiation must not change API error status or payload."""
    client = TestClient(app)
    status, headers, raw = raw_get(
        client, "/api/v1/products?city_id=999", {"Accept-Encoding": "gzip"}
    )
    assert status == 404
    body = gzip.decompress(raw) if headers.get("content-encoding") == "gzip" else raw
    assert json.loads(body) == {"detail": "Ville inconnue."}
