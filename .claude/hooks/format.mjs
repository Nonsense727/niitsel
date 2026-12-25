// PostToolUse formatter: formats the one file that was just written. Never removes code.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { extname, join, relative } from "node:path";

const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
let raw = "";
for await (const chunk of process.stdin) raw += chunk;
const file = JSON.parse(raw).tool_input?.file_path ?? "";
const rel = relative(root, file);
const ext = extname(file);

let jobs = [];
if (rel.startsWith("apps/web/") && [".ts", ".tsx", ".css", ".json"].includes(ext))
  jobs = [["apps/web", "node_modules/.bin/biome", ["format", "--write", "--no-errors-on-unmatched", file]]];
if (rel.startsWith("apps/api/") && ext === ".py")
  jobs = [
    ["apps/api", ".venv/bin/ruff", ["check", "--select", "I", "--fix", "--quiet", file]],
    ["apps/api", ".venv/bin/ruff", ["format", "--quiet", file]],
  ];

for (const [dir, bin, args] of jobs) {
  const cwd = join(root, dir);
  if (!existsSync(file) || !existsSync(join(cwd, bin))) process.exit(0);
  const r = spawnSync(join(cwd, bin), args, { cwd, encoding: "utf8" });
  if (r.status !== 0) {
    console.error(`format failed for ${rel}:\n${(r.stderr || r.stdout || "").slice(0, 1500)}`);
    process.exit(2);
  }
}
// It runs format and import sorting only. Lint fixes such as removing an unused import
// would delete an import that Claude added one edit before using it.
