import logging
import os
import sqlite3
from pathlib import Path
from typing import Annotated

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import Field
from starlette.datastructures import Headers, MutableHeaders
from starlette.types import Message, Receive, Scope, Send

from .database import SnapshotUnavailable, list_categories, list_cities, lookup_products, read_publication, search_products
from .schemas import Category, City, Product, ProductLookup, Publication


def accepts_gzip(accept_encoding: str) -> bool:
    """Return whether Accept-Encoding gives gzip a positive quality. Parsing the
    quality value matters because a client can explicitly refuse gzip with q=0."""
    for part in accept_encoding.lower().split(","):
        coding, _, params = part.partition(";")
        if coding.strip() not in {"gzip", "x-gzip"}:
            continue
        quality = 1.0
        for param in params.split(";"):
            name, separator, value = param.partition("=")
            if separator and name.strip() == "q":
                try:
                    quality = float(value.strip())
                except ValueError:
                    return False
                break
        return 0 < quality <= 1
    return False


class NegotiatedGZipMiddleware(GZipMiddleware):
    """Use Starlette's gzip responder only when the client accepts gzip. Starlette
    checks for the substring "gzip", so this wrapper also honors gzip;q=0."""

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        """Pass the negotiated encoding to Starlette and keep static validators safe."""
        if scope["type"] != "http":
            await super().__call__(scope, receive, send)
            return

        offered = ",".join(Headers(scope=scope).getlist("accept-encoding"))
        use_gzip = accepts_gzip(offered)
        # Starlette tests for a lowercase substring. Pass just the selected token
        # so an uppercase offer works and a refused encoding stays off.
        headers = [(name, value) for name, value in scope["headers"] if name.lower() != b"accept-encoding"]
        headers.append((b"accept-encoding", b"gzip" if use_gzip else b"identity"))

        async def validate_cache_headers(message: Message) -> None:
            """Use weak validation across encodings and retain Vary on a 304."""
            if message["type"] == "http.response.start":
                response_headers = MutableHeaders(scope=message)
                revalidating = message["status"] == 304
                if revalidating:
                    response_headers.add_vary_header("Accept-Encoding")
                if response_headers.get("content-encoding") == "gzip" or (revalidating and use_gzip):
                    etag = response_headers.get("etag")
                    if etag and not etag.startswith("W/"):
                        response_headers["etag"] = "W/" + etag
            await send(message)

        await super().__call__({**scope, "headers": headers}, receive, validate_cache_headers)


app = FastAPI(title="Gofti", version="0.1.0")
# Compress text and JSON responses of at least 500 bytes. Starlette adds Vary:
# Accept-Encoding, skips already-compressed images/fonts and leaves range (206)
# responses untouched, which keeps static caching and API semantics unchanged.
app.add_middleware(NegotiatedGZipMiddleware, minimum_size=500)
logger = logging.getLogger(__name__)


@app.exception_handler(SnapshotUnavailable)
async def unavailable(request: Request, error: SnapshotUnavailable):
    """Log the reason on the server and send a short 503 message to the shopper when
    the snapshot is unavailable."""
    logger.warning("Snapshot unavailable on %s", request.url.path, exc_info=error)
    return JSONResponse(
        status_code=503, content={"detail": "Les données sont indisponibles."}
    )


@app.get("/health")
def health():
    """Check that the cities and publication metadata are readable. This is a readiness
    check for the demo, with broader snapshot validation planned."""
    read_publication()
    list_cities()
    return {"status": "ok"}


@app.get("/api/v1/cities", response_model=list[City])
def cities():
    """Return the cities available in this snapshot so the frontend can build its city
    picker from data."""
    return [dict(row) for row in list_cities()]


@app.get("/api/v1/metadata", response_model=Publication)
def metadata():
    """Expose the publication information. See api.ts for how the browser uses the
    source label."""
    return read_publication()


@app.get("/api/v1/categories", response_model=list[Category])
def categories():
    """Populate the filter from the same data as the product catalog."""
    return [dict(row) for row in list_categories()]


@app.get("/api/v1/products", response_model=list[Product])
def products(
    city_id: int = Query(gt=0, le=9_007_199_254_740_991),
    q: str = Query(default="", max_length=200),
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0, le=2_147_483_647),
    category_id: int | None = Query(default=None, gt=0, le=9_007_199_254_740_991),
):
    """Validate search and page inputs, then delegate the query to database.py. Attach
    photos by slug here because those files belong to the app."""
    rows = search_products(city_id, q, limit, offset, category_id)
    if rows is None:
        raise HTTPException(status_code=404, detail="Ville inconnue.")
    return [product_response(row) for row in rows]


ProductId = Annotated[int, Field(gt=0, le=9_007_199_254_740_991)]


@app.get("/api/v1/products/lookup", response_model=ProductLookup)
def products_by_id(
    product_id: Annotated[list[ProductId], Query(min_length=1, max_length=100)],
    city_id: int = Query(gt=0, le=9_007_199_254_740_991),
):
    """Look up current prices by ID. A missing product is omitted and a missing
    price stays null. The app keeps quantities on the device."""
    result = lookup_products(city_id, product_id)
    if result is None:
        raise HTTPException(status_code=404, detail="Ville inconnue.")
    city, rows, publication = result
    return ProductLookup(
        city=City(**dict(city)), products=[product_response(row) for row in rows],
        publication=publication,
    )


web_dist = os.environ.get("GOFTI_WEB_DIST")
PHOTO_DIR = (Path(web_dist) if web_dist else Path(__file__).resolve().parents[2] / "frontend/public") / "images"
PRODUCT_PHOTOS = {path.stem: f"/images/{path.name}" for path in PHOTO_DIR.glob("*.webp")}


def product_response(row: sqlite3.Row) -> Product:
    """Use owned assets named after product slugs so the snapshot needs no image URLs."""
    return Product(**dict(row), image_url=PRODUCT_PHOTOS.get(row["slug"]))


if web_dist:
    # Register static files last so the API routes keep control of their URLs.
    app.mount("/", StaticFiles(directory=web_dist, html=True), name="web")
