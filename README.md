# Lead Qualification

A small web app where sales reps upload call recordings. Each recording is transcribed automatically, summarised with proposed action points, and listed in a shared table where the rep can qualify or disqualify the lead and record why.

## What it does

- **Microsoft sign-in.** Everyone signs in with their work Microsoft (Entra ID) account. Only accounts in your organisation's tenant can sign in, and you can also limit sign-in to certain email domains.
- **Upload.** Reps upload a recording (mp3, m4a, wav, ogg, webm, flac and more; up to 200 MB by default), optionally with the lead's name and company.
- **Transcript.** Azure AI Speech transcribes the call and labels each speaker.
- **Summary and action points.** Claude writes a summary, pulls out the lead details (needs, budget, timeline, decision maker, objections), proposes action points with an owner and a due date, and suggests a qualification. If the rep left the lead name or company blank, they're filled in from the call.
- **Shared table.** Every signed-in user sees every recording. Each row has the uploader, the lead, a link to play or download the audio, a link to the transcript, a link to the summary, the qualification status and the reason.
- **Qualify or disqualify.** Pick *Qualified* or *Disqualified* and a reason from a list (edit the list in `src/lib/reasons.ts`), plus optional notes. Notes are required when the reason is *Other*.
- **Permissions.** Users can only qualify, edit, retry or delete **their own** recordings. Administrators can change any recording. `ronald@formsteel.co.nz` is the administrator by default; change this with `ADMIN_EMAILS`. The checks run on the server, not just in the page.

## How it's built

| Part | Technology |
| --- | --- |
| Web app | Next.js 16 (App Router), React 19, Tailwind CSS |
| Sign-in | Auth.js (`next-auth` v5) with the Microsoft Entra ID provider |
| Database | SQLite (`better-sqlite3`), in `DATA_DIR/app.db` |
| File storage | Local disk, in `DATA_DIR/uploads` |
| Transcription | Azure AI Speech fast transcription API, with speaker separation |
| Summaries | Claude API (`claude-opus-5-5`), with structured output |

Processing runs in the background after an upload. The table refreshes on its own until the transcript and summary are ready. If processing fails, or stalls because the server restarted, the owner gets a **Retry** button. The summary page also has **Regenerate summary**, which reuses the existing transcript.

## Setup

You need three things from Microsoft and Anthropic. All three come with keys or secrets, so keep them out of source control.

### 1. Register the app in Microsoft Entra ID (for sign-in)

1. In the [Azure portal](https://portal.azure.com), go to **Microsoft Entra ID → App registrations → New registration**.
2. Name it, e.g. *Lead Qualification*.
3. Under **Supported account types**, choose **Accounts in this organizational directory only**.
4. Under **Redirect URI**, choose **Web** and enter
   `https://<your-site>/api/auth/callback/microsoft-entra-id`
   (for local testing, also add `http://localhost:3000/api/auth/callback/microsoft-entra-id`).
5. After it's created, copy the **Application (client) ID** and the **Directory (tenant) ID** from the Overview page.
6. Go to **Certificates & secrets → New client secret**, and copy the secret **Value**. It's only shown once.

These become `AUTH_MICROSOFT_ENTRA_ID_ID`, `AUTH_MICROSOFT_ENTRA_ID_SECRET` and `AUTH_MICROSOFT_ENTRA_ID_ISSUER` (`https://login.microsoftonline.com/<tenant-id>/v2.0`).

### 2. Create an Azure AI Speech resource (for transcripts)

1. In the Azure portal, **Create a resource → Speech** (part of Azure AI services).
2. Pick a region that supports fast transcription, e.g. *Australia East*, and a pricing tier.
3. Under **Keys and Endpoint**, copy **Key 1** and the **Location/Region**.

These become `AZURE_SPEECH_KEY` and `AZURE_SPEECH_REGION`. Set `AZURE_SPEECH_LOCALES` to the language spoken on the calls (default `en-AU`).

### 3. Get a Claude API key (for summaries)

Create a key at [platform.claude.com](https://platform.claude.com) and set it as `ANTHROPIC_API_KEY`. A typical 30-minute call is roughly 8–10k tokens of transcript, so each summary costs a few cents on Claude Opus 5.5.

### 4. Configure

```bash
cp .env.example .env.local
```

Fill in the values. Generate `AUTH_SECRET` with:

```bash
openssl rand -base64 32
```

## Running locally

Requires Node.js 22.

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:3000.

**Trying it before Azure is set up:** add `DEV_LOGIN=true` and `MOCK_AI=true` to `.env.local`. You can then sign in with any email address (try `ronald@formsteel.co.nz` to see the admin view), and uploads get a sample transcript and summary instead of calling Azure and Claude. Both settings are ignored in production builds.

Tests:

```bash
npm test
```

## Deploying

The app is one Node.js server plus a data folder, and runs anywhere that can run a Docker container with persistent storage. The `Dockerfile` builds a production image:

```bash
docker build -t lead-qualification .
```

```bash
docker run -p 3000:3000 --env-file .env.production -v lead-data:/data lead-qualification
```

Since you're already on Microsoft 365, **Azure App Service (Web App for Containers)** is a natural fit:

1. Push the image to Azure Container Registry.
2. Create a Linux Web App from that image.
3. Under **Configuration → Path mappings**, mount an Azure Files share at `/data` so recordings and the database survive restarts.
4. Add the environment variables from `.env.example` under **Configuration → Application settings**. Set `AUTH_URL` to the site's public URL.
5. Add the site's callback URL to the Entra app registration (step 1.4).

Things to know:

- **Run a single instance.** The database is a SQLite file and background processing runs inside the server process, so don't scale out to several instances. A sales team won't need to.
- **Back up `DATA_DIR`.** It holds the database and every recording.
- **Privacy.** Recordings are sent to Azure AI Speech (in the region you chose) for transcription, and transcripts are sent to the Claude API for summarising. Make sure your call-recording consent covers this.

## Project layout

```
src/
  auth.ts                       Auth.js setup (Microsoft Entra ID, plus dev-only login)
  app/
    page.tsx                    Upload form and the recordings table
    actions.ts                  Server actions: qualify, edit, retry, delete (with permission checks)
    signin/page.tsx             Sign-in page
    recordings/[id]/summary     Summary and action points page
    recordings/[id]/transcript  Transcript page
    api/recordings              Upload endpoint (streams the file to disk)
    api/recordings/[id]/audio   Audio playback and download (supports seeking)
  components/                   Table controls, qualify dialog, upload form
  lib/
    config.ts                   Environment settings (admin emails, limits, keys)
    permissions.ts              Who can edit what
    reasons.ts                  Qualification reasons: edit to suit your team
    recordings.ts, db.ts        SQLite storage
    transcription.ts            Azure AI Speech client
    summarize.ts                Claude summary prompt and schema
    processing.ts               Background transcribe-then-summarise pipeline
tests/                          Unit tests (permissions, transcript parsing, storage)
```
