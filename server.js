/**
 * Production server for hosts that start ONE Node.js file in-process, such as CloudLinux / Passenger
 * (Hostinger shared and cloud hosting: `cloudlinux-selector`). The host hands the app a port or socket
 * through `listen()`, so Next.js must run inside this process (not as a child process).
 *
 * CLI: `node server.js` (PORT, default 3100). Run `npm run build` first. Output: Next.js request log.
 * The background worker starts through instrumentation.ts, exactly as with `next start`.
 */
const http = require("node:http");
const next = require("next");
const { loadEnvConfig } = require("@next/env");

const port = Number(process.env.PORT) || 3100;

loadEnvConfig(__dirname, false); // APP_URL may live in a .env file, which Next.js itself reads only later.

// After a form action redirects, Next.js fetches the target page from its own origin and forwards the
// visitor's cookies. Left alone it assumes localhost:3000, which on a shared machine can be another app.
// Passenger ignores the port, so on a live site the public address is the only one that is surely ours.
if (/^https:\/\//.test(process.env.APP_URL || "")) process.env.__NEXT_PRIVATE_ORIGIN ??= new URL(process.env.APP_URL).origin;

const app = next({ dev: false, dir: __dirname, hostname: "localhost", port });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  http.createServer((req, res) => handle(req, res)).listen(port, () => {
    console.log(`SEOKaroAI ready on port ${port}`);
  });
}).catch((err) => {
  console.error("Failed to start:", err);
  process.exit(1);
});
