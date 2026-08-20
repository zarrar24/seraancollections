import { neon, type NeonQueryFunction } from "@neondatabase/serverless";

let sqlClient: NeonQueryFunction<false, false> | null = null;

export function getDatabaseUrl() {
  const databaseUrl =
    process.env.DATABASE_URL ??
    process.env.STORAGE_URL ??
    process.env.POSTGRES_URL;

  if (!databaseUrl) {
    throw new Error("The website database is not configured for this deployment.");
  }

  return databaseUrl;
}

export function isDatabaseConfigured() {
  return Boolean(
    process.env.DATABASE_URL ??
    process.env.STORAGE_URL ??
    process.env.POSTGRES_URL,
  );
}

export function getSql() {
  if (!sqlClient) {
    sqlClient = neon(getDatabaseUrl());
  }

  return sqlClient;
}
