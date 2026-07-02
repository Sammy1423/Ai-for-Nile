function requiredEnv(name: string): string {
  const value = process.env[name];

  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
}

export const env = {
  supabaseUrl: requiredEnv("NEXT_PUBLIC_SUPABASE_URL"),
  supabaseAnonKey: requiredEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
  supabaseServiceRoleKey: requiredEnv("SUPABASE_SERVICE_ROLE_KEY"),
  openRouterApiKey: requiredEnv("OPENROUTER_API_KEY"),
  openRouterAppName: process.env.OPENROUTER_APP_NAME ?? "AI Study Platform",
  openRouterSiteUrl: process.env.OPENROUTER_SITE_URL ?? "http://localhost:3000",
  openRouterDefaultModel:
    process.env.OPENROUTER_DEFAULT_MODEL ?? "meta-llama/llama-3.1-8b-instruct:free",
  openRouterStrongModel:
    process.env.OPENROUTER_STRONG_MODEL ?? "anthropic/claude-3.5-haiku"
};
