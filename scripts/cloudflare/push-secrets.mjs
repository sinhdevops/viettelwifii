#!/usr/bin/env node
// Sends only the four server keys from .env.local to the `viettelwifii`
// Worker as encrypted secrets. Never prints their values.
// Usage: node scripts/cloudflare/push-secrets.mjs [--check]
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";

const root = resolve(
  dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")),
  "../..",
);
const names = [
  "SUPABASE_URL",
  "SUPABASE_SECRET_KEY",
  "TELEGRAM_BOT_TOKEN",
  "TELEGRAM_CHAT_ID",
];
const env = {};
for (const line of readFileSync(join(root, ".env.local"), "utf8").split(
  /\r?\n/,
)) {
  const match = line.match(/^([A-Z_0-9]+)=(.*)$/);
  if (match && names.includes(match[1]))
    env[match[1]] = match[2].trim().replace(/^(["'])(.*)\1$/, "$2");
}
const missing = names.filter((name) => !env[name]);
if (missing.length) {
  console.error("Thieu trong .env.local:", missing.join(", "));
  process.exit(1);
}
if (process.argv.includes("--check")) {
  console.log("Du 4 khoa, san sang nap:", names.join(", "));
  process.exit(0);
}
const result = spawnSync("npx wrangler secret bulk", {
  cwd: root,
  shell: true,
  input: JSON.stringify(env),
  stdio: ["pipe", "inherit", "inherit"],
  env: { ...process.env, WRANGLER_HIDE_BANNER: "true" },
});
process.exit(result.status ?? 1);
