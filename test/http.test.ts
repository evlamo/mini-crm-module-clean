import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { queue } from "../src/campaign/model.ts";
import { version } from "../src/core.ts";
import { contacts } from "../src/directory.ts";
import { start } from "../src/server.ts";

async function local(t: TestContext, options = {}) {
  const app = await start({ file: ":memory:", port: 0, ...options });
  t.after(() => app.close());
  return app;
}
test("loopback, synthetic directory and working tabs", async (t) => {
  const { url, db } = await local(t);
  assert.match(url, /^http:\/\/127\.0\.0\.1:/);
  assert.ok(contacts(db).length >= 6);
  assert.ok(queue(db).length);
  for (const path of [
    "/",
    "/contacts",
    "/companies",
    "/pipeline",
    "/templates",
    "/queue",
    "/style.css",
    "/app.js",
  ]) {
    const r = await fetch(url + path);
    assert.equal(r.status, 200);
    assert.match(r.headers.get("content-security-policy") ?? "", /default-src 'self'/);
    assert.doesNotMatch(await r.text(), /mailto:|smtp:/i);
  }
});
test("switches remove navigation and handlers without discarding stored data", async (t) => {
  const { url } = await local(t, { pipeline: false, campaign: false });
  const html = await (await fetch(url)).text();
  assert.doesNotMatch(html, /href="\/(pipeline|queue|templates)"/);
  for (const path of ["/pipeline", "/queue", "/templates", "/send"])
    assert.equal((await fetch(url + path)).status, 404);
  for (const path of ["/action/deal", "/action/enroll", "/action/send"])
    assert.equal((await post(url, path, {})).status, 404);
});
function post(url: string, path: string, data: Record<string, string>, origin = url) {
  return fetch(url + path, {
    method: "POST",
    headers: { origin },
    body: new URLSearchParams(data),
  });
}
test("bad origin, oversized body, wrong format and stale revision are refused", async (t) => {
  const { url, db } = await local(t);
  const data = { name: "Fresh Sample", revision: version(db) };
  const path = "/action/company";
  assert.equal((await post(url, path, data, "null")).status, 403);
  assert.equal((await post(url, path, { ...data, name: "x".repeat(140000) })).status, 413);
  assert.equal(
    (await fetch(url + path, { method: "POST", headers: { origin: url }, body: "bad" })).status,
    415,
  );
  assert.equal((await post(url, path, data)).status, 200);
  assert.equal((await post(url, path, { ...data, name: "Other" })).status, 409);
  assert.equal((await fetch(`${url}/contacts.csv?v=${data.revision}`)).status, 409);
  const csv = await fetch(`${url}/contacts.csv?v=${version(db)}`);
  assert.match(await csv.text(), /^company,alias/);
  assert.match(csv.headers.get("content-disposition") ?? "", /attachment/);
});
test("an address that cannot be read is not reported as a database failure", async (t) => {
  const { url } = await local(t);
  const r = await fetch(`${url}//`);
  assert.equal(r.status, 400);
  assert.equal(await r.text(), "Open the local address shown at startup.");
  assert.equal((await fetch(url)).status, 200);
});
test("file persists across restart and seed is not replayed", async (t) => {
  const file = join(mkdtempSync(join(tmpdir(), "mini-crm-")), "test.sqlite");
  const a = await start({ file, port: 0 });
  const before = contacts(a.db).length;
  const count = queue(a.db).length;
  try {
    assert.equal(
      (
        await post(a.url, "/action/import", {
          revision: version(a.db),
          csv: "company,alias\nDemo Sample,Owner 9999",
        })
      ).status,
      200,
    );
  } finally {
    await a.close();
  }
  const b = await local(t, { file });
  assert.equal(contacts(b.db).length, before + 1);
  assert.equal(queue(b.db).length, count);
});
