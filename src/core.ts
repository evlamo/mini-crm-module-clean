import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
export type DB = DatabaseSync;
export type Action = (db: DB, input: URLSearchParams) => string | undefined;
export class Invalid extends Error {}
export function check(ok: unknown, message: string): asserts ok {
  if (!ok) throw new Invalid(message);
}
export function version(db: DB) {
  return String(db.prepare("SELECT revision FROM workspace").get()?.revision);
}
export function transaction<T>(db: DB, expected: string, fn: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    check(version(db) === expected, "This workspace changed. Refresh before trying again.");
    const result = fn();
    db.prepare("UPDATE workspace SET revision=?").run(randomUUID());
    db.exec("COMMIT");
    return result;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
export function label(raw: string | null) {
  const text = raw?.trim() ?? "";
  check(
    /^[A-Za-z][A-Za-z ,.'&-]{0,59}$/.test(text),
    "Use a fictional label starting with a letter, up to 60 characters. No numbers or addresses.",
  );
  return text;
}
export function id(raw: string | null) {
  check(raw && /^[1-9]\d{0,8}$/.test(raw), "Choose a record.");
  return Number(raw);
}
export function escapeHtml(value: unknown) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
