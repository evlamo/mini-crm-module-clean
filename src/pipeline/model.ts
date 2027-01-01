import { check, type DB, id, label } from "../core.ts";
export const stages = ["New", "Qualified", "Quoted", "Won", "Lost"] as const;
export function cents(value: string | null) {
  check(
    value && /^\d{1,7}(\.\d{1,2})?$/.test(value),
    "Enter a positive dollar amount below 10 million with up to two decimal places.",
  );
  const [whole, part = ""] = value.split(".");
  const total = Number(whole) * 100 + Number(part.padEnd(2, "0"));
  check(total > 0, "Amount must be positive.");
  return total;
}
type Deal = {
  id: number;
  title: string;
  alias: string;
  company: string;
  stage: string;
  amount: number;
};
export function deals(db: DB) {
  return db
    .prepare(
      `SELECT d.id,d.title,d.stage,d.amount,c.alias,b.name AS company FROM deals d JOIN contacts c ON c.id=d.contact_id JOIN companies b ON b.id=c.company_id ORDER BY d.id DESC`,
    )
    .all() as Deal[];
}
export function closed(stage: string) {
  return stage === "Won" || stage === "Lost";
}
export function total(rows: Deal[]) {
  return rows.reduce((sum, d) => sum + d.amount, 0);
}
export function openTotal(rows: Deal[]) {
  return total(rows.filter((d) => !closed(d.stage)));
}
export const pipeline = {
  schema: `CREATE TABLE IF NOT EXISTS deals(id INTEGER PRIMARY KEY,title TEXT NOT NULL,contact_id INTEGER NOT NULL REFERENCES contacts(id),amount INTEGER NOT NULL CHECK(amount>0),stage TEXT NOT NULL DEFAULT 'New' CHECK(stage IN ('New','Qualified','Quoted','Won','Lost'))) STRICT;`,
  actions: {
    deal(db: DB, p: URLSearchParams) {
      const contact = id(p.get("contact"));
      check(
        db.prepare("SELECT 1 FROM contacts WHERE id=?").get(contact),
        "Choose an existing contact.",
      );
      db.prepare("INSERT INTO deals(title,contact_id,amount) VALUES(?,?,?)").run(
        label(p.get("title")),
        contact,
        cents(p.get("amount")),
      );
      return "/pipeline";
    },
    move(db: DB, p: URLSearchParams) {
      const stage = stages.find((s) => s === p.get("stage"));
      check(stage, "Choose a stage.");
      const result = db
        .prepare("UPDATE deals SET stage=? WHERE id=? AND stage NOT IN ('Won','Lost') AND stage<>?")
        .run(stage, id(p.get("deal")), stage);
      check(result.changes, "That deal is missing, closed or already in this stage.");
      return "/pipeline";
    },
  },
};
