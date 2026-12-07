from datetime import date
from typing import Literal

from pydantic import BaseModel


class City(BaseModel):
    id: int
    name: str
    reference_year: int


class Category(BaseModel):
    id: int
    name: str


class Publication(BaseModel):
    schema_version: str
    dataset_version: str
    publication_date: date
    source: str


class Product(BaseModel):
    id: int
    name: str
    slug: str
    category: str
    unit: Literal["g", "ml", "piece"]
    reference_quantity: int | None
    price_milli_mad: int | None
    currency: Literal["MAD"] = "MAD"
    reference_period: int
    image_url: str | None = None


class ProductLookup(BaseModel):
    city: City
    products: list[Product]
    publication: Publication
