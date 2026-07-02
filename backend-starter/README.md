# Backend Starter

This is a small Next.js API starter for the AI study platform.

It assumes you have already run `study-platform-schema.sql` in Supabase.

## What It Includes

- `POST /api/notes/upload`
  - Accepts a lecture note upload.
  - Stores the file in Supabase Storage.
  - Creates/updates the `notes` row.
  - Extracts text from `.txt` files in this starter.

- `POST /api/study-packs/generate`
  - Loads a completed note.
  - Checks usage limits.
  - Calls OpenRouter from the backend.
  - Saves the study pack, flashcards, and exam questions.

## Setup

```bash
npm install
cp .env.example .env.local
npm run dev
```

Fill `.env.local` with your Supabase and OpenRouter keys.

## Important Security Rule

Never call OpenRouter from the frontend. The frontend should call your backend API routes, and the backend should call OpenRouter.

## Upload Request Example

```ts
const form = new FormData();
form.append("title", "Week 1: Introduction");
form.append("course_id", courseId);
form.append("file", file);

await fetch("/api/notes/upload", {
  method: "POST",
  headers: {
    Authorization: `Bearer ${session.access_token}`
  },
  body: form
});
```

## Generate Request Example

```ts
await fetch("/api/study-packs/generate", {
  method: "POST",
  headers: {
    Authorization: `Bearer ${session.access_token}`,
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    note_id: noteId,
    mode: "default"
  })
});
```

## Next Backend Improvements

- Add PDF extraction with `pdf-parse`.
- Add DOCX extraction with `mammoth`.
- Add queue/background jobs so large files do not block an API request.
- Store OpenRouter token usage/cost per generation.
- Add model selection by plan.
- Add stricter validation for generated JSON.
