import logging

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.responses import JSONResponse

from .database import SnapshotUnavailable, list_cities, read_publication, search_products
from .schemas import City, Product, Publication

app = FastAPI(title="Gofti", version="0.1.0")
logger = logging.getLogger(__name__)


@app.exception_handler(SnapshotUnavailable)
async def unavailable(request: Request, error: SnapshotUnavailable):
    logger.warning("Snapshot unavailable on %s", request.url.path, exc_info=error)
    return JSONResponse(
        status_code=503, content={"detail": "Les données sont indisponibles."}
    )


@app.get("/health")
def health():
    read_publication()
    list_cities()
    return {"status": "ok"}


@app.get("/api/v1/cities", response_model=list[City])
def cities():
    return [dict(row) for row in list_cities()]


@app.get("/api/v1/metadata", response_model=Publication)
def metadata():
    return read_publication()


@app.get("/api/v1/products", response_model=list[Product])
def products(
    city_id: int = Query(gt=0, le=9_007_199_254_740_991),
    q: str = Query(default="", max_length=200),
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0, le=2_147_483_647),
):
    rows = search_products(city_id, q, limit, offset)
    if rows is None:
        raise HTTPException(status_code=404, detail="Ville inconnue.")
    return [
        Product(**dict(row), image_url=PRODUCT_PHOTOS.get(row["slug"]))
        for row in rows
    ]


PRODUCT_PHOTOS = {
    "carottes-demo": "/images/carottes-demo.webp",
    "tomates-demo": "/images/tomates-demo.webp",
}
