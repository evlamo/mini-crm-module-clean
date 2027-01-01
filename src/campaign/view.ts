import { type DB, escapeHtml as h } from "../core.ts";
import { contacts } from "../directory.ts";
import { dialog, empty, title } from "../layout.ts";
import { cadences, queue } from "./model.ts";

const step = `<fieldset><legend>Step 1</legend><label>Day offset<input name="day" value="0" type="number" min="0" max="365" required></label><label>Subject<input name="subject" maxlength="100" required></label><label>Message<textarea name="body" maxlength="1000" required></textarea></label></fieldset>`;
export function templates(db: DB) {
  const add = dialog(
    "cadence",
    "New template",
    `<label>Template name<input name="name" maxlength="60" required></label><small>Day 0 is the start date. Use increasing days, up to day 365. Insert {{alias}} or {{company}} in the subject or message.</small><div id="steps">${step}</div><template>${step}</template><div class="buttons"><button type="button" class="secondary" id="more">Add step</button><button type="button" class="secondary" id="less" hidden>Remove last step</button></div>`,
    "Save template",
  );
  return (
    title("Templates", "Reusable follow-up schedules for the preview queue.", add) +
    `<div class="library">${
      cadences(db)
        .map(
          (c) =>
            `<article><h2>${h(c.name)}</h2><ol>${c.steps.map((s) => `<li><small>Day ${s.day}</small><h3>${h(s.subject)}</h3><p class="copy">${h(s.body)}</p></li>`).join("")}</ol></article>`,
        )
        .join("") || empty("Create a template to plan your first follow-up.")
    }</div>`
  );
}
export function previews(db: DB) {
  const rows = queue(db);
  const people = contacts(db);
  const options = cadences(db);
  const today = new Date().toISOString().slice(0, 10);
  const add = !options.length
    ? '<a href="/templates">Create a template first</a>'
    : !people.length
      ? '<a href="/contacts">Add a contact first</a>'
      : dialog(
          "enroll",
          "Create previews",
          `<label>Template<select name="cadence">${options.map((c) => `<option value="${c.id}">${h(c.name)}</option>`).join("")}</select></label><label>Start date (UTC)<input type="date" name="start" value="${today}" required></label><fieldset class="choices"><legend>Contacts</legend>${people.map((c) => `<label><input type="checkbox" name="contact" value="${c.id}">${h(c.alias)} · ${h(c.company)}</label>`).join("")}</fieldset><small>Each contact gets one local preview per step. No email is sent.</small>`,
          "Build previews",
        );
  const pending = rows.filter((d) => !d.reviewed);
  const due = pending.filter((d) => d.due <= today).length;
  return (
    title(
      "Preview queue",
      `${due} due for review · ${pending.length} unreviewed · No email will be sent`,
      add,
    ) +
    `<div class="list">${rows.map((d) => `<details><summary><time datetime="${d.due}">${d.due}</time><span>${h(d.alias)}</span><strong>${h(d.subject)}</strong><span class="badge">${d.reviewed ? "Reviewed" : d.due <= today ? "Due" : "Upcoming"}</span></summary><div class="letter"><small>To: ${h(d.alias)} at ${h(d.company)} · ${h(d.name)}</small><h3>${h(d.subject)}</h3><p class="copy">${h(d.body)}</p>${d.reviewed ? "" : `<form method="post" action="/action/review"><input type="hidden" name="draft" value="${d.id}"><button>Mark reviewed</button><p role="alert"></p></form>`}</div></details>`).join("") || empty("Build previews to review each message here.")}</div>`
  );
}
