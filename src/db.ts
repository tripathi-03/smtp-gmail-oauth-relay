import path from "path";
import fs from "fs";
import sqlite3 from "sqlite3";
import { open, Database } from "sqlite";
import { config } from "./config";

let dbInstance: Database<sqlite3.Database, sqlite3.Statement> | null = null;

async function ensureDbDirectory(): Promise<void> {
  const dir = path.dirname(config.dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

export async function getDb(): Promise<
  Database<sqlite3.Database, sqlite3.Statement>
> {
  if (dbInstance) {
    return dbInstance;
  }

  await ensureDbDirectory();

  dbInstance = await open({
    filename: config.dbPath,
    driver: sqlite3.Database,
  });

  await dbInstance.exec(`
    CREATE TABLE IF NOT EXISTS sender_tokens (
      email TEXT PRIMARY KEY,
      refresh_token TEXT NOT NULL,
      access_token TEXT,
      expiry_date INTEGER,
      updated_at INTEGER NOT NULL
    );
  `);

  return dbInstance;
}

export async function upsertRefreshToken(
  email: string,
  refreshToken: string
): Promise<void> {
  const db = await getDb();
  const now = Date.now();
  await db.run(
    `
    INSERT INTO sender_tokens (email, refresh_token, updated_at)
    VALUES (?, ?, ?)
    ON CONFLICT(email) DO UPDATE SET
      refresh_token = excluded.refresh_token,
      updated_at = excluded.updated_at
  `,
    email,
    refreshToken,
    now
  );
}

export async function getSenderToken(
  email: string
): Promise<
  | {
      email: string;
      refresh_token: string;
      access_token: string | null;
      expiry_date: number | null;
    }
  | undefined
> {
  const db = await getDb();
  return db.get(
    `SELECT email, refresh_token, access_token, expiry_date FROM sender_tokens WHERE email = ?`,
    email
  );
}

export async function updateAccessToken(
  email: string,
  accessToken: string,
  expiryDate: number | undefined
): Promise<void> {
  const db = await getDb();
  const now = Date.now();
  await db.run(
    `
    UPDATE sender_tokens
    SET access_token = ?, expiry_date = ?, updated_at = ?
    WHERE email = ?
  `,
    accessToken,
    expiryDate ?? null,
    now,
    email
  );
}
