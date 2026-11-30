#!/usr/bin/env node
// Put a Rive web runtime in public/runtime/ for the editor.
//
//   node scripts/fetch-runtime.mjs               latest riv-runtime-kit release (SIGNATURE=none build)
//   node scripts/fetch-runtime.mjs --npm         the official @rive-app/canvas from node_modules
//   node scripts/fetch-runtime.mjs --if-missing  do nothing if a runtime is already there
//
// Writes public/runtime/source.json describing what was installed (shown in the UI).
// Set GITHUB_TOKEN to avoid GitHub's anonymous API rate limit.
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const KIT = "philippe-alfaiate/riv-runtime-kit";
const root = fileURLToPath(new URL("..", import.meta.url));
const dest = `${root}public/runtime`;
const args = new Set(process.argv.slice(2));

if (args.has("--if-missing") && existsSync(`${dest}/rive.js`)) process.exit(0);

rmSync(dest, { recursive: true, force: true });
mkdirSync(dest, { recursive: true });

if (args.has("--npm")) {
  const pkg = `${root}node_modules/@rive-app/canvas`;
  if (!existsSync(`${pkg}/rive.js`)) throw new Error("node_modules/@rive-app/canvas missing: run yarn install");
  cpSync(pkg, dest, { recursive: true });
  const version = JSON.parse(readFileSync(`${pkg}/package.json`, "utf8")).version;
  writeFileSync(`${dest}/source.json`, JSON.stringify({ source: "npm", name: "@rive-app/canvas", version, signature: "rive" }, null, 2) + "\n");
  console.log(`runtime: official @rive-app/canvas ${version}`);
} else {
  const headers = { "User-Agent": "riv-forge", Accept: "application/vnd.github+json" };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const res = await fetch(`https://api.github.com/repos/${KIT}/releases/latest`, { headers });
  if (!res.ok) throw new Error(`no ${KIT} release found (${res.status}); use --npm for the official runtime`);
  const release = await res.json();
  const asset = release.assets.find((a) => /^rive-canvas-none-.*\.tgz$/.test(a.name));
  if (!asset) throw new Error(`release ${release.tag_name} has no rive-canvas-none-*.tgz asset`);
  const tgz = await fetch(asset.browser_download_url, { headers: { "User-Agent": "riv-forge" } });
  if (!tgz.ok) throw new Error(`download failed: ${tgz.status}`);
  const file = `${dest}/runtime.tgz`;
  writeFileSync(file, Buffer.from(await tgz.arrayBuffer()));
  execFileSync("tar", ["-xzf", file, "-C", dest, "--strip-components=1"]);
  rmSync(file);
  if (!existsSync(`${dest}/rive.js`) || !existsSync(`${dest}/rive.wasm`)) throw new Error("the release archive has no rive.js / rive.wasm");
  const fork = JSON.parse(readFileSync(`${dest}/fork.json`, "utf8"));
  writeFileSync(
    `${dest}/source.json`,
    JSON.stringify(
      { source: "riv-runtime-kit", release: release.tag_name, url: release.html_url, name: asset.name, version: fork.upstream, signature: fork.signature },
      null,
      2,
    ) + "\n",
  );
  console.log(`runtime: ${KIT} ${release.tag_name} (${fork.upstream}, signature ${fork.signature})`);
}
