import { NextRequest, NextResponse } from "next/server";
import { generateStudyPackWithOpenRouter } from "@/lib/openrouter";
import { assertCanGenerate, incrementAiGenerationUsage } from "@/lib/usage";
import { getUserFromAuthHeader, supabaseAdmin } from "@/lib/supabaseAdmin";

export async function POST(request: NextRequest) {
  try {
    const user = await getUserFromAuthHeader(request.headers.get("authorization"));

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const noteId = body.note_id;
    const mode = body.mode === "strong" ? "strong" : "default";

    if (typeof noteId !== "string") {
      return NextResponse.json({ error: "Missing note_id" }, { status: 400 });
    }

    await assertCanGenerate(user.id);

    const { data: note, error: noteError } = await supabaseAdmin
      .from("notes")
      .select("*")
      .eq("id", noteId)
      .eq("user_id", user.id)
      .single();

    if (noteError || !note) {
      return NextResponse.json({ error: "Note not found" }, { status: 404 });
    }

    if (!note.extracted_text) {
      return NextResponse.json(
        { error: "This note does not have extracted text yet." },
        { status: 400 }
      );
    }

    const generated = await generateStudyPackWithOpenRouter({
      noteTitle: note.title,
      extractedText: note.extracted_text,
      mode
    });

    const { data: studyPack, error: studyPackError } = await supabaseAdmin
      .from("study_packs")
      .insert({
        user_id: user.id,
        course_id: note.course_id,
        note_id: note.id,
        title: generated.title,
        summary: generated.summary,
        key_points: generated.key_points,
        important_terms: generated.important_terms,
        study_checklist: generated.study_checklist,
        model_provider: "openrouter",
        model_name: mode
      })
      .select("*")
      .single();

    if (studyPackError) {
      throw new Error(studyPackError.message);
    }

    if (generated.flashcards.length > 0) {
      const { error } = await supabaseAdmin.from("flashcards").insert(
        generated.flashcards.map((card) => ({
          study_pack_id: studyPack.id,
          user_id: user.id,
          front: card.front,
          back: card.back,
          difficulty: card.difficulty ?? "medium"
        }))
      );

      if (error) {
        throw new Error(error.message);
      }
    }

    if (generated.exam_questions.length > 0) {
      const { error } = await supabaseAdmin.from("exam_questions").insert(
        generated.exam_questions.map((question) => ({
          study_pack_id: studyPack.id,
          user_id: user.id,
          question: question.question,
          answer: question.answer ?? null,
          options: question.options ?? [],
          question_type: question.question_type ?? "short_answer",
          difficulty: question.difficulty ?? "medium",
          explanation: question.explanation ?? null
        }))
      );

      if (error) {
        throw new Error(error.message);
      }
    }

    await incrementAiGenerationUsage(user.id);

    return NextResponse.json({ study_pack: studyPack });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Generation failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
