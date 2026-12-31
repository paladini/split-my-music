# Split My Music

Self-hosted web application that separates **vocals, music, drums, bass, guitar, and piano** from your audio files using open-source AI models via [`python-audio-separator`](https://github.com/nomadkaraoke/python-audio-separator). Everything runs locally on your own server — no external audio uploads.

Source code, documentation, and issue tracker: <https://github.com/paladini/split-my-music>

## Quick Start (CPU)

```bash
docker network create split-my-music
docker run -d \
  --name split-my-music-api \
  --network split-my-music \
  --network-alias api \
  -v split-models:/data/models \
  -v split-jobs:/data/jobs \
  --restart unless-stopped \
  paladini/split-my-music-api:latest
docker run -d \
  --name split-my-music \
  --network split-my-music \
  -p 7860:3000 \
  --restart unless-stopped \
  paladini/split-my-music:latest
```

Open `http://localhost:7860`. The Next.js frontend server-renders pages and proxies API requests to the private FastAPI service. Models download once on first use (~50–80 MB for default models) and persist in `/data/models`.

## NVIDIA GPU

Requires an NVIDIA GPU, an NVIDIA host driver with CUDA 13 support (580 or newer), and the NVIDIA Container Toolkit:

```bash
docker run -d \
  --name split-my-music-api \
  --network split-my-music \
  --network-alias api \
  --gpus all \
  -v split-models:/data/models \
  -v split-jobs:/data/jobs \
  --restart unless-stopped \
  paladini/split-my-music-api:gpu
```

Run the frontend image above on the same `split-my-music` network.

> **Note:** The CPU Docker Compose stack is now two images: a Next.js frontend and a FastAPI backend. CI builds and smoke-tests the stack; GPU backend images are built via CI/CD and have not been executed on physical NVIDIA hardware. Apple Silicon, AMD, and Intel GPUs are not accelerated inside these Linux containers.

## Available Tags

| Image | Tags | Role |
| --- | --- | --- |
| `paladini/split-my-music` | `latest`, release version tags | Next.js SSR frontend |
| `paladini/split-my-music-api` | `latest`, `cpu`, release version tags | FastAPI CPU backend |
| `paladini/split-my-music-api` | `gpu`, `*-gpu` release tags | FastAPI NVIDIA backend |

## Configuration

- `SPLIT_MAX_UPLOAD_MB` (`200`)
- `SPLIT_MAX_DURATION_MINUTES` (`20`)
- `SPLIT_MAX_CONCURRENT_JOBS` (`1`)
- `SPLIT_MAX_QUEUE_SIZE` (`5`)
- `SPLIT_MIN_FREE_DISK_MB` (`500`)
- `SPLIT_RETENTION_HOURS` (`24`)
- `SPLIT_MAX_STORED_JOBS` (`20`)
- `SPLIT_LOG_LEVEL` (`INFO`)

Health check endpoint: `GET /health`

## Security

Split My Music ships without login/authentication and is intended for local machines, home LANs, and homelabs. Do not expose it directly to the public internet without placing it behind an authenticated HTTPS reverse proxy.

## License

MIT License for Split My Music application code. Model weights are downloaded at runtime and retain their upstream licenses; see `THIRD_PARTY.md` in the repository.
