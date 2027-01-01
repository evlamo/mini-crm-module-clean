import { mkdirSync } from "node:fs";
import { start } from "./server.ts";

const env = process.env;
mkdirSync("data", { recursive: true, mode: 0o700 });
const app = await start({
  file: "data/workspace.sqlite",
  port: Number(env.PORT ?? 4368),
  samples: env.SAMPLES !== "off",
  pipeline: env.PIPELINE !== "off",
  campaign: env.CAMPAIGNS !== "off",
  brand: env.BRAND,
});
console.info(`Open ${app.url} (fictional data only). Press Ctrl+C to stop.`);
process.once("SIGINT", () => app.close());
process.once("SIGTERM", () => app.close());
