import { parse } from "csv-parse/sync";
import { check, type DB, Invalid, id, label } from "./core.ts";

const schema = `CREATE TABLE IF NOT EXISTS workspace(revision TEXT NOT NULL);
INSERT INTO workspace SELECT lower(hex(randomblob(16))) WHERE NOT EXISTS (SELECT 1 FROM workspace);
CREATE TABLE IF NOT EXISTS companies(id INTEGER PRIMARY KEY,name TEXT NOT NULL COLLATE NOCASE UNIQUE) STRICT;
CREATE TABLE IF NOT EXISTS contacts(id INTEGER PRIMARY KEY, company_id INTEGER NOT NULL REFERENCES companies(id),alias TEXT NOT NULL COLLATE NOCASE UNIQUE) STRICT;`;
export function contacts(db: DB) {
  return db
    .prepare(
      `SELECT c.id,c.alias,b.name AS company FROM contacts c JOIN companies b ON b.id=c.company_id ORDER BY c.alias`,
    )
    .all() as { id: number; alias: string; company: string }[];
}
export function companies(db: DB) {
  return db
    .prepare(
      `SELECT b.id,b.name,count(c.id) AS size FROM companies b LEFT JOIN contacts c ON c.company_id=b.id GROUP BY b.id ORDER BY b.name`,
    )
    .all() as { id: number; name: string; size: number }[];
}
export function addCompany(db: DB, raw: string | null) {
  const name = label(raw);
  check(!db.prepare("SELECT 1 FROM companies WHERE name=?").get(name), "Company already exists.");
  return Number(db.prepare("INSERT INTO companies(name) VALUES(?)").run(name).lastInsertRowid);
}
export function addContact(db: DB, companyId: number, raw: string | null) {
  const alias = raw?.trim() ?? "";
  check(
    /^(Buyer|Desk|Lead|Owner|Team) [1-9]\d{0,3}$/.test(alias),
    "Use a role and number, like Buyer 7, Desk 2, Lead 8, Owner 3 or Team 5.",
  );
  check(
    db.prepare("SELECT 1 FROM companies WHERE id=?").get(companyId),
    "Choose an existing company.",
  );
  check(
    !db.prepare("SELECT 1 FROM contacts WHERE alias=?").get(alias),
    "Alias already in use. Choose another number.",
  );
  return Number(
    db.prepare("INSERT INTO contacts(company_id,alias) VALUES(?,?)").run(companyId, alias)
      .lastInsertRowid,
  );
}
export function exportCsv(db: DB) {
  const rows = db
    .prepare(`SELECT b.name AS company, coalesce(c.alias,'') AS alias
    FROM companies b LEFT JOIN contacts c ON c.company_id=b.id
    ORDER BY c.alias, b.name`)
    .all();
  return ["company,alias", ...rows.map((c) => `"${c.company}","${c.alias}"`), ""].join("\r\n");
}
export function importCsv(db: DB, csv: string) {
  let rows: string[][];
  try {
    rows = parse(csv, { bom: true, skip_empty_lines: true, max_record_size: 256 });
  } catch {
    throw new Invalid("Invalid CSV. Check quotes and column counts.");
  }
  const header = rows.shift();
  check(
    header?.length === 2 && header[0] === "company" && header[1] === "alias",
    "Expected header: company,alias",
  );
  check(rows.length && rows.length <= 500, "Import 1 to 500 rows at a time.");
  for (const [i, row] of rows.entries()) {
    try {
      const name = label(row[0] ?? null);
      const existing = db.prepare("SELECT id FROM companies WHERE name=?").get(name);
      const company = existing ? Number(existing.id) : addCompany(db, name);
      if (row[1] !== "") addContact(db, company, row[1] ?? null);
    } catch (e) {
      if (e instanceof Invalid) throw new Invalid(`Record ${i + 1}: ${e.message}`);
      throw e;
    }
  }
}
export const directory = {
  schema,
  actions: {
    company(db: DB, p: URLSearchParams) {
      addCompany(db, p.get("name"));
      return "/companies";
    },
    contact(db: DB, p: URLSearchParams) {
      addContact(db, id(p.get("company")), p.get("alias"));
      return "/contacts";
    },
    import(db: DB, p: URLSearchParams) {
      importCsv(db, p.get("csv") ?? "");
      return "/contacts";
    },
  },
};
