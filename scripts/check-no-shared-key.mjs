// Run: node scripts/check-no-shared-key.mjs [built folder | --src-only]   (npm run build runs it first)
// The web page must hold no server key and no end song code (removed 2026-12-14: the end song
// belongs to the Songbook app). Scans src, and the built folder when it exists (default dist).
// The old key is not written here, only its SHA-256, so this file cannot leak it.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const OLD_KEY_SHA256 = "5a04cc76f66adae7da98ef8018532bb361c144ee0329cfcb887762c04a2cd93b";
const OLD_KEY_LENGTH = 33;
const TEXT = /\.(js|jsx|mjs|css|html|json|webmanifest|map)$/;
const walk = (dir) => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? walk(p) : TEXT.test(f) ? [p] : [];
});
const sha = (s) => createHash("sha256").update(s).digest("hex");

const problems = [];
const scan = (dir, { code }) => {
  for (const file of walk(dir)) {
    const text = readFileSync(file, "utf8");
    if (code && !file.includes("songsources") && !file.endsWith("library.json")) {
      if (/\bend[ _-]?song/i.test(text)) problems.push(file + ": end song code is back");
      if (/["'`]Authorization["'`]|Bearer /.test(text)) problems.push(file + ": sends an Authorization header (the page must hold no key)");
      if (/songbook\/endsong/.test(text)) problems.push(file + ": calls the old end song address");
    }
    for (const token of text.match(/[A-Za-z0-9_-]{20,}/g) || []) {
      for (let i = 0; i + OLD_KEY_LENGTH <= token.length; i++) {
        if (sha(token.slice(i, i + OLD_KEY_LENGTH)) === OLD_KEY_SHA256) { problems.push(file + ": holds the old shared key"); break; }
      }
    }
  }
};
scan("src", { code: true });
// "--src-only" is what the build uses: an old built folder must not stop a new build.
const built = process.argv[2] === "--src-only" ? "" : process.argv[2] || "dist";
if (built && existsSync(built)) scan(built, { code: true });

if (problems.length) { console.log(problems.join("\n")); console.log("FAILED: " + problems.length + " problem(s)"); process.exit(1); }
console.log("ok  no shared key and no end song code in src" + (built && existsSync(built) ? " or " + built : ""));
