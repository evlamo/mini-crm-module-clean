# Reference

## Settings

Run commands from the project root. The examples use a macOS or Linux shell. Stop the app with Ctrl+C before restarting it. The settings apply to that run only.

| Example | Effect |
| --- | --- |
| `PORT=4379 npm start` | Changes the port from 4368. Always use the printed loopback address. |
| `BRAND='Workshop Demo' npm start` | Changes the name in the header and browser title. Use a fictional name. |
| `PIPELINE=off npm start` | Hides the deal board and disables its routes. Contacts becomes the home screen. |
| `CAMPAIGNS=off npm start` | Disables templates, previews and their write routes. |
| `SAMPLES=off npm start` | Leaves a new database empty. Does not reset an existing one. |

Settings can be combined. Both optional modules share the directory. A switch controls access through this app, not what is stored in the file. The first start normally builds a small fictional service business pipeline, two templates and drafts dated relative to that day. Dates do not shift on later runs.

## Rules

- Company, deal and template labels: 1 to 60 characters, starting with an English letter. Use letters, spaces, commas, periods, apostrophes, ampersands and hyphens. Company and template names must be unique within their lists, ignoring case.
- Contact: a unique `Buyer`, `Desk`, `Lead`, `Owner` or `Team` alias followed by one space and a number from 1 to 9999. Every contact belongs to one company. Contacts and companies can be added and searched, not edited or removed.
- CSV: exact `company,alias` header, UTF-8, optional byte order mark, comma delimiter, 1 to 500 rows per import. The file picker accepts up to 64 KiB. The server caps encoded forms at 128 KiB. Split large exports into batches and repeat the header. Imports are all or nothing. A blank alias represents a company without a contact. Export covers the directory, not the entire workspace.
- Deals: enter positive US dollars below ten million with at most two decimal places. New, Qualified and Quoted deals are open and can move in either direction. Won and Lost are final.
- Templates: each step needs a one-line subject (100 characters) and message (1,000 characters). Use only <code>&#123;&#123;company&#125;&#125;</code> and <code>&#123;&#123;alias&#125;&#125;</code> for substitutions. No at signs or five or more digits per field. The copy is plain text, not HTML. Save a new template with a new name for a different sequence.
- Queue: choose 1 to 100 aliases, a start date from 2000 through 2099 and a template. Steps use strictly increasing offsets from 0 through 365 days. Review dates are calculated in UTC, including weekends. A contact, template and start date can be combined only once. Pending messages come first, earliest first. Reviewed messages remain readable. No background worker runs.

## Data and backups

Stop the server. Copy `data/workspace.sqlite` to a safe location outside the checkout. To restore without replacing another workspace, start with a fresh checkout, install dependencies, create its `data` directory and copy the backup there as `workspace.sqlite` **before** starting. Close old browser tabs and check the counts and an open deal after starting. Do not copy an active database or commit a backup.

## How the pieces connect

`src/main.ts` reads settings. `src/server.ts` registers pages and actions together, checks the host and form origin and serves only local assets. `src/storage.ts` opens SQLite and seeds a new file once. `src/directory.ts` owns the companies and contacts. `src/pipeline` and `src/campaign` each pair a model with its view. Both refer to contact IDs. Deals do not automatically enroll contacts. Each draft stores the rendered subject and body when created.

`src/core.ts` checks the page revision inside a SQLite write transaction. Every accepted change rotates that revision. Reusing a stale form or export link is refused. `public/app.js` handles dialogs, search, file reading and form submission. `public/style.css` holds shared light and dark colors. There are no remote scripts or fonts.

## Troubleshooting

- **Port in use:** choose another `PORT`. Do not stop other services.
- **Cannot load TypeScript or SQLite:** check `node -v` and use a recent Node 24. Run `npm ci` from a fresh checkout. Start at the repository root, not inside `src`.
- **Workspace changed:** another tab saved first. Note your unsaved entries, reload and check the current record before resubmitting. If a download fails, refresh Contacts and try again.
- **No previews:** add a company, contact and template first. Check that campaigns are enabled. If the combination already exists, open the original previews instead.
- **Tests cannot launch Chromium:** run `npx playwright install chromium` with the locked dependencies installed. The mobile check uses Chromium emulation, not a physical phone.

## Dependencies

The only runtime package is `csv-parse` (MIT) for quoted CSV. Node supplies HTTP and SQLite. Development uses TypeScript (Apache-2.0), Node and Undici types (MIT), Playwright and Playwright Core (Apache-2.0), and Biome with its platform binary (MIT or Apache-2.0). Versions are pinned in `package-lock.json`. No browser binary is distributed here.
