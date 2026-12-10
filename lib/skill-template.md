---
name: ai-image-generator-tool
description: Use when the user needs to generate images, run image-to-image edits, generate videos, use Jimeng image tools (outfit swap, effects, face swap, beauty, restoration, smart drawing), or query generation tasks and available models. Calls the deployed AI Visual Generator site over HTTP and covers text-to-image, image-to-image, video generation, task polling and model lookup.
---

# AI Visual Generator · Tool Skill

This file is the tool-calling entry point, not upstream vendor documentation. Every capability is called through the **site API**. The site base URL below is generated from the deployment that served this file: `{{BASE_URL}}` (referred to as `$BASE`).

> Complete the checks in Section 0 first. **The access key is sent with every request; no cookies are used.**

## 0. Startup checks (run once per new conversation)

### 0.1 Access key (site access control)

The web UI is protected by an access key. Tool calls must send it on **every request**, using either form:

```bash
# Recommended: request header (never appears in URLs or logs)
-H "X-Access-Key: $ACCESS_KEY"

# Alternative: query parameter (logged by access logs; not recommended)
"$BASE/api/...?accessKey=$ACCESS_KEY"
```

Resolution order (**never write the key into any file that may be committed or shared**):

1. `ACCESS_KEY` in the project-root `.env` (if present)
2. Environment variable `ACCESS_KEY`
3. Otherwise, **ask the user in the conversation** and use it only for this session

Connectivity check:

```bash
curl -s -o /dev/null -w '%{http_code}\n' -H "X-Access-Key: $ACCESS_KEY" "$BASE/"
# 200 = OK; 401 = wrong/missing key; 302 = key missing
```

### 0.2 Provider API keys (configured on the site, not per call)

**Do not send `apiKey` on every request.** Keys are configured once on the deployment, in either of these ways:

1. **Web UI**: the site's Settings page — keys are encrypted and stored on the server, scoped to the access key used to sign in. Agents presenting the same `X-Access-Key` share those keys.
2. **Server-side**: the server's `.env` or environment variables (fallback shared by all users).

The server resolves the key as: request body `apiKey` (if present) → the key stored for the current access key → `.env` / environment variable. So when the site has a key configured, **omit `apiKey` entirely** and the call just works.

Provider variables:

| provider | Environment variables | Notes |
|---|---|---|
| `dashscope` | `DASHSCOPE_API_KEY` | Alibaba Cloud Model Studio (Bailian) |
| `ai778` | `AI778_API_KEY` | per-call image / video |
| `teleai` | `TELEAI_API_KEY` + `TELEAI_APP_ID` | App ID is optional when not configured |
| `openai` | `OPENAI_API_KEY` | GPT Image |
| `agnes` | `AGNES_API_KEY` | Agnes AI |
| `volcengine` | `VOLCENGINE_ACCESS_KEY` + `VOLCENGINE_SECRET_KEY` | no `apiKey` needed when set |

Only when the server has no key for that provider (the API responds with “请提供 API Key” / “please provide an API Key”), **ask the user in the conversation**, pass it as `apiKey` for that request only, and never persist it.

### 0.3 Environment variables used below

```bash
BASE="${BASE:-{{BASE_URL}}}"
ACCESS_KEY="${ACCESS_KEY:-}"   # from .env or provided by the user
```

## 1. Common conventions

- All endpoints are prefixed with `/api`; payloads are JSON or multipart.
- **Image endpoints are synchronous by default** (typically 10–120 s) and return `{ "imageUrls": [...] }`. With `progressMode: true`, some Bailian models switch to async and return `{ "taskId": ... }`, which must be polled.
- **Video endpoints are asynchronous**: submit and receive `{ taskId, taskStatus }`, then poll the matching `*-task-status` endpoint.
- In multipart requests, the `parameters` field is a **JSON string**.
- Polling: every 5 s; up to 60 polls for images and 120 for videos.
- Result URLs may be temporary signed links (AI778 / TeleAI); download them promptly.

## 2. Capability index

| Capability | Endpoint | Returns |
|---|---|---|
| Text-to-image | `POST /api/generate-image` | `imageUrls` or `taskId` |
| Image-to-image (reference / edit) | `POST /api/image-to-image` | `imageUrls` or `taskId` |
| DashScope video | `POST /api/generate-video` | `taskId` |
| Jimeng video | `POST /api/jimeng-video` | `taskId` |
| Agnes video | `POST /api/agnes-video` | `taskId` |
| AI778 video (per-call) | `POST /api/ai778-video` | `taskId` |
| TeleAI video | `POST /api/teleai-video` | `taskId` |
| Task status | `POST /api/{provider}-task-status` | status + result URL |
| Jimeng image tools | see Section 6 | image URLs |
| Model lookup | `GET /api/ai778-model-specs`, `GET /api/video-models` | models and parameters |
| History | `GET /api/history` | generation history |

## 3. Text-to-image

```bash
curl -s "$BASE/api/generate-image" \
  -H "X-Access-Key: $ACCESS_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "provider": "dashscope",
    "model": "qwen-image-2.1-pro",
    "prompt": "An orange cat basking on a windowsill, warm and cozy",
    "parameters": { "n": 1, "size": "1024*1024", "ratio": "1:1" }
  }'
```

Common `parameters`:

| Field | Description |
|---|---|
| `n` | Number of images (usually 1–4) |
| `size` | Dimensions; Bailian uses `1024*1024`, Agnes uses `1K` / `2K` |
| `ratio` | Aspect ratio; used by Agnes / TeleAI |
| `seed` | Random seed |
| `negative_prompt` | Negative prompt (not supported by TeleAI or wan2.7 series) |
| `prompt_extend` | Prompt rewriting |
| `watermark` | Watermark |
| `appId` | Only for `teleai` (optional) |
| `ai778Params` | Only for `ai778`; model-specific parameters, see `/api/ai778-model-specs` |

### 3.1 Providers and models

| provider | Models |
|---|---|
| `dashscope` | `qwen-image-3.0-pro`, `qwen-image-3.0`, `qwen-image-2.1-pro`, `qwen-image-2.1-turbo`, `qwen-image-2.0-pro`, `wan2.7-image-pro`, `wan2.7-image`, `wan2.6-image`, `wan2.6-t2i` |
| `openai` | `gpt-image-2`, `image2.5`, or **any custom model ID** supported by your upstream relay (pick the "custom model ID" option in the UI) |
| `agnes` | `agnes-image-2.5-flash`, `agnes-image-2.1-flash`, `agnes-image-2.0-flash` |
| `ai778` | 15 per-call models (`tt-image-2.5`, `muse-image`, `banana-2.1`, `doubao-seedream-5-5-261028`, ...); parameters and prices from `/api/ai778-model-specs` |
| `teleai` | `Xing-Image2.0` (text-to-image only) |

### 3.2 Async text-to-image

Add `"progressMode": true` to switch Bailian async-capable models (`qwen-image-3.0`, `qwen-image-3.0-pro`, `wan2.7-image*`, `qwen-image-2.1-*`) to task mode, which returns `{ taskId }`. Poll with:

```bash
curl -s "$BASE/api/dashscope-task-status" \
  -H "X-Access-Key: $ACCESS_KEY" -H "Content-Type: application/json" \
  -d '{"taskId":"<taskId>","resultType":"image"}'
```

## 4. Image-to-image

```bash
curl -s "$BASE/api/image-to-image" \
  -H "X-Access-Key: $ACCESS_KEY" \
  -F "provider=ai778" \
  -F "model=tt-image-2.5" \
  -F "prompt=Replace the background with a seaside sunset" \
  -F "image=@/path/to/input.png" \
  -F 'parameters={"n":1}'
```

| Field | Description |
|---|---|
| `image` | Primary reference image (multipart, required) |
| `imageRefs` | Multiple reference images (`openai` / `ai778`, up to 16) |
| `imageMask` | Mask image (Jimeng inpainting) |
| `imageUrls` | Reference image URL list (optional; alternative to uploads) |

Notes: `teleai` does not support image-to-image (returns 400); `image2.5` does not support it either.

## 5. Video generation

Common flow: submit → receive `taskId` → poll.

### 5.1 DashScope (Bailian)

```bash
curl -s "$BASE/api/generate-video" \
  -H "X-Access-Key: $ACCESS_KEY" \
  -F "model=wan2.7-t2v" -F "mode=text2video" \
  -F "prompt=Cinematic shot of a kitten running in moonlight" \
  -F 'parameters={"duration":5,"resolution":"720P","ratio":"16:9"}'
```

- `mode`: `text2video` / `image2video` / `r2v` / `videoedit`
- Image-to-video: `firstFrame=@a.png`, `lastFrame=@b.png`
- Reference-to-video: `r2vFiles=@1.png` (repeatable)
- Video edit: `videoFile=@in.mp4` + `refImage=@c.png`

### 5.2 Jimeng (Volcengine)

> The Jimeng Video 3.0 series (`jimeng-v3.0-*`) has been officially retired; do not call it. Motion imitation and video translation remain available. Motion imitation results are polled through `/api/volcengine-task-status`.

```bash
# Motion imitation 2.0
curl -s "$BASE/api/jimeng-motion" \
  -H "X-Access-Key: $ACCESS_KEY" \
  -F "model=jimeng-motion-2.0" \
  -F "motionImage=@person.png" -F "motionVideo=@template.mp4"
```

### 5.3 Agnes / AI778 / TeleAI

```bash
# Agnes
curl -s "$BASE/api/agnes-video" -H "X-Access-Key: $ACCESS_KEY" \
  -F "model=agnes-video-2.5" \
  -F "prompt=A corgi running on the beach" \
  -F 'parameters={"duration":5,"resolution":"720P","ratio":"16:9"}'

# AI778 (per-call; parameters from /api/ai778-model-specs)
curl -s "$BASE/api/ai778-video" -H "X-Access-Key: $ACCESS_KEY" \
  -F "model=vo3.1" \
  -F "prompt=Aerial view of a city at night" -F 'parameters={"ai778Params":{"duration":"5"}}'

# TeleAI
curl -s "$BASE/api/teleai-video" -H "X-Access-Key: $ACCESS_KEY" \
  -F "model=Xing-Video2.0" -F "mode=image2video" \
  -F "firstFrame=@start.png" \
  -F 'parameters={"resolution":"720P","duration":5}'
```

### 5.4 Polling

```bash
curl -s "$BASE/api/ai778-task-status" -H "X-Access-Key: $ACCESS_KEY" \
  -H "Content-Type: application/json" \
  -d '{"taskId":"<taskId>","model":"vo3.1"}'
```

| Submit endpoint | Status endpoint |
|---|---|
| `/api/generate-video` | `/api/dashscope-task-status` |
| `/api/jimeng-video` | `/api/volcengine-task-status` |
| `/api/agnes-video` | `/api/agnes-task-status` |
| `/api/ai778-video` | `/api/ai778-task-status` |
| `/api/teleai-video` | `/api/teleai-task-status` |

`taskStatus`: `PENDING` / `RUNNING` / `SUCCEEDED` / `FAILED` / `CANCELED`. Successful responses include `videoUrl` (or `imageUrls` for image tasks).

## 6. Jimeng image tools (Volcengine credentials)

| Endpoint | Upload fields | Other fields |
|---|---|---|
| `POST /api/volcengine-dressing` (outfit swap) | `images` (2) | `prompt`, `scale`, `seed` |
| `POST /api/volcengine-seededit` (smart drawing) | `image` | `prompt` (required), `scale`, `seed` |
| `POST /api/volcengine-effect` (style effects) | `image` | `templateId` (required), `width`, `height` |
| `POST /api/volcengine-faceswap` (face swap) | `images` (2–4) | `model` (`jimeng-faceswap` / `jimeng-faceswap-ai`), `faceType`, `sourceSimilarity` |
| `POST /api/volcengine-facepretty` (beauty) | `image` | `beautyLevel` (default 1.0), `multiFace` |
| `POST /api/volcengine-restoration` (upscale/restore) | `image` | `model`, `resolutionBoundary`, `enableHdr`, `enableWb`, `hdrStrength` |
| `POST /api/volcengine-video-translate` (video translation) | — (JSON) | `videoUrl` (required), `srcLanguage`, `targetLanguage` |
| `POST /api/jimeng-motion` (motion imitation) | `motionImage`, `motionVideo` | `model` (`jimeng-motion-2.0` / `jimeng-motion-1.0`) |

Common: when the server has no `VOLCENGINE_ACCESS_KEY` / `VOLCENGINE_SECRET_KEY` configured, pass `apiKey` as `AK:SK`. Upload endpoints also accept public URLs via `imageUrl` / `imageUrls` instead of files. Example:

```bash
curl -s "$BASE/api/volcengine-seededit" \
  -H "X-Access-Key: $ACCESS_KEY" \
  -F "image=@photo.png" -F "prompt=Change the background to snowy mountains"
```

## 7. Model lookup

```bash
# All AI778 model parameter enums and required defaults (no provider key needed)
curl -s "$BASE/api/ai778-model-specs" -H "X-Access-Key: $ACCESS_KEY"

# DashScope video model list (falls back to the built-in list when no key is configured)
curl -s "$BASE/api/video-models" -H "X-Access-Key: $ACCESS_KEY"
```

Look up models and parameters before generating; do not guess model IDs or field names.

## 8. Error handling

| Status | Meaning | Action |
|---|---|---|
| 302 / 401 | Missing or wrong access key | Check `X-Access-Key`; confirm with the user |
| 400 | Invalid parameters or model | Fix per the message; consult model specs if needed |
| 402 | Upstream balance exhausted | Ask the user to top up the provider account |
| 403 | Upstream auth/permission failure | Check that provider's key and permissions |
| 429 | Site rate limit | Slow down and retry later |
| 500 | Upstream failure | Report the message; do not blindly retry paid calls |

For polling timeouts, do not resubmit; first query the task status endpoint for the final state.

## 9. Security rules

- **Access keys and API keys are used in requests only**; never write them into this skill, code, or any file that may be committed or shared.
- Never print user-supplied keys in logs or replies.
- Result URLs may expire; download and store them promptly.
- Generation incurs cost; confirm the user's intent and model pricing before calling.
