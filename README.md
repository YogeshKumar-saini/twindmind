# TwinMind — Live Meeting Copilot

A web app that listens to live audio from your mic and continuously surfaces 3 contextually-aware suggestions based on what's being said. Built for the TwinMind Live Suggestions assignment.

**Live Demo:** _[your-deployment-url]_

---

## Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router) |
| Styling | Vanilla CSS with CSS variables |
| Transcription | Groq `whisper-large-v3` |
| LLM | Groq `openai/gpt-oss-120b` |
| Hosting | Vercel |

---

## Setup

### Prerequisites
- Node.js 18+
- A [Groq API key](https://console.groq.com/keys)

### Run locally
```bash
git clone <repo-url>
cd twindmind
npm install
npm run dev
```

Open `http://localhost:3000`, click **Add API Key**, paste your Groq key (`gsk_...`), and start recording.

### Deploy to Vercel
```bash
npx vercel --prod
```
No environment variables needed — the API key is supplied by each user at runtime.

---

## Architecture

```
Browser (3-column layout)
│
├─ LEFT:   MediaRecorder → 30s audio chunks → POST /api/transcribe (Whisper)
│          → appended transcript displayed in chronological chunks
│
├─ MIDDLE: Auto-timer (30s) / Manual → POST /api/suggestions (GPT-OSS-120B)
│          → 3 contextual suggestion cards, newest batch at top
│          → click card → sends to Chat panel
│
└─ RIGHT:  Click card OR type → POST /api/chat (GPT-OSS-120B, streaming SSE)
           → streamed token-by-token for low latency first token
│
└─ EXPORT: JSON file with transcript + all suggestion batches + full chat history
```

All Groq calls are proxied through Next.js API routes. The user's API key:
- Is stored in `sessionStorage` (cleared on browser close)
- Is passed per-request to Next.js API routes
- Is **never logged or stored server-side**

---

## Prompt Strategy

### The Core Problem
A meeting copilot's value lives entirely in surfacing the **right type** of suggestion at the right time. Showing 3 questions when someone just asked a question is useless. Showing 3 talking points when a factual claim was just made misses an opportunity.

### Decision Matrix
The suggestion prompt gives the model an explicit decision matrix:

| Context Signal | Suggestion Type |
|---|---|
| A question was just asked in the transcript | `answer` — give a direct useful answer |
| A debatable/surprising claim was made | `factcheck` — verify or correct it |
| New jargon or acronym was introduced | `clarify` — explain the concept |
| Topic being explored openly | `question` + `talking_point` mix |

### What Context We Pass
- **Suggestions**: Last 4,000 chars of transcript (~5 min of speech). Also passes titles from recent batches to prevent repetition.
- **Chat expanded answer**: Full transcript (up to 32k chars) + suggestion type context. This allows deeply grounded, specific answers.
- **Chat general**: Full transcript for context in every turn.

### Why These Prompt Choices
1. **Structured JSON output** (`response_format: json_object`) — eliminates parsing failures from models that sometimes wrap JSON in markdown.
2. **Previous suggestion titles in context** — prevents the model from repeating the same cards batch over batch.
3. **Preview delivers standalone value** — each suggestion's 2-3 sentence preview is useful on its own; clicking just adds depth.
4. **Separate prompts for suggestions vs. expanded answers** — suggestions optimize for brevity and decision-making; expanded answers optimize for depth and specificity.
5. **Non-streaming suggestions, streaming chat** — suggestions are a small fixed JSON payload (fast with Groq's ~500 tps). Chat streaming makes first-token latency feel near-instant.

### Default Context Windows
| Setting | Default | Rationale |
|---|---|---|
| Suggestion context | 4,000 chars | ~5 min of speech; enough for rich context without excess tokens |
| Chat context | 32,000 chars | Full session for grounded answers |
| Auto-refresh | 30 seconds | Matches transcription chunk cadence; avoids rate-limit issues |

All of these are editable in the Settings modal.

---

## Features

- **Mic + Transcript**: Start/stop recording, audio chunked every 30s via MediaRecorder, transcribed by Whisper, displayed in timestamped chunks with auto-scroll.
- **Live Suggestions**: 3 cards per batch, newest at top, older batches stay visible. Manual refresh button. Auto-refresh every 30s while recording. Skeleton loading states.
- **Suggestion Types**: `question`, `answer`, `talking_point`, `factcheck`, `clarify` — each with distinct color-coded badge.
- **Chat**: Streaming SSE responses for low-latency first token. Suggestion click-throughs auto-populate the chat. Manual typed questions supported. One continuous session.
- **Export**: Full session as JSON — transcript + every suggestion batch + full chat history with timestamps.
- **Settings**: Editable API key, models, prompts (suggestion/click/chat), context windows, refresh interval. Reset to defaults. Persists in session.

---

## Tradeoffs

- **Client-side audio chunking** vs. streaming Whisper: Groq Whisper doesn't support streaming audio — we chunk every 30s via MediaRecorder. This means a small delay between speech and transcript appearance, which is expected and matches the 30s cadence of suggestion refresh.
- **No backend DB**: All state lives in browser memory. This is intentional — the spec says no data persistence needed. It also means zero privacy concerns for meeting audio.
- **GPT-OSS-120B for both suggestions and chat**: Consistent model quality across the product. The model's 128k context window means we never need to worry about truncation in practice.
- **API key in sessionStorage**: The key is never sent to any server other than Groq directly. Cleared on tab close.

---

## File Structure

```
app/
├── layout.jsx               # Root layout with fonts + metadata
├── page.jsx                 # Main 3-column orchestrator
├── globals.css              # Full dark design system
├── api/
│   ├── transcribe/route.js  # Groq Whisper proxy
│   ├── suggestions/route.js # GPT-OSS-120B suggestion generation
│   └── chat/route.js        # GPT-OSS-120B streaming chat
└── components/
    ├── TranscriptPanel.jsx  # Mic control + transcript display
    ├── SuggestionsPanel.jsx # Batch management + auto-refresh
    ├── SuggestionCard.jsx   # Individual card with type badge
    ├── ChatPanel.jsx        # SSE streaming chat
    └── SettingsModal.jsx    # Editable settings
lib/
└── defaults.js              # Shared default prompts + settings
```
