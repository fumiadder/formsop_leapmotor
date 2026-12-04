import { createApp } from "./app.js";
import { openDatabase } from "./db.js";
import { resolve } from "node:path";
import express from "express";
const db = openDatabase();
const app = createApp(db, {
  demo: process.env.DEMO_MODE !== "false",
  secureCookie: process.env.COOKIE_SECURE === "true",
});
const production = process.argv.includes("--production");
if (production) {
  app.use(express.static(resolve("dist")));
  app.get("/{*path}", (req, res) => res.sendFile(resolve("dist/index.html")));
} else {
  const { createServer } = await import("vite");
  const vite = await createServer({
    server: { middlewareMode: true },
    appType: "spa",
  });
  app.use(vite.middlewares);
}
const port = Number(process.env.PORT || 3000);
const server = app.listen(port, process.env.HOST || "0.0.0.0", () =>
  console.log(
    `Collaboration Center v1.1 listening on port ${port} (mock mode)`,
  ),
);
function shutdown() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
