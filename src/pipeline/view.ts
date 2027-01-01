import { type DB, escapeHtml as h } from "../core.ts";
import { contacts } from "../directory.ts";
import { dialog, empty, title } from "../layout.ts";
import { closed, deals, openTotal, stages, total } from "./model.ts";

const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
function money(cents: number) {
  return dollars.format(cents / 100);
}
export function board(db: DB) {
  const rows = deals(db);
  const people = contacts(db);
  const add = people.length
    ? dialog(
        "deal",
        "Add deal",
        `<label>Deal name<input name="title" maxlength="60" placeholder="Roof inspection" required></label><label>Contact<select name="contact">${people.map((c) => `<option value="${c.id}">${h(c.alias)} · ${h(c.company)}</option>`).join("")}</select></label><label>Amount in dollars<input name="amount" inputmode="decimal" placeholder="0.00" required></label>`,
        "Save deal",
      )
    : '<a href="/contacts">Add a contact first</a>';
  const lanes = stages
    .map((stage, i) => {
      const group = rows.filter((d) => d.stage === stage);
      const cards = group
        .map(
          (d) =>
            `<article><small>${h(d.company)}</small><h3>${h(d.title)}</h3><b>${money(d.amount)}</b><p>${h(d.alias)}</p>${
              closed(stage)
                ? "<small>Closed</small>"
                : `<form method="post" action="/action/move"><input type="hidden" name="deal" value="${d.id}"><div class="move"><select aria-label="Next stage for ${h(d.title)}" name="stage">${stages
                    .filter((s) => s !== stage)
                    .map((s) => `<option ${s === stages[i + 1] ? "selected" : ""}>${s}</option>`)
                    .join(
                      "",
                    )}</select><button class="secondary">Move</button></div><p role="alert"></p></form>`
            }</article>`,
        )
        .join("");
      return `<section data-stage="${stage}"><div class="lane"><h2>${stage} <span>${group.length}</span></h2><p>${money(total(group))}</p></div>${cards || empty("No deals here yet.")}</section>`;
    })
    .join("");
  return (
    title(
      "Pipeline",
      `<strong>${money(openTotal(rows))}</strong> across ${rows.filter((d) => !closed(d.stage)).length} open deals`,
      add,
    ) +
    `<div class="board">${lanes}</div><p class="note">Won and lost deals are closed. Their amounts stay out of the open total.</p>`
  );
}
