import assert from "node:assert/strict";
import { test } from "node:test";
import { chromium } from "playwright";
import { start } from "../src/server.ts";

for (const width of [1280, 390])
  test(`Chromium ${width}: directory to deal to follow-up, CSV and clean console`, async (t) => {
    const app = await start({ file: ":memory:", port: 0 });
    t.after(() => app.close());
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage({
      viewport: { width, height: 850 },
      isMobile: width < 500,
      hasTouch: width < 500,
      colorScheme: "light",
    });
    page.setDefaultTimeout(4500);
    const issues: string[] = [];
    page.on("pageerror", (e) => issues.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") issues.push(m.text());
    });
    page.on("request", (r) => {
      if (!r.url().startsWith(`${app.url}/`)) issues.push("Non-local request");
    });
    page.on("response", (r) => {
      if (!r.ok() && r.status() >= 400) issues.push(String(r.status()));
    });
    const click = async (name: string) => page.getByRole("button", { name, exact: true }).click();
    const field = (name: string) =>
      ["Company", "Contact", "Template"].includes(name)
        ? page.getByRole("combobox", { name, exact: true })
        : page.getByLabel(name, { exact: true });
    const visible = async (text: string) =>
      page.getByText(text, { exact: true }).filter({ visible: true }).first().waitFor();
    const fits = async () =>
      assert.ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        page.url(),
      );
    const tab = async (name: string) => {
      await page.getByRole("link", { name, exact: true }).click();
      await fits();
    };
    await page.goto(app.url);
    await visible("Pipeline");
    await fits();
    const out = process.env.CAPTURES;
    if (out) {
      await page.screenshot({ path: `${out}/board-${width}.png`, fullPage: true });
      if (width === 1280) {
        await page.emulateMedia({ colorScheme: "dark" });
        for (const w of [1024, 1280]) {
          await page.setViewportSize({ width: w, height: 850 });
          await fits();
          await page.screenshot({ path: `${out}/dark-${w}.png`, fullPage: true });
        }
        await page.emulateMedia({ colorScheme: "light" });
      }
    }
    await tab("Companies");
    await click("Add company");
    await field("Company name").fill("Paper Grove Demo");
    await click("Save company");
    await visible("Paper Grove Demo");
    await tab("Contacts");
    await click("Add contact");
    await field("Company").selectOption({ label: "Paper Grove Demo" });
    await field("Role alias").fill("Buyer 98");
    await click("Save contact");
    await visible("Buyer 98");
    await field("Find contacts").fill("98");
    await visible("Paper Grove Demo");
    await fits();
    await tab("Pipeline");
    await click("Add deal");
    await field("Deal name").fill("Window repair");
    await field("Contact").selectOption({ label: "Buyer 98 · Paper Grove Demo" });
    await field("Amount in dollars").fill("45.07");
    await click("Save deal");
    await visible("Window repair");
    const card = page.locator("article").filter({ hasText: "Window repair" });
    await card.locator("select").selectOption("Quoted");
    await card.getByRole("button", { name: "Move" }).click();
    await page.locator('[data-stage="Quoted"]').getByText("Window repair").waitFor();
    await page.reload();
    await visible("$45.07");
    await tab("Templates");
    await click("New template");
    await field("Template name").fill("Repair plan");
    await field("Subject").fill("Next steps for {{company}}");
    await field("Message").fill("Hello {{alias}}!");
    await click("Add step");
    await page.getByLabel("Day offset").last().fill("3");
    await page.getByLabel("Subject").last().fill("Checking in");
    await page.getByLabel("Message").last().fill("Any questions?");
    await click("Save template");
    await visible("Repair plan");
    await tab("Preview queue");
    await click("Create previews");
    await field("Template").selectOption({ label: "Repair plan" });
    await page.getByRole("checkbox", { name: /Buyer 98/ }).check();
    await click("Build previews");
    const item = page.locator("details").filter({ hasText: "Next steps for Paper Grove Demo" });
    await item.locator("summary").click();
    await visible("Hello Buyer 98!");
    await fits();
    if (out) await page.screenshot({ path: `${out}/queue-${width}.png`, fullPage: true });
    await item.getByRole("button", { name: "Mark reviewed" }).click();
    await visible("Reviewed");
    await tab("Contacts");
    await click("Import CSV");
    await field("CSV file").setInputFiles({
      name: "sample.csv",
      mimeType: "text/csv",
      buffer: Buffer.from("company,alias\nSample Row,Lead 88"),
    });
    await click("Import contacts");
    await visible("Lead 88");
    const download = page.waitForEvent("download");
    await page.getByRole("link", { name: "Export CSV" }).click();
    const file = await download;
    assert.equal((await file).suggestedFilename(), "contacts.csv");
    assert.deepEqual(issues, []);
    t.diagnostic("0 console errors, 0 page errors, 0 off-origin requests");
  });
