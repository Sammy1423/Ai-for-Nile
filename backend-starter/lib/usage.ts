import { supabaseAdmin } from "@/lib/supabaseAdmin";

export async function assertCanGenerate(userId: string) {
  const { data, error } = await supabaseAdmin
    .from("usage_limits")
    .select("ai_generations_used, ai_generation_limit, reset_at")
    .eq("user_id", userId)
    .single();

  if (error) {
    throw new Error(`Could not load usage limits: ${error.message}`);
  }

  if (new Date(data.reset_at) <= new Date()) {
    await supabaseAdmin
      .from("usage_limits")
      .update({
        uploads_used: 0,
        ai_generations_used: 0,
        reset_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
      })
      .eq("user_id", userId);

    return;
  }

  if (data.ai_generations_used >= data.ai_generation_limit) {
    throw new Error("AI generation limit reached for this billing period.");
  }
}

export async function incrementAiGenerationUsage(userId: string) {
  const { data, error } = await supabaseAdmin
    .from("usage_limits")
    .select("ai_generations_used")
    .eq("user_id", userId)
    .single();

  if (error) {
    throw new Error(`Could not load usage counter: ${error.message}`);
  }

  const { error: updateError } = await supabaseAdmin
    .from("usage_limits")
    .update({ ai_generations_used: data.ai_generations_used + 1 })
    .eq("user_id", userId);

  if (updateError) {
    throw new Error(`Could not update usage counter: ${updateError.message}`);
  }
}

export async function assertCanUpload(userId: string) {
  const { data, error } = await supabaseAdmin
    .from("usage_limits")
    .select("uploads_used, upload_limit")
    .eq("user_id", userId)
    .single();

  if (error) {
    throw new Error(`Could not load upload usage: ${error.message}`);
  }

  if (data.uploads_used >= data.upload_limit) {
    throw new Error("Upload limit reached for this billing period.");
  }
}

export async function incrementUploadUsage(userId: string) {
  const { data, error } = await supabaseAdmin
    .from("usage_limits")
    .select("uploads_used")
    .eq("user_id", userId)
    .single();

  if (error) {
    throw new Error(`Could not load upload usage: ${error.message}`);
  }

  const { error: updateError } = await supabaseAdmin
    .from("usage_limits")
    .update({ uploads_used: data.uploads_used + 1 })
    .eq("user_id", userId);

  if (updateError) {
    throw new Error(`Could not update upload usage: ${updateError.message}`);
  }
}
