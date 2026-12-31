FROM python:3.12-slim AS builder

COPY --from=ghcr.io/astral-sh/uv:0.14.0 /uv /uvx /bin/
ENV UV_LINK_MODE=copy
# diffq has no Linux wheel and must be compiled.
RUN apt-get update && apt-get install -y --no-install-recommends build-essential \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /build
COPY pyproject.toml uv.lock ./
# CPU-only PyTorch + torchvision together: avoids pulling mismatched CUDA torchvision wheels.
RUN uv sync --locked --no-dev --extra cpu --no-install-project \
    && uv pip install torch torchvision --python .venv/bin/python --index-url https://download.pytorch.org/whl/cpu \
    && uv pip install "audio-separator[cpu]>=0.49.1" --python .venv/bin/python \
    && mv /build/.venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"

FROM python:3.12-slim

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PATH="/opt/venv/bin:$PATH" \
    SPLIT_HOST=0.0.0.0 \
    SPLIT_PORT=7860 \
    SPLIT_MODEL_CACHE_DIR=/data/models \
    SPLIT_JOBS_DIR=/data/jobs \
    TORCH_HOME=/data/models/torch

RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg libsndfile1 \
    && rm -rf /var/lib/apt/lists/*

COPY --from=builder /opt/venv /opt/venv

WORKDIR /app
COPY main.py ./
COPY src ./src

RUN mkdir -p /data/models /data/jobs
VOLUME ["/data/models", "/data/jobs"]
EXPOSE 7860

HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:7860/health', timeout=8)" || exit 1

CMD ["python", "main.py"]
