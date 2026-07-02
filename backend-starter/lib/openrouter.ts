import { env } from "@/lib/env";
import type { GeneratedStudyPack } from "@/types/study";

type OpenRouterMessage = {
  role: "system" | "user";
  content: string;
};

export async function generateStudyPackWithOpenRouter(input: {
  noteTitle: string;
  extractedText: string;
  mode?: "default" | "strong";
}): Promise<GeneratedStudyPack> {
  const model =
    input.mode === "strong" ? env.openRouterStrongModel : env.openRouterDefaultModel;

  const messages: OpenRouterMessage[] = [
    {
      role: "system",
      content:
        "You generate accurate study materials from lecture notes. Return only valid JSON that matches the requested schema."
    },
    {
      role: "user",
      content: buildStudyPackPrompt(input.noteTitle, input.extractedText)
    }
  ];

  const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.openRouterApiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": env.openRouterSiteUrl,
      "X-Title": env.openRouterAppName
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.3,
      response_format: { type: "json_object" }
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`OpenRouter request failed: ${response.status} ${errorText}`);
  }

  const payload = await response.json();
  const content = payload?.choices?.[0]?.message?.content;

  if (!content) {
    throw new Error("OpenRouter returned an empty response.");
  }

  return JSON.parse(content) as GeneratedStudyPack;
}

function buildStudyPackPrompt(noteTitle: string, extractedText: string) {
  return `
Create a study pack for these lecture notes.

Lecture title: ${noteTitle}

Return this exact JSON shape:
{
  "title": "string",
  "summary": "string",
  "key_points": ["string"],
  "important_terms": [{ "term": "string", "definition": "string" }],
  "study_checklist": ["string"],
  "flashcards": [{ "front": "string", "back": "string", "difficulty": "easy|medium|hard" }],
  "exam_questions": [{
    "question": "string",
    "answer": "string",
    "options": ["string"],
    "question_type": "mcq|short_answer|essay|true_false",
    "difficulty": "easy|medium|hard",
    "explanation": "string"
  }]
}

Rules:
- Keep the summary concise but useful.
- Generate 10 flashcards.
- Generate 8 likely exam questions.
- If a question is not MCQ, use an empty options array.
- Do not invent facts outside the notes.

Lecture notes:
${extractedText.slice(0, 30000)}
`;
}
