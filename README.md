# Sayso

Sayso checks a creator talking-head video against a campaign brief and returns a **delivery receipt**.

A brand or ambassador program writes the brief: required talking points, promo code, disclosures such as `#ad`, banned or risky claims, and the target platform. The creator uploads the raw video before sending it to the brand. Sayso runs a three-subnet Bittensor flow and shows what each subnet actually did.

This prototype was built for the 2026 Bittensor Global Hackathon track **Build with Bittensor Subnets**. It is a working checkpoint-2 MVP, not a hackathon submission.

## What a run shows

- Timestamped transcript, with speaker labels when Vidaio returns them
- Brief compliance scorecard with clickable `[MM:SS]` timestamps
- Flagged claims and suggested rewrites
- File size before and after compression
- Downloadable compressed video and SRT, when those artifacts were actually produced
- A shareable receipt page with per-subnet status, latency, and SHA-256 hashes of inputs and outputs

If a subnet key is missing, or a call fails, that check is marked **UNVERIFIED**. Sayso does not invent a pass or fake subnet output.

## Architecture

```
Upload video + brief
        │
        ▼
Vidaio SN85  →  timed transcription (diarize on) and H.264 compression
        │
        ▼
Kitani SN132 →  OpenAI-compatible check of the timestamped transcript
        │
        ▼
Hippius SN75 →  store compressed video, SRT, and JSON receipt
        │
        ▼
Delivery receipt
```

The pipeline is a sequence of named stages in `lib/pipeline/run.ts`. Two later stages are reserved and not built yet:

- Chutes SN64 vision checks on keyframes
- Desearch SN22 checks that mentioned offers are still current

Local scoring in `lib/scoring.ts` never upgrades an unverified subnet result to a pass. If Kitani marks an item pass, the quoted line still has to appear in the transcript.

Sayso keeps briefs, runs, and media in Postgres when `DATABASE_URL` is set, and in local PGlite otherwise. Hippius is the subnet store for the compressed video, captions, and receipt.

## Subnets used and why

| Subnet | ID | Role in Sayso |
| --- | --- | --- |
| Vidaio | SN85 | Timed transcription and video compression. Talking-head checks need timestamps, and brands need a smaller deliverable. |
| Kitani | SN132 | OpenAI-compatible inference that scores the transcript against the brief and returns structured JSON. |
| Hippius | SN75 | S3-compatible object storage for the compressed video, SRT, and receipt. |

## Setup

You need Node.js 20 or newer.

### Windows PowerShell

```powershell
git clone <this-repo-url>
cd sayso
Copy-Item .env.example .env
notepad .env
npm install
npm test
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

To run a production build in PowerShell:

```powershell
npm run build
npm start
```

### Linux / macOS

```bash
git clone <this-repo-url>
cd sayso
cp .env.example .env
nano .env
npm install
npm test
npm run dev
```

The app starts even if every key is empty. The home page lists integrations that are not configured.

## How to get each subnet key

### Vidaio (SN85)

1. Open [https://platform.vidaio.io](https://platform.vidaio.io) and sign in.
2. Verify your email. A new account starts with 10 credits.
3. Create an API key on the API page. The key is shown once.
4. Put it in `VIDAIO_API_KEY`.

Pricing: [https://platform.vidaio.io/pricing](https://platform.vidaio.io/pricing). Transcription is 5 credits/minute. Standard compression is 3.33 credits/minute. `GET https://api.vidaio.io/estimate?operation=transcription&duration_seconds=90` works without a key.

Sayso uses the official REST API at `https://api.vidaio.io`, documented at [https://api.vidaio.io/docs](https://api.vidaio.io/docs) and [https://api.vidaio.io/openapi.json](https://api.vidaio.io/openapi.json):

- `POST /uploads` then `PUT` the file, because a local prototype has no public video URL
- `POST /transcription` with `upload_id`, `language=auto`, `diarize=true`
- `GET /transcription/{task_id}` until `completed`
- `GET /transcription/{task_id}/subtitles?format=json` and `format=srt`
- `POST /compression` with `codec=h264`, `tier=Standard`, `compression_type=Medium`
- `GET /compression/{task_id}/result` for the download URL

### Kitani (SN132)

1. Open [https://kitani.ai](https://kitani.ai), create an account, and verify email.
2. Create an API key. No card is required for the free tier.
3. Put it in `KITANI_API_KEY`.

Docs: [https://kitani.ai/docs](https://kitani.ai/docs) and [https://kitani.ai/docs/free-tier](https://kitani.ai/docs/free-tier). Base URL: `https://api.kitani.ai/v1`. Free tier is 200 requests per UTC day. Sayso defaults to `qwen/qwen4-35b-a3b`, one of the listed free models. Override with `KITANI_MODEL` if needed.

### Hippius (SN75)

1. Open [https://console.hippius.com](https://console.hippius.com) and sign in.
2. A `$1` top-up unlocks the 10 GiB/month free Object Storage allowance. OAuth accounts can try 2 GiB private storage at `$0`.
3. Create a bucket and an S3 token. The access key starts with `hip_`. The secret is shown once.
4. Set `HIPPIUS_S3_ACCESS_KEY`, `HIPPIUS_S3_SECRET_KEY`, and `HIPPIUS_S3_BUCKET`.

Connection details from the docs:

- Endpoint: `https://s3.hippius.com`
- Region: `decentralized`
- Path-style addressing
- AWS Signature V4

Stored objects stay private. Sayso shares playback with a presigned GET URL, which the docs say works immediately and can last up to 7 days. Public buckets need the public-exposure gate (`$5` paid, or `$1` plus 7 days of account age).

## Environment variables

See `.env.example`. Never commit `.env`.

| Name | Purpose |
| --- | --- |
| `VIDAIO_API_KEY` | Vidaio transcription and compression |
| `KITANI_API_KEY` | Kitani brief check |
| `KITANI_MODEL` | Optional Kitani model id |
| `HIPPIUS_S3_ACCESS_KEY` | Hippius S3 access key |
| `HIPPIUS_S3_SECRET_KEY` | Hippius S3 secret |
| `HIPPIUS_S3_BUCKET` | Bucket for receipts and media |
| `HIPPIUS_S3_ENDPOINT` | Optional, default `https://s3.hippius.com` |
| `HIPPIUS_S3_REGION` | Optional, default `decentralized` |
| `DATABASE_URL` | Optional locally; set by the published host when a database is declared |

## Tests

```bash
npm test
```

The scoring tests cover timestamp formatting, required brief items, Kitani pass/fail handling, quote checks against the transcript, banned-claim flags, and the rule that missing Kitani or a missing transcript stays UNVERIFIED. A compression test covers Vidaio refusing a file that is already efficient: that result is skipped, not failed, and no compressed size is invented.

## Current limitations

- Live Vidaio transcription/compression, Kitani completions, and Hippius uploads need the owner's keys. Without those keys the UI still runs and marks the missing checks UNVERIFIED.
- This prototype caps uploads at 80 MB. Each signed-in account can keep 40 saved briefs, start 8 checks an hour, run 2 checks at a time, and store 400 MB of video.
- Local `npm run dev` uses a simulated viewer so the pages work without Cursor sign-in. A published private or team app uses the signed-in Cursor account.
- Compression uses H.264 so the file plays in ordinary browsers. Vidaio's default codec is AV1.
- If Vidaio reports that a video is already efficient (`INPUT_ALREADY_COMPRESSED`), Sayso skips compression, keeps the original as the delivered file, and does not claim a size saving.
- Kitani's public model list does not advertise `response_format`. Sayso asks for JSON in the prompt and then validates the result locally.
- Hippius playback uses presigned URLs. Permanent public object URLs need the Hippius public-exposure gate.
- Chutes keyframe vision and Desearch offer checks are structured as later pipeline stages and are not implemented.
- A delivery receipt records what ran. It is not a claim that stored files cannot change later.
- The receipt page is shareable by URL inside this app to the signed-in account that created the check. Sample briefs stay available to every signed-in viewer.

## Owner

Kehinde Areo ([kblaq1178](https://github.com/kblaq1178)).
