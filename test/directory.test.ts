import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { transaction, version } from "../src/core.ts";
import { contacts, directory, exportCsv, importCsv } from "../src/directory.ts";

for (const [scenario, csv] of Object.entries({
  duplicate: "company,alias\nTest,Desk 1\nOther,Desk 1",
  badHeader: "name,alias\nTest,Desk 1",
  malformed: 'company,alias\n"Example,Desk 1',
  formula: "company,alias\n=Value,Desk 1",
  address: "company,alias\nTest,Desk@invalid",
  empty: "company,alias\n",
  extra: "company,alias\nTest,Desk 1,x",
  oversize: `company,alias\n${"Demo,Desk 1\n".repeat(501)}`,
}))
  test(`atomic CSV refusal: ${scenario}`, () => {
    const db = setup();
    const before = version(db);
    assert.throws(() => transaction(db, before, () => importCsv(db, csv)));
    assert.equal(version(db), before);
    assert.equal(contacts(db).length, 0);
    assert.equal(db.prepare("select count(*) as n from companies").get()?.n, 0);
  });
test("a second tab cannot write a stale version", () => {
  const db = setup();
  const rev = version(db);
  transaction(db, rev, () => importCsv(db, "company,alias\nDemo,Buyer 2"));
  assert.throws(
    () => transaction(db, rev, () => importCsv(db, "company,alias\nDemo,Buyer 3")),
    /Refresh/,
  );
  assert.equal(contacts(db).length, 1);
});
test("directory round-trip keeps companies without contacts", () => {
  const db = setup();
  const copy = setup();
  directory.actions.company(db, new URLSearchParams({ name: "Blank Workshop" }));
  importCsv(db, "company,alias\nSample House,Team 6");
  const csv = exportCsv(db);
  assert.match(csv, /"Blank Workshop",""/);
  importCsv(copy, csv);
  assert.equal(exportCsv(copy), csv);
  assert.equal(contacts(copy).length, 1);
  assert.equal(copy.prepare("SELECT count(*) AS n FROM companies").get()?.n, 2);
});
function setup() {
  const db = new DatabaseSync(":memory:");
  db.exec(directory.schema);
  return db;
}
test("quoted CSV imports linked roles and exports in a stable format", () => {
  const db = setup();
  const csv = 'company,alias\r\n"Demo, South","Buyer 1"\r\n"Demo, South","Desk 2"\r\n';
  transaction(db, version(db), () => importCsv(db, `\uFEFF${csv}`));
  assert.equal(exportCsv(db), csv);
  assert.equal(contacts(db).length, 2);
  assert.equal(db.prepare("select count(*) as n from companies").get()?.n, 1);
});
