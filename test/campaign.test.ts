import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { campaign, dateAt, queue, stepsFrom } from "../src/campaign/model.ts";
import { transaction, version } from "../src/core.ts";
import { directory, importCsv } from "../src/directory.ts";

const template = {
  name: "First quote",
  day: "0",
  subject: "For {{company}}",
  body: "Hi {{alias}}, let us know.",
};
const steps = new URLSearchParams(template);
steps.append("day", "4");
steps.append("subject", "Still interested?");
steps.append("body", "Thanks, {{alias}}!");
test("day offsets cross leap day and year boundary", () => {
  assert.equal(dateAt("2028-02-27", 2), "2028-02-29");
  assert.equal(dateAt("2027-12-31", 1), "2028-01-01");
});
for (const date of ["2027-02-29", "bad", "2026-11-31", "2027-1-01"])
  test(`invalid date ${date}`, () => assert.throws(() => dateAt(date, 0)));
for (const [k, v] of Object.entries({
  subject: "{{unknown}}",
  body: "contact 1234567890",
  day: "-1",
  address: "desk@invalid",
}))
  test(`reject unsafe template ${k}`, () => {
    const p = new URLSearchParams(template);
    p.set(k === "address" ? "body" : k, v);
    assert.throws(() => stepsFrom(p));
  });
test("offsets increase strictly and each needs copy", () => {
  const p = new URLSearchParams(steps);
  p.set("day", "0");
  assert.throws(() => stepsFrom(p));
  p.append("day", "0");
  assert.throws(() => stepsFrom(p));
  p.set("day", "400");
  assert.throws(() => stepsFrom(p));
});
function setup() {
  const db = new DatabaseSync(":memory:");
  db.exec(directory.schema + campaign.schema);
  importCsv(db, "company,alias\nZone,Team 1\nYard,Buyer 2");
  campaign.actions.cadence(db, steps);
  return db;
}
function enroll(db: DatabaseSync, ...ids: string[]) {
  const p = new URLSearchParams({ cadence: "1", start: "2027-01-01" });
  for (const i of ids) p.append("contact", i);
  return transaction(db, version(db), () => campaign.actions.enroll(db, p));
}
test("group creates ordered, personalized snapshots and review affects one row", () => {
  const db = setup();
  enroll(db, "1", "2");
  const q = queue(db);
  assert.equal(q.length, 4);
  assert.equal(q[0]?.subject, "For Zone");
  assert.equal(q[1]?.body, "Hi Buyer 2, let us know.");
  assert.equal(q[3]?.due, "2027-01-05");
  campaign.actions.review(db, new URLSearchParams({ draft: "1" }));
  assert.equal(queue(db).filter((d) => d.reviewed).length, 1);
});
test("one duplicate rolls back the whole group", () => {
  const db = setup();
  enroll(db, "2");
  assert.throws(() => enroll(db, "1", "2"), /already/);
  assert.equal(queue(db).length, 2);
});
test("empty or invalid selections produce nothing", () => {
  const db = setup();
  assert.throws(() => enroll(db));
  assert.throws(() => enroll(db, "1", "9"));
  assert.equal(queue(db).length, 0);
});
