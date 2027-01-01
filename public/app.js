for (const button of document.querySelectorAll("[data-open]")) {
  button.addEventListener("click", () => document.getElementById(button.dataset.open).showModal());
}
for (const button of document.querySelectorAll("[data-close]"))
  button.addEventListener("click", () => button.closest("dialog").close());
const search = document.querySelector("input[type=search]");
search?.addEventListener("input", () => {
  const rows = document.querySelectorAll("[data-row]");
  for (const row of rows)
    row.hidden = !row.textContent.toLowerCase().includes(search.value.trim().toLowerCase());
  document.getElementById("none").hidden =
    !rows.length || Boolean(document.querySelector("[data-row]:not([hidden])"));
});
const steps = document.getElementById("steps"),
  more = document.getElementById("more"),
  less = document.getElementById("less");
function controls() {
  less.hidden = steps.childElementCount === 1;
  more.hidden = steps.childElementCount >= 6;
}
more?.addEventListener("click", () => {
  const item = document.querySelector("template").content.cloneNode(true);
  item.querySelector("legend").textContent = `Step ${steps.childElementCount + 1}`;
  const day = item.querySelector("input");
  day.value = Number(steps.lastElementChild.querySelector("input").value) + 3;
  steps.append(item);
  controls();
  day.focus();
});
less?.addEventListener("click", () => {
  if (steps.childElementCount > 1) steps.lastElementChild.remove();
  controls();
  more.focus();
});
for (const form of document.forms) {
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (form.ariaBusy === "true") return;
    const error = form.querySelector("[role=alert]");
    error.textContent = "";
    form.ariaBusy = "true";
    try {
      const data = new URLSearchParams(new FormData(form));
      data.set("revision", document.body.dataset.revision);
      const file = form.querySelector("input[type=file]")?.files[0];
      if (file) {
        if (file.size > 65536) {
          error.textContent = "Use a CSV file of 64 KiB or less.";
          return;
        }
        data.set("csv", await file.text());
      }
      if (
        ["Won", "Lost"].includes(data.get("stage")) &&
        !window.confirm(`Close this deal as ${data.get("stage")}? This cannot be undone.`)
      )
        return;
      const response = await fetch(form.action, {
        method: "POST",
        body: data,
        signal: AbortSignal.timeout(10000),
      });
      const text = await response.text();
      if (!response.ok) {
        error.textContent = text;
        return;
      }
      window.location.assign(text);
    } catch {
      error.textContent = "Could not confirm the change. Refresh to check before trying again.";
    } finally {
      form.ariaBusy = "false";
    }
  });
}
window.addEventListener("pageshow", (e) => {
  if (e.persisted) window.location.reload();
});
