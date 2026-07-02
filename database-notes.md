# AI Study Platform Database Notes

## Files

- `study-platform-schema.sql`: Supabase/PostgreSQL schema for the MVP database.

## How To Run

1. Create a Supabase project.
2. Open `SQL Editor`.
3. Paste the contents of `study-platform-schema.sql`.
4. Run it.

The schema expects Supabase Auth to exist, so it uses `auth.users` as the source of user accounts.

## Main Data Flow

```text
auth.users
  -> profiles
  -> courses
  -> notes
  -> study_packs
  -> flashcards
  -> exam_questions
  -> quiz_attempts
```

## What Each Table Does

- `profiles`: student profile connected to Supabase Auth.
- `courses`: course folders like CSC 201, Biochemistry, GST, etc.
- `notes`: uploaded lecture note metadata plus extracted text and processing status.
- `study_packs`: AI-generated summary, key points, terms, and checklist.
- `flashcards`: question/answer cards generated from a study pack.
- `exam_questions`: likely exam questions, MCQs, essays, short answers, and true/false questions.
- `quiz_attempts`: stores quiz scores and submitted answers.
- `usage_limits`: tracks free/paid plan usage so AI costs stay controlled.

## Storage

The SQL creates a private Supabase Storage bucket called `lecture-notes`.

Upload files using this path shape:

```text
{user_id}/{note_id}/{filename}
```

Example:

```text
8b2c.../f91a.../week-1-introduction.pdf
```

That path matters because the storage policies only allow users to access files inside their own user ID folder.

## Backend Notes

The frontend should not call OpenRouter directly. Your backend should:

1. Receive the upload.
2. Store the file in Supabase Storage.
3. Create a `notes` row.
4. Extract text from the file.
5. Call OpenRouter.
6. Save the result into `study_packs`, `flashcards`, and `exam_questions`.
7. Increment `usage_limits`.

Usage limit updates should happen from trusted backend code using the Supabase service role key, not directly from the browser.
