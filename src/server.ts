import { readFileSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { campaign } from "./campaign/model.ts";
import { previews, templates } from "./campaign/view.ts";
import { type Action, Invalid, transaction, version } from "./core.ts";
import { directory, exportCsv } from "./directory.ts";
import { layout, type Page } from "./layout.ts";
import { companyPage, contactPage } from "./people.ts";
import { pipeline } from "./pipeline/model.ts";
import { board } from "./pipeline/view.ts";
import { open } from "./storage.ts";

type Options = {
  file: string;
  port: number;
  samples?: boolean;
  pipeline?: boolean;
  campaign?: boolean;
  brand?: string;
};
function registry(options: Options) {
  const pages = new Map<string, Page>();
  const actions = new Map<string, Action>();
  function register(handlers: Record<string, Action>) {
    for (const [name, action] of Object.entries(handlers)) actions.set(`/action/${name}`, action);
  }
  if (options.pipeline !== false) {
    pages.set("/pipeline", { name: "Pipeline", render: board });
    register(pipeline.actions);
  }
  pages.set("/contacts", { name: "Contacts", render: contactPage });
  pages.set("/companies", { name: "Companies", render: companyPage });
  register(directory.actions);
  if (options.campaign !== false) {
    pages.set("/templates", { name: "Templates", render: templates });
    pages.set("/queue", { name: "Preview queue", render: previews });
    register(campaign.actions);
  }
  return { pages, actions };
}
const limit = 131072;
async function readForm(req: IncomingMessage) {
  const parts: Buffer[] = [];
  let size = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > limit) {
      req.resume();
      return null;
    }
    parts.push(chunk);
  }
  return new URLSearchParams(Buffer.concat(parts).toString("utf8"));
}
export async function start(opts: Options) {
  const css = readFileSync("public/style.css", "utf8"),
    js = readFileSync("public/app.js", "utf8");
  const db = open(opts.file, opts.samples !== false);
  const { pages, actions } = registry(opts);
  let url = "";
  async function handle(req: IncomingMessage, res: ServerResponse) {
    function reply(status: number, text: string, type = "text/plain") {
      res.writeHead(status, {
        "Content-Type": `${type}; charset=utf-8`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
        "Content-Security-Policy":
          "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
      });
      res.end(text);
    }
    try {
      if (
        `http://${req.headers.host}` !== url ||
        (req.headers.origin && req.headers.origin !== url)
      )
        return reply(403, "Open the local address shown at startup.");
      const target = URL.parse(req.url ?? "/", url);
      if (!target) return reply(400, "Open the local address shown at startup.");
      const path = target.pathname;
      if (req.method === "GET") {
        if (path === "/favicon.ico") return reply(204, "");
        if (path === "/style.css") return reply(200, css, "text/css");
        if (path === "/app.js") return reply(200, js, "text/javascript");
        db.exec("BEGIN");
        try {
          if (path === "/contacts.csv") {
            if (target.searchParams.get("v") !== version(db))
              return reply(409, "Refresh before exporting.");
            res.setHeader("Content-Disposition", 'attachment; filename="contacts.csv"');
            return reply(200, exportCsv(db), "text/csv");
          }
          const current =
            path === "/" ? (opts.pipeline === false ? "/contacts" : "/pipeline") : path;
          const page = pages.get(current);
          if (page)
            return reply(
              200,
              layout(db, pages, current, page, opts.brand || "Small CRM"),
              "text/html",
            );
        } finally {
          db.exec("COMMIT");
        }
      }
      const action = actions.get(path);
      if (req.method !== "POST" || !action) return reply(404, "Not found.");
      if (req.headers.origin !== url) return reply(403, "Use a form in the app.");
      if (req.headers["content-type"]?.split(";")[0] !== "application/x-www-form-urlencoded")
        return reply(415, "Expected form data.");
      if (Number(req.headers["content-length"]) > limit)
        return reply(413, "Form too large. Use a smaller batch.");
      const form = await readForm(req);
      if (!form) return reply(413, "Form too large. Use a smaller batch.");
      const destination = transaction(db, form.get("revision") ?? "", () => action(db, form));
      return reply(200, destination ?? "/");
    } catch (e) {
      if (e instanceof Invalid) return reply(e.message.includes("Refresh") ? 409 : 422, e.message);
      return reply(500, "The workspace is unavailable. Check the database and refresh.");
    }
  }
  const server = createServer({ requestTimeout: 15000 }, handle);
  try {
    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(opts.port, "127.0.0.1", resolve);
    });
  } catch (e) {
    db.close();
    throw e;
  }
  const addr = server.address();
  if (!addr || typeof addr === "string") throw Error("No local address");
  url = `http://127.0.0.1:${addr.port}`;
  return {
    url,
    db,
    close: () =>
      new Promise<void>((resolve) =>
        server.close(() => {
          db.close();
          resolve();
        }),
      ),
  };
}
