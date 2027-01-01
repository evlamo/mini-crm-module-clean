import assert from "node:assert/strict";
import { test } from "node:test";
import { queue } from "../src/campaign/model.ts";
import { version } from "../src/core.ts";
import { contacts } from "../src/directory.ts";
import { start } from "../src/server.ts";

for (const pipeline of [true, false])
  for (const campaign of [true, false])
    test(`empty workspace, custom title, pipeline ${pipeline}, campaigns ${campaign}`, async (t) => {
      const a = await start({
        file: ":memory:",
        port: 0,
        samples: false,
        brand: "Sample & Workshop",
        pipeline,
        campaign,
      });
      t.after(() => a.close());
      assert.equal(contacts(a.db).length, 0);
      assert.equal(queue(a.db).length, 0);
      for (const [path, enabled] of Object.entries({
        "/": true,
        "/contacts": true,
        "/companies": true,
        "/pipeline": pipeline,
        "/queue": campaign,
        "/templates": campaign,
      })) {
        const response = await fetch(a.url + path);
        assert.equal(response.status, enabled ? 200 : 404);
        if (!enabled) continue;
        const html = await response.text();
        assert.match(html, /Sample &amp; Workshop/);
        assert.doesNotMatch(html, /Small CRM/);
        assert.equal(html.includes('href="/pipeline"'), pipeline);
        assert.equal(html.includes('href="/queue"'), campaign);
      }
    });
test("simultaneous saves at one revision cannot both write", async (t) => {
  const a = await start({ file: ":memory:", port: 0, samples: false });
  t.after(() => a.close());
  const revision = version(a.db);
  const responses = await Promise.all(
    ["Desk 1", "Desk 2"].map((alias) =>
      fetch(`${a.url}/action/import`, {
        method: "POST",
        headers: { origin: a.url },
        body: new URLSearchParams({ revision, csv: `company,alias\nExample,${alias}` }),
      }),
    ),
  );
  assert.deepEqual(responses.map((r) => r.status).sort(), [200, 409]);
  assert.equal(contacts(a.db).length, 1);
});
test("bad imports return a record number without storing the preceding record", async (t) => {
  const a = await start({ file: ":memory:", port: 0, samples: false });
  t.after(() => a.close());
  const revision = version(a.db);
  const response = await fetch(`${a.url}/action/import`, {
    method: "POST",
    headers: { origin: a.url },
    body: new URLSearchParams({ revision, csv: "company,alias\nExample,Buyer 9\nSample,Invalid" }),
  });
  assert.equal(response.status, 422);
  assert.match(await response.text(), /Record 2/);
  assert.equal(version(a.db), revision);
  assert.equal(contacts(a.db).length, 0);
});
