import dotenv from "dotenv";

dotenv.config();

const requiredEnv = [
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
  "GOOGLE_REDIRECT_URI",
] as const;

for (const key of requiredEnv) {
  if (!process.env[key]) {
    throw new Error(`Missing required env var: ${key}`);
  }
}

export const config = {
  smtpHost: process.env.SMTP_HOST ?? "0.0.0.0",
  smtpPort: Number(process.env.SMTP_PORT ?? 2525),
  dbPath: process.env.DB_PATH ?? "./data/relay.sqlite",
  googleClientId: process.env.GOOGLE_CLIENT_ID as string,
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
  googleRedirectUri: process.env.GOOGLE_REDIRECT_URI as string,
};
