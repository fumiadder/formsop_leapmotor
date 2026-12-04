import {
  existsSync,
  readFileSync,
  mkdirSync,
  writeFileSync,
  accessSync,
  constants,
} from "node:fs";
import { delimiter, join, resolve, isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const root = resolve(fileURLToPath(new URL("../../", import.meta.url)));
const args = process.argv.slice(2);
const arg = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
let config = {};
const configPath = join(root, ".agent/local/config.json");
if (existsSync(configPath))
  config = JSON.parse(readFileSync(configPath, "utf8"));
function findExecutable(name, configured) {
  const extensions =
    process.platform === "win32"
      ? (process.env.PATHEXT || ".EXE;.CMD;.BAT").split(";")
      : [""];
  const candidates = configured
    ? [isAbsolute(configured) ? configured : resolve(root, configured)]
    : (process.env.PATH || "")
        .split(delimiter)
        .filter(Boolean)
        .flatMap((dir) => extensions.map((ext) => join(dir, name + ext)));
  for (const candidate of candidates) {
    try {
      accessSync(
        candidate,
        process.platform === "win32" ? constants.F_OK : constants.X_OK,
      );
      return candidate;
    } catch {}
  }
  return null;
}
const tools = Object.fromEntries(
  [
    ["git", "git"],
    ["orca", "orca"],
    ["trae", "trae"],
    ["deepseek_harness", "deepseek-harness"],
  ].map(([key, command]) => {
    const executable = findExecutable(command, config[key]?.executable);
    return [
      key,
      {
        available: !!executable,
        executable,
        product_version: config[key]?.version || null,
        product_url: config[key]?.product_url || null,
        dispatch_verified: false,
      },
    ];
  }),
);
let commit = null,
  dirty = null;
if (tools.git.available) {
  commit = execFileSync(tools.git.executable, ["rev-parse", "HEAD"], {
    cwd: root,
    encoding: "utf8",
  }).trim();
  dirty = Boolean(
    execFileSync(tools.git.executable, ["status", "--porcelain"], {
      cwd: root,
      encoding: "utf8",
    }).trim(),
  );
}
const report = {
  schema_version: 1,
  checked_at: new Date().toISOString(),
  execution_agent: "Codex preparation utility",
  execution_environment:
    arg("--environment") || config.execution_environment || "unverified",
  device_alias: arg("--device") || config.device_alias || "unverified",
  platform: process.platform,
  node: process.version,
  node_supported: Number(process.versions.node.split(".")[0]) >= 24,
  code_commit: commit,
  working_tree_dirty: dirty,
  tools,
  limitations: [
    "Executable discovery is not a real Agent invocation or Orca-to-TRAE integration proof.",
    "This report describes only the current executor.",
  ],
};
mkdirSync(join(root, ".agent/local"), { recursive: true });
writeFileSync(
  join(root, ".agent/local/doctor.json"),
  JSON.stringify(report, null, 2) + "\n",
  { mode: 0o600 },
);
console.log(
  JSON.stringify(
    {
      ...report,
      tools: Object.fromEntries(
        Object.entries(tools).map(([key, value]) => [
          key,
          { available: value.available, dispatch_verified: false },
        ]),
      ),
    },
    null,
    2,
  ),
);
if (!report.node_supported) process.exitCode = 1;
