import { NextRequest, NextResponse } from "next/server";
import { extractTextFromUpload } from "@/lib/textExtraction";
import { assertCanUpload, incrementUploadUsage } from "@/lib/usage";
import { getUserFromAuthHeader, supabaseAdmin } from "@/lib/supabaseAdmin";

export async function POST(request: NextRequest) {
  try {
    const user = await getUserFromAuthHeader(request.headers.get("authorization"));

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const form = await request.formData();
    const file = form.get("file");
    const title = form.get("title");
    const courseId = form.get("course_id");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Missing file" }, { status: 400 });
    }

    if (typeof title !== "string" || !title.trim()) {
      return NextResponse.json({ error: "Missing title" }, { status: 400 });
    }

    await assertCanUpload(user.id);

    const { data: note, error: noteError } = await supabaseAdmin
      .from("notes")
      .insert({
        user_id: user.id,
        course_id: typeof courseId === "string" && courseId ? courseId : null,
        title: title.trim(),
        file_type: file.type || "application/octet-stream",
        file_size_bytes: file.size,
        status: "processing"
      })
      .select("*")
      .single();

    if (noteError) {
      throw new Error(noteError.message);
    }

    const filePath = `${user.id}/${note.id}/${file.name}`;
    const bytes = await file.arrayBuffer();

    const { error: uploadError } = await supabaseAdmin.storage
      .from("lecture-notes")
      .upload(filePath, bytes, {
        contentType: file.type || "application/octet-stream",
        upsert: false
      });

    if (uploadError) {
      throw new Error(uploadError.message);
    }

    const extractedText = await extractTextFromUpload(file);

    const { data: updatedNote, error: updateError } = await supabaseAdmin
      .from("notes")
      .update({
        file_path: filePath,
        extracted_text: extractedText,
        status: "completed"
      })
      .eq("id", note.id)
      .eq("user_id", user.id)
      .select("*")
      .single();

    if (updateError) {
      throw new Error(updateError.message);
    }

    await incrementUploadUsage(user.id);

    return NextResponse.json({ note: updatedNote });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Upload failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
