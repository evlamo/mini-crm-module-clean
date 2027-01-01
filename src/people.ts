import { type DB, escapeHtml as h, version } from "./core.ts";
import { companies, contacts } from "./directory.ts";
import { dialog, empty, search, title } from "./layout.ts";
export function companyPage(db: DB) {
  const rows = companies(db);
  return (
    title(
      "Companies",
      `${rows.length} in the directory`,
      dialog(
        "company",
        "Add company",
        '<label>Company name<input name="name" maxlength="60" placeholder="Example Workshop" required></label><small>Use a made-up name without numbers.</small>',
        "Save company",
      ),
    ) +
    search("companies") +
    `<section class="list">${rows.map((c) => `<article data-row><strong>${h(c.name)}</strong><span>${c.size} ${c.size === 1 ? "contact" : "contacts"}</span></article>`).join("") || empty("Add a fictional company to get started.")}</section>`
  );
}
export function contactPage(db: DB) {
  const rows = contacts(db);
  const firms = companies(db);
  const add = firms.length
    ? dialog(
        "contact",
        "Add contact",
        `<label>Company<select name="company">${firms.map((c) => `<option value="${c.id}">${h(c.name)}</option>`).join("")}</select></label><label>Role alias<input name="alias" placeholder="Buyer 7" maxlength="10" required></label><small>Buyer, Desk, Lead, Owner or Team, then a space and a number from 1 to 9999. No names or addresses.</small>`,
        "Save contact",
      )
    : '<a href="/companies">Add a company first</a>';
  return (
    title("Contacts", `${rows.length} role aliases`, add) +
    `<div class="tools">${search("contacts")}<div class="buttons">${dialog("import", "Import CSV", '<label>CSV file<input type="file" accept=".csv,text/csv" required></label><p>Use the header <code>company,alias</code> and up to 500 fictional rows. Leave the alias empty for a company only. Example: <code>Example Works,Buyer 45</code>. Existing aliases stop the whole import.</p>', "Import contacts", true)}<a href="/contacts.csv?v=${version(db)}" download>Export CSV</a></div></div><section class="list">${rows.map((c) => `<article data-row><strong>${h(c.alias)}</strong><span>${h(c.company)}</span></article>`).join("") || empty("Add a contact or import a CSV file.")}</section>`
  );
}
