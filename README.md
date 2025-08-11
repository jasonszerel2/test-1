# ClipTutor Backend (Render/Railway ready)

This is a minimal Node.js backend that provides:
- `POST /api/generate-video` → starts a job that creates a **placeholder MP4** using ffmpeg.
- `GET  /api/generate-video/status?jobId=...` → polls progress and returns `videoUrl` when done.
- `GET  /videos/<id>.mp4` → serves the generated video file.

This lets your frontend work end-to-end **without** API keys. Later you can swap the placeholder with real LLM, stock footage, and TTS.

## Deploy on Render (easiest)

1. Create a new **Web Service** on Render and connect this folder (or upload as a zip/repo).
2. Set **Build Command**: `npm install`
3. Set **Start Command**: `npm start`
4. Add a file named **apt.txt** with content `ffmpeg` (already included). Render will install ffmpeg automatically.
5. Optional env var: `PUBLIC_BASE_URL` set to your Render service URL (e.g. `https://your-service.onrender.com`).

## Deploy on Railway (Docker)

Railway doesn’t install apt packages by default. Use the provided **Dockerfile**.
- Create a new Railway service from this folder.
- Railway will detect the Dockerfile and build with ffmpeg included.

## Test locally (Mac)

```bash
npm install
brew install ffmpeg        # if you don’t have it
npm start
# server runs on http://localhost:3000
curl -X POST http://localhost:3000/api/generate-video -H 'Content-Type: application/json' -d '{"task":"Unclog a sink","lengthSec":20}'
```

## Frontend configuration

Set your frontend `.env`:

```
REACT_APP_BACKEND_URL=https://<your-backend-domain>
```

Then rebuild and redeploy the frontend on Netlify.