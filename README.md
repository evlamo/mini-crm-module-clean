# Small CRM

A local sales workspace for a small service shop to rehearse a deal, plan follow-ups and review personalized email drafts without contacting anyone.

![The deal board with fictional projects and open totals](docs/board.png)

## Try it

Use a recent Node.js 24 release (24.15 or newer) with npm. In a fresh copy, open a terminal in the project folder and run:

```sh
npm ci && npm start
```

Open the loopback address printed in the terminal on that computer (port 4368 by default). Keep the terminal open. Stop with Ctrl+C.

Installation needs the package registry. Once installed, the app runs offline. No account, API key, mail server or separate database is needed.

1. In **Pipeline**, move an open deal to **Quoted**. Its amount changes columns but stays in the open total.
2. In **Preview queue**, select **Create previews**, choose **Quote follow-up**, check **Buyer 16** and select **Build previews**. Use the default date on a fresh workspace.
3. Open a subject to see the company and alias filled in. **Mark reviewed** moves the draft below pending work. It never sends anything.

See the [walkthrough and CSV example](docs/guide.md) and [settings, storage and troubleshooting](docs/reference.md).

## What is included

- Searchable companies and role aliases. CSV import and export cover the contact directory.
- A five-stage deal board with amounts stored in cents. Won and lost deals are final.
- Reusable templates with one to six steps, group previews, UTC dates and review status.
- Local SQLite storage. The board and follow-ups can be switched off independently without erasing records.

## Privacy and limits

**Fictional data only.** The sample workspace has no personal records. Contacts use role aliases, not names, phone numbers or inboxes. There is no SMTP, delivery job, telemetry or cloud sync. Free text cannot reliably detect personal information. Never paste customer data. The database and CSV downloads are plain local files. See [Security](SECURITY.md).

This is a single-user demo, not a team CRM. No logins, edit history, record removal, live inbox, real delivery or professional audit. No real-user trials yet. For shared customer records, permissions or integrated accounting, evaluate a maintained business suite such as Odoo, ERPNext or Dolibarr instead.

## Common questions

**Why do my changes survive a refresh?** They are stored in `data/workspace.sqlite`, not in browser storage. Samples are created once. Use `SAMPLES=off npm start` on a fresh copy to start empty.

**Does a due date trigger an email?** No. It only changes a label when you load the queue. The program has no sending mechanism.

**How do I check a copy?** After `npm ci`, run:

```sh
npx playwright install chromium
npm run check
```

This runs formatting and lint checks, a strict TypeScript build, Node unit and integration tests, and Playwright against temporary loopback servers at desktop and mobile widths. Browser installation is only needed for tests. See [Contributing](CONTRIBUTING.md) and [changes](CHANGELOG.md).

## License

[MIT](LICENSE). Dependency licenses and purposes are in the [reference](docs/reference.md#dependencies).
