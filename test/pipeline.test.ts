import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { addCompany, addContact, directory } from "../src/directory.ts";
import { cents, deals, openTotal, pipeline } from "../src/pipeline/model.ts";

test("decimal dollars become exact cents", () => {
  assert.equal(cents("19.99"), 1999);
  assert.equal(cents("0.1"), 10);
  assert.equal(cents("108"), 10800);
});
for (const s of ["1.234", "-12", "1e4", "0", "", "10000000", "7x"])
  test(`reject amount ${JSON.stringify(s)}`, () => assert.throws(() => cents(s)));
function board() {
  const db = new DatabaseSync(":memory:");
  db.exec(directory.schema + pipeline.schema);
  addContact(db, addCompany(db, "Sample"), "Desk 1");
  return db;
}
const deal = { title: "Fit out", contact: "1", amount: "17.01" };
test("moving a deal retains its contact and closed deals cannot move again", () => {
  const db = board();
  pipeline.actions.deal(db, new URLSearchParams(deal));
  const move = (stage: string) =>
    pipeline.actions.move(db, new URLSearchParams({ stage, deal: "1" }));
  move("Quoted");
  assert.equal(openTotal(deals(db)), 1701);
  assert.equal(deals(db)[0]?.alias, "Desk 1");
  move("Won");
  assert.equal(openTotal(deals(db)), 0);
  assert.throws(() => move("New"), /closed/);
  assert.equal(deals(db)[0]?.stage, "Won");
});
test("unknown contact, stage and missing deal rejected", () => {
  const db = board();
  assert.throws(() => pipeline.actions.deal(db, new URLSearchParams({ ...deal, contact: "2" })));
  for (const stage of ["Other", "Lost"])
    assert.throws(() => pipeline.actions.move(db, new URLSearchParams({ deal: "1", stage })));
});
