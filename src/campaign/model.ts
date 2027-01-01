import { check, type DB, id, label } from "../core.ts";
import { contacts } from "../directory.ts";

const schema = `CREATE TABLE IF NOT EXISTS cadences(id INTEGER PRIMARY KEY,name TEXT COLLATE NOCASE UNIQUE NOT NULL,steps TEXT NOT NULL) STRICT;
CREATE TABLE IF NOT EXISTS drafts(id INTEGER PRIMARY KEY,contact_id INTEGER NOT NULL REFERENCES contacts(id),cadence_id INTEGER NOT NULL REFERENCES cadences(id),start TEXT NOT NULL,due TEXT NOT NULL,subject TEXT NOT NULL,body TEXT NOT NULL,reviewed INTEGER NOT NULL DEFAULT 0,UNIQUE(contact_id,cadence_id,start,due)) STRICT;`;
type Step = { day: number; subject: string; body: string };
type Draft = {
  id: number;
  alias: string;
  company: string;
  name: string;
  due: string;
  subject: string;
  body: string;
  reviewed: number;
};
export function dateAt(start: string, offset: number) {
  const date = new Date(`${start}T00:00:00Z`);
  check(
    /^20\d\d-\d\d-\d\d$/.test(start) &&
      Number.isFinite(date.valueOf()) &&
      date.toISOString().slice(0, 10) === start,
    "Choose a valid start date from 2000 through 2099.",
  );
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}
function copy(raw: string | undefined, max: number) {
  const text = raw?.trim() ?? "";
  const plain = text.replace(/\{\{(alias|company)\}\}/g, "");
  check(
    text.length &&
      text.length <= max &&
      !/[{}@\p{Cc}]/u.test(plain.replaceAll("\n", "").replaceAll("\r", "")) &&
      !/\d{5}/.test(plain.replace(/\D/g, "")),
    "Use sample copy only, no addresses or phone numbers. Only {{alias}} and {{company}} are supported.",
  );
  return text;
}
export function stepsFrom(p: URLSearchParams): Step[] {
  const days = p.getAll("day"),
    subjects = p.getAll("subject"),
    bodies = p.getAll("body");
  check(
    days.length > 0 &&
      days.length <= 6 &&
      subjects.length === days.length &&
      bodies.length === days.length,
    "Add one to six complete steps.",
  );
  return days.map((s, i) => {
    const day = Number(s);
    check(
      /^\d{1,3}$/.test(s) && day <= 365 && (i === 0 || day > Number(days[i - 1])),
      "Days must increase from one step to the next, between 0 and 365.",
    );
    const subject = copy(subjects[i], 100);
    check(!/[\r\n]/.test(subject), "Use one line for the subject.");
    return { day, subject, body: copy(bodies[i], 1000) };
  });
}
export function cadences(db: DB) {
  return db
    .prepare("SELECT * FROM cadences ORDER BY id DESC")
    .all()
    .map((r) => ({
      id: Number(r.id),
      name: String(r.name),
      steps: JSON.parse(String(r.steps)) as Step[],
    }));
}
export function queue(db: DB) {
  return db
    .prepare(
      `SELECT d.id,c.alias,b.name AS company,t.name,d.due,d.subject,d.body,d.reviewed FROM drafts d JOIN contacts c ON c.id=d.contact_id JOIN companies b ON b.id=c.company_id JOIN cadences t ON t.id=d.cadence_id ORDER BY d.reviewed,d.due,d.id`,
    )
    .all() as Draft[];
}
function cadence(db: DB, p: URLSearchParams) {
  const name = label(p.get("name"));
  check(
    !db.prepare("SELECT 1 FROM cadences WHERE name=?").get(name),
    "Choose a different template name.",
  );
  db.prepare("INSERT INTO cadences(name,steps) VALUES(?,?)").run(
    name,
    JSON.stringify(stepsFrom(p)),
  );
  return "/templates";
}
function enroll(db: DB, p: URLSearchParams) {
  const template = cadences(db).find((t) => t.id === id(p.get("cadence")));
  check(template, "Choose a template.");
  const chosen = p.getAll("contact").map(id);
  check(chosen.length && chosen.length <= 100, "Choose 1 to 100 contacts.");
  const start = p.get("start") ?? "";
  const people = contacts(db);
  const insert = db.prepare(
    "INSERT INTO drafts(contact_id,cadence_id,start,due,subject,body) VALUES(?,?,?,?,?,?)",
  );
  for (const key of chosen) {
    const person = people.find((c) => c.id === key);
    check(person, "Contact not found.");
    check(
      !db
        .prepare("SELECT 1 FROM drafts WHERE contact_id=? AND cadence_id=? AND start=?")
        .get(key, template.id, start),
      "A selected contact already has this series for that date. No previews added.",
    );
    const merge = (s: string) =>
      s.replaceAll("{{alias}}", person.alias).replaceAll("{{company}}", () => person.company);
    for (const step of template.steps)
      insert.run(
        key,
        template.id,
        start,
        dateAt(start, step.day),
        merge(step.subject),
        merge(step.body),
      );
  }
  return "/queue";
}
function review(db: DB, p: URLSearchParams) {
  check(
    db.prepare("UPDATE drafts SET reviewed=1 WHERE id=? AND reviewed=0").run(id(p.get("draft")))
      .changes,
    "Preview missing or already reviewed.",
  );
  return "/queue";
}
export const campaign = { schema, actions: { cadence, enroll, review } };
