# Contributing

Use Node 24.15 or later in the 24 series. Run `npm ci`, then `npx playwright install chromium`. Run `npm run check` from the root. To apply safe formatting and import fixes, run `npx biome check --write src test public`.

Start with a failing behavior test. Keep SQL parameters bound, cents integral, and HTML values escaped. Register optional pages and writes together in `src/server.ts`. Test with the module disabled, an empty database and sample data. Use temporary databases or `:memory:` in tests. Never add a delivery adapter, real records, credentials, external assets or tracking.

For a change to the interface, include desktop and phone screenshots using fictional records. Describe what you tried and any checks you could not run. See [Security](SECURITY.md) for private reports.
