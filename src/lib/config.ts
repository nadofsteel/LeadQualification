import path from "node:path";

function list(value: string | undefined, fallback: string): string[] {
  return (value ?? fallback)
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

const dataDir = path.resolve(/*turbopackIgnore: true*/ process.env.DATA_DIR ?? "./data");

export const config = {
  /** Emails that can edit every recording. */
  adminEmails: list(process.env.ADMIN_EMAILS, "ronald@formsteel.co.nz"),
  /** If set, only accounts on these email domains may sign in. */
  allowedEmailDomains: list(process.env.ALLOWED_EMAIL_DOMAINS, ""),
  dataDir,
  databasePath: path.join(dataDir, "app.db"),
  uploadDir: path.join(dataDir, "uploads"),
  maxUploadBytes: Number(process.env.MAX_UPLOAD_MB ?? 200) * 1024 * 1024,
  /** Dev-only email sign-in, for trying the app before Entra ID is set up. */
  devLogin:
    process.env.NODE_ENV === "development" && process.env.DEV_LOGIN === "true",
  /** Dev-only fake transcription and summary, for trying the app without API keys. */
  mockAi: process.env.NODE_ENV !== "production" && process.env.MOCK_AI === "true",
  azureSpeech: {
    key: process.env.AZURE_SPEECH_KEY ?? "",
    region: process.env.AZURE_SPEECH_REGION ?? "",
    endpoint: process.env.AZURE_SPEECH_ENDPOINT ?? "",
    locales: list(process.env.AZURE_SPEECH_LOCALES, "en-AU"),
    maxSpeakers: Number(process.env.AZURE_SPEECH_MAX_SPEAKERS ?? 4),
  },
  claudeModel: process.env.CLAUDE_MODEL ?? "claude-opus-5-5",
};
