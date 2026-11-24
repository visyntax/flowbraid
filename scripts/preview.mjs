import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import { dirname, extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const publicRoot = resolve(projectRoot, "apps/web/build/client");
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".data": "text/x-script; charset=utf-8",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

async function isFile(path) {
  return (await stat(path).catch(() => null))?.isFile() ?? false;
}

if (!(await isFile(resolve(publicRoot, "index.html")))) {
  throw new Error("Build Flowbraid first: npm run build");
}

const server = createServer(async (request, response) => {
  try {
    if (request.method !== "GET" && request.method !== "HEAD") {
      response.writeHead(405, { Allow: "GET, HEAD" }).end();
      return;
    }
    const pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
    let target = resolve(publicRoot, `.${pathname}`);
    if (target !== publicRoot && !target.startsWith(`${publicRoot}${sep}`)) {
      response.writeHead(403).end();
      return;
    }
    if (!(await isFile(target))) target = resolve(target, "index.html");
    let status = 200;
    if (!(await isFile(target))) {
      status = 404;
      if (extname(pathname)) {
        response.writeHead(status).end("Not found");
        return;
      }
      target = resolve(publicRoot, "__spa-fallback.html");
      if (!(await isFile(target))) {
        response.writeHead(status).end("Not found");
        return;
      }
    }
    response.writeHead(status, {
      "Content-Type": types[extname(target)] ?? "application/octet-stream",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    });
    if (request.method === "HEAD") response.end();
    else
      createReadStream(target)
        .on("error", () => response.destroy())
        .pipe(response);
  } catch {
    if (!response.headersSent) response.writeHead(400);
    response.end();
  }
});

server.listen(4184, "127.0.0.1", () => {
  console.log("Flowbraid static preview: http://127.0.0.1:4184");
});
