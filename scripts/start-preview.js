import { spawn } from "node:child_process";
import {
  mkdirSync,
  openSync,
  closeSync,
  writeFileSync,
  existsSync,
} from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
process.chdir(root);
const port = Number(process.env.PORT || 3000);
const health = `http://127.0.0.1:${port}/api/health`;
async function ready() {
  try {
    const response = await fetch(health, { signal: AbortSignal.timeout(1000) });
    const body = await response.json();
    return (
      response.ok &&
      body.status === "ok" &&
      body.version === "1.1.0" &&
      body.mode === "mock"
    );
  } catch {
    return false;
  }
}
if (await ready()) {
  console.log(`Existing V1.1 preview is healthy on port ${port}.`);
} else {
  if (!existsSync("dist/index.html"))
    throw new Error("Run npm run build before starting the preview.");
  mkdirSync("data", { recursive: true });
  const log = openSync("data/preview.log", "a", 0o600);
  const child = spawn(
    process.execPath,
    ["--env-file-if-exists=.env", "server/index.js", "--production"],
    {
      cwd: root,
      env: process.env,
      detached: true,
      stdio: ["ignore", log, log],
    },
  );
  closeSync(log);
  child.on("error", (error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
  child.unref();
  writeFileSync("data/preview.pid", `${child.pid}\n`, { mode: 0o600 });
  let started = false;
  for (let attempt = 0; attempt < 30; attempt++) {
    if (await ready()) {
      started = true;
      break;
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  if (!started)
    throw new Error(
      "Preview did not become healthy. Inspect data/preview.log.",
    );
  console.log(
    `Detached V1.1 preview is healthy on port ${port}. PID ${child.pid}; log: data/preview.log`,
  );
}
