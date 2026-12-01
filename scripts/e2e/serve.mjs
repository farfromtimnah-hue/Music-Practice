// A small static file server for the browser tests and for looking at a build.
// It serves one folder under a base path, answers byte range requests (films
// need them), and can be pointed at another folder while running (to test an update).
// Run: node scripts/e2e/serve.mjs <folder> <port> [base]     e.g. node scripts/e2e/serve.mjs dist 4180 /Music-Practice/
import { createServer } from "node:http";
import { createReadStream, existsSync, statSync } from "node:fs";
import { extname, join, normalize, resolve } from "node:path";

const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".webmanifest": "application/manifest+json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml",
  ".woff2": "font/woff2", ".mp4": "video/mp4", ".wav": "audio/wav",
};

export function serve(folder, port, base = "/Music-Practice/") {
  const state = { root: resolve(folder), blocked: () => false, log: [] };
  const server = createServer((req, res) => {
    const path = decodeURIComponent(req.url.split("?")[0]);
    state.log.push(req.method + " " + path + (req.headers.range ? " [" + req.headers.range + "]" : ""));
    if (state.blocked(path)) { res.writeHead(503); res.end("blocked by the test"); return; }
    if (!path.startsWith(base)) { res.writeHead(404); res.end("Not found"); return; }
    let rel = normalize(path.slice(base.length)).replace(/^(\.\.[/\\])+/, "");
    if (rel === "." || rel === "" || rel.endsWith("/")) rel = join(rel, "index.html");
    const file = join(state.root, rel);
    if (!file.startsWith(state.root) || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404); res.end("Not found"); return; }
    const size = statSync(file).size;
    const head = { "Content-Type": TYPES[extname(file)] || "application/octet-stream", "Accept-Ranges": "bytes", "Cache-Control": "no-cache" };
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || "");
    if (m) {
      const start = m[1] ? Number(m[1]) : size - Number(m[2]);
      const end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
      if (start >= size || start > end) { res.writeHead(416, { "Content-Range": `bytes */${size}` }); res.end(); return; }
      res.writeHead(206, { ...head, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": end - start + 1 });
      createReadStream(file, { start, end }).pipe(res);
      return;
    }
    res.writeHead(200, { ...head, "Content-Length": size });
    createReadStream(file).pipe(res);
  });
  return new Promise((ok) => server.listen(port, "127.0.0.1", () => ok({ server, state, url: `http://localhost:${port}${base}` })));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [folder = "dist", port = "4180", base = "/Music-Practice/"] = process.argv.slice(2);
  const s = await serve(folder, Number(port), base);
  console.log(`Serving ${folder} at ${s.url}`);
}
