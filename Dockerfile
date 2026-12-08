FROM node:24-bookworm-slim AS web
WORKDIR /build/frontend
# npm installs the pinned RTL checker from a Git commit.
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates git \
    && rm -rf /var/lib/apt/lists/*
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
ARG GOFTI_PUBLIC_URL
RUN npm run build

FROM python:3.14-slim-bookworm AS app
COPY --from=ghcr.io/astral-sh/uv:0.13.12 /uv /usr/local/bin/uv
WORKDIR /app
COPY backend/pyproject.toml backend/uv.lock ./
RUN uv sync --locked --no-dev
COPY backend/app ./app
COPY --from=web /build/frontend/dist ./web
ENV GOFTI_WEB_DIST=/app/web
USER 65532:65532
EXPOSE 8000
CMD ["/app/.venv/bin/uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
