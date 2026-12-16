from datetime import date
from typing import Literal

from pydantic import BaseModel


class City(BaseModel):
    id: int
    name: str
    name_ar: str | None = None
    reference_year: int


class Category(BaseModel):
    id: int
    name: str
    name_ar: str | None = None


class Publication(BaseModel):
    schema_version: str
    dataset_version: str
    publication_date: date
    source: str
    source_ar: str | None = None


class Coverage(BaseModel):
    """One release supplies all three pieces of catalogue startup data."""

    cities: list[City]
    categories: list[Category]
    publication: Publication


class Product(BaseModel):
    id: int
    name: str
    name_ar: str | None = None
    slug: str
    category: str
    category_ar: str | None = None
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
