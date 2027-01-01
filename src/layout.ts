import { type DB, escapeHtml as h, version } from "./core.ts";
export type Page = { name: string; render: (db: DB) => string };
export function layout(db: DB, pages: Map<string, Page>, path: string, page: Page, brand: string) {
  const links = [...pages]
    .map(
      ([href, item]) =>
        `<a href="${href}" ${path === href ? 'aria-current="page"' : ""}>${item.name}</a>`,
    )
    .join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${page.name} | ${h(brand)}</title><link rel="stylesheet" href="/style.css"><script defer src="/app.js"></script></head><body data-revision="${version(db)}"><a class="skip" href="#main">Skip to content</a><header><div class="bar"><strong>${h(brand)}</strong><nav aria-label="Workspace">${links}</nav><span class="local">Local only</span></div></header><main id="main">${page.render(db)}</main><footer>Use fictional data only. Email previews never leave this device.</footer></body></html>`;
}
export function title(name: string, info: string, action: string) {
  return `<div class="heading"><div><h1>${name}</h1><p>${info}</p></div>${action}</div>`;
}
export function dialog(
  action: string,
  name: string,
  fields: string,
  save: string,
  secondary = false,
) {
  return `<button type="button" data-open="${action}" aria-label="${name}" class="${secondary ? "secondary" : "primary"}">${name}</button><dialog id="${action}" aria-labelledby="${action}-title"><form method="post" action="/action/${action}"><h2 id="${action}-title">${name}</h2>${fields}<p role="alert"></p><div class="buttons"><button type="button" class="secondary" data-close>Cancel</button><button>${save}</button></div></form></dialog>`;
}
export function empty(text: string) {
  return `<p class="empty">${text}</p>`;
}
export function search(name: string) {
  return `<label class="search"><input type="search" aria-label="Find ${name}" placeholder="Find ${name}"></label><p hidden id="none">No matches. Try another search.</p>`;
}
