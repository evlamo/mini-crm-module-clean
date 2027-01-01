import { DatabaseSync } from "node:sqlite";
import { campaign, dateAt } from "./campaign/model.ts";
import { type DB, transaction, version } from "./core.ts";
import { addCompany, addContact, directory } from "./directory.ts";
import { pipeline } from "./pipeline/model.ts";

const examples = [
  ["Fern Workshop", "Desk 11", "Counter lighting", 68400, "New"],
  ["Orchard Studio", "Buyer 12", "Display shelving", 120000, "Qualified"],
  ["Canopy Depot", "Team 13", "Loading bay repair", 385000, "Quoted"],
  ["Stone Mill Annex", "Lead 14", "Safety inspection", 42500, "Won"],
  ["Cedar Fixture Lab", "Owner 15", "Shop refresh", 275000, "Lost"],
  ["Drift Supply", "Buyer 16", "Entryway repair", 86550, "New"],
  ["Lakefront Bench", "Desk 17", "Sign installation", 175000, "Quoted"],
  ["Saltbox Sample", "Team 18", "Fixture upgrade", 224000, "Qualified"],
] as const;
function seed(db: DB) {
  const insert = db.prepare("INSERT INTO deals(title,contact_id,amount,stage) VALUES(?,?,?,?)");
  for (const [name, alias, title, amount, stage] of examples) {
    const contact = addContact(db, addCompany(db, name), alias);
    insert.run(title, contact, amount, stage);
  }
  const series = [
    [
      "Quote follow-up",
      "A quote for {{company}}",
      "Hi {{alias}},\n\nHere is the scope we discussed. Would you like to walk through the estimate together?",
      "Would a different start date help?",
      "Hi {{alias}},\n\nWe can split the work into two visits if that fits your schedule better.",
    ],
    [
      "After the visit",
      "How did the visit go?",
      "Hi {{alias}}, is everything working as expected?",
      "Maintenance at {{company}}",
      "Would you like a checklist for the next inspection?",
    ],
  ] as const;
  for (const [name, subject, body, next, more] of series) {
    const p = new URLSearchParams({ name, day: "0", subject, body });
    p.append("day", "4");
    p.append("subject", next);
    p.append("body", more);
    campaign.actions.cadence(db, p);
  }
  const today = new Date().toISOString().slice(0, 10);
  const p = new URLSearchParams({ cadence: "1", contact: "3", start: today });
  p.append("contact", "7");
  campaign.actions.enroll(db, p);
  campaign.actions.enroll(
    db,
    new URLSearchParams({ cadence: "2", contact: "4", start: dateAt(today, 1) }),
  );
}
export function open(file: string, samples: boolean) {
  const db = new DatabaseSync(file);
  try {
    db.exec("PRAGMA foreign_keys=ON; PRAGMA busy_timeout=2000;");
    db.exec(directory.schema + pipeline.schema + campaign.schema);
    if (db.prepare("PRAGMA user_version").get()?.user_version === 0)
      transaction(db, version(db), () => {
        if (samples) seed(db);
        db.exec("PRAGMA user_version=1");
      });
    return db;
  } catch (e) {
    db.close();
    throw e;
  }
}
