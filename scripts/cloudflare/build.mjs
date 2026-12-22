#!/usr/bin/env node
/**
 * Static build of the site for Cloudflare Workers, written to dist-cloudflare/.
 *
 * The app source stays Vercel-ready: this script copies the tracked files to
 * .cf-build/, applies the few static-export changes there, builds, and copies
 * the result out. The lead API is not exported; cloudflare/worker.ts serves it.
 *
 * Usage: node scripts/cloudflare/build.mjs   (then: npx wrangler deploy)
 */
import { execFileSync, spawnSync } from "node:child_process";
import {
  appendFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";

const root = resolve(
  dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")),
  "../..",
);
const work = join(root, ".cf-build");
const dist = join(root, "dist-cloudflare");

function step(message) {
  console.log(`\n[cloudflare-build] ${message}`);
}

/** Replace exactly; fail loudly if the source changed shape. */
function patch(file, from, to) {
  const path = join(work, file);
  const text = readFileSync(path, "utf8").replace(/\r\n/g, "\n");
  if (!text.includes(from))
    throw new Error(`Patch target not found in ${file}: ${from.slice(0, 60)}`);
  writeFileSync(path, text.replace(from, to));
}

step("copying tracked files to .cf-build");
rmSync(work, { recursive: true, force: true });
mkdirSync(work, { recursive: true });
const files = execFileSync("git", ["ls-files", "-z"], {
  cwd: root,
  encoding: "utf8",
})
  .split("\0")
  .filter(Boolean);
for (const file of files) {
  const from = join(root, file);
  if (!existsSync(from)) continue; // deleted in the working tree
  const to = join(work, file);
  mkdirSync(dirname(to), { recursive: true });
  cpSync(from, to);
}
symlinkSync(join(root, "node_modules"), join(work, "node_modules"), "junction");

step("applying static-export changes");
// Pages become static HTML; images are served as files (already optimized).
patch(
  "next.config.ts",
  "  reactStrictMode: true,",
  '  reactStrictMode: true,\n  output: "export",\n  images: { unoptimized: true },',
);
// headers() is unsupported with output: export; the same headers ship in _headers.
const config = readFileSync(join(work, "next.config.ts"), "utf8");
const headersStart = config.indexOf("  async headers() {");
const headersEnd = config.indexOf("\n};", headersStart);
if (headersStart < 0 || headersEnd < 0)
  throw new Error("headers() block not found in next.config.ts");
writeFileSync(
  join(work, "next.config.ts"),
  config.slice(0, headersStart) + config.slice(headersEnd + 1),
);
// Cache Components needs a server; a static export renders everything at build time.
patch("next.config.ts", "  cacheComponents: true,\n", "");
patch("next.config.ts", "  partialPrefetching: true,\n", "");
// Server-only parts: the Worker serves /api; unknown paths get the static 404.
rmSync(join(work, "src/app/api"), { recursive: true, force: true });
rmSync(join(work, "src/proxy.ts"), { force: true });
// The streaming fallback would flash "Đang tải nội dung…" before static HTML.
rmSync(join(work, "src/app/loading.tsx"), { force: true });
rmSync(join(work, "tests"), { recursive: true, force: true });
for (const file of [
  "robots.ts",
  "sitemap.ts",
  "manifest.ts",
  "opengraph-image.tsx",
])
  appendFileSync(
    join(work, "src/app", file),
    '\nexport const dynamic = "force-static";\n',
  );
for (const file of [
  "src/app/goi-cuoc-viettel/[code]/page.tsx",
  "src/app/goi-cuoc-viettel/tra-sau/[code]/page.tsx",
  "src/app/internet/[code]/page.tsx",
  "src/app/tin-tuc/[slug]/page.tsx",
])
  patch(
    file,
    "export const instant = false;",
    "export const dynamicParams = false;",
  );

step("building");
const env = { ...process.env, NEXT_TELEMETRY_DISABLED: "1" };
env.NEXT_PUBLIC_SITE_URL ||= "https://viettelwifii.vn";
// Local builds: reuse the public client values from .env.local (CI sets them
// as build variables). The site URL above always wins over .env.local.
const localEnv = join(root, ".env.local");
if (existsSync(localEnv))
  for (const line of readFileSync(localEnv, "utf8").split(/\r?\n/)) {
    const match = line.match(/^(NEXT_PUBLIC_[A-Z0-9_]+)=(.*)$/);
    if (match && match[1] !== "NEXT_PUBLIC_SITE_URL" && !env[match[1]])
      env[match[1]] = match[2].trim().replace(/^(["'])(.*)\1$/, "$2");
  }
const build = spawnSync("npx", ["next", "build", "--webpack"], {
  cwd: work,
  env,
  stdio: "inherit",
  shell: process.platform === "win32",
});
if (build.status !== 0) process.exit(build.status ?? 1);

step("writing dist-cloudflare");
rmSync(dist, { recursive: true, force: true });
renameSync(join(work, "out"), dist);
// Some platforms write `__next.a/b/__PAGE__.txt` where the client requests
// `__next.a.b.__PAGE__.txt`. Flatten those folders to the requested names.
const filesUnder = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? filesUnder(join(dir, entry.name))
      : [join(dir, entry.name)],
  );
let flattened = 0;
const flatten = (dir) => {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name === "_next") continue;
    const path = join(dir, entry.name);
    if (!entry.name.startsWith("__next.")) {
      flatten(path);
      continue;
    }
    for (const file of filesUnder(path)) {
      const target = join(
        dir,
        `${entry.name}.${relative(path, file).split(sep).join(".")}`,
      );
      if (existsSync(target)) throw new Error(`Flatten collision: ${target}`);
      renameSync(file, target);
      flattened++;
    }
    rmSync(path, { recursive: true });
  }
};
flatten(dist);
writeFileSync(
  join(dist, "_headers"),
  `/*
  X-Content-Type-Options: nosniff
  X-Frame-Options: SAMEORIGIN
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=()
  Content-Security-Policy: object-src 'none'; base-uri 'self'; frame-ancestors 'self'

/_next/static/*
  Cache-Control: public, max-age=31536000, immutable

/opengraph-image
  Content-Type: image/png
`,
);
rmSync(work, { recursive: true, force: true });
const pages = filesUnder(dist).filter((file) => file.endsWith(".html")).length;
step(
  `done: ${pages} HTML pages, ${flattened} prefetch files renamed -> dist-cloudflare`,
);
