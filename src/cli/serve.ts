/** Servidor estático mínimo para ver o site localmente: / → site/, /data/ → data/. */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, resolve } from "node:path";

const root = process.cwd();
const port = Number(process.env.PORT ?? 8080);
const types: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
};

function resolvePath(urlPath: string): string | null {
  const clean = normalize(decodeURIComponent(urlPath.split("?")[0] ?? "/"));
  const [base, rel] = clean.startsWith("/data/") ? [resolve(root, "data"), clean.slice(6)] : [resolve(root, "site"), clean.slice(1)];
  const file = join(base, rel || "index.html");
  return file.startsWith(base) ? file : null;
}

createServer(async (req, res) => {
  const file = resolvePath(req.url ?? "/");
  if (!file) return void res.writeHead(400).end();
  try {
    const body = await readFile(file);
    res.writeHead(200, { "content-type": types[extname(file)] ?? "application/octet-stream" }).end(body);
  } catch {
    res.writeHead(404).end("not found");
  }
}).listen(port, () => console.log(`http://localhost:${port}`));
