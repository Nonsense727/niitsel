// PreToolUse guard: only what permission rules cannot express. Exit code 2 blocks the call.
import { spawnSync } from "node:child_process";
import { relative } from "node:path";

const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const block = (why) => {
  console.error(`Blocked: ${why}`);
  process.exit(2);
};

let raw = "";
for await (const chunk of process.stdin) raw += chunk;
const { tool_input: input = {} } = JSON.parse(raw);

if (input.command) {
  // Drop quoted commit messages, so that text about a flag is not read as a flag.
  const command = input.command
    .replace(/\\\n/g, " ")
    .replace(/(\s(?:-[a-zA-Z]*m|--message)[\s=]*)("(?:[^"\\]|\\.)*"|'[^']*')/g, "$1 ");
  // `git commit`, also after options of git itself, but not `git log --abbrev-commit`.
  const commit = String.raw`\bgit(?:\s+-[cC]\s+\S+|\s+--[\w-]+(?:=\S+)?)*\s+commit(?![\w-])[^\n;|&]*`;
  // `-n` is the short form, also inside a group such as `-an`; git accepts `--no-v` too.
  const skipsHooks = String.raw`\s["']?(?:--no-v[a-z]*|-[a-tv-zA-Z]*n[a-zA-Z]*)(?![\w-])`;
  if (
    /\bgit\b[^\n;|&]*\s--no-verify\b/.test(command) ||
    new RegExp(commit + skipsHooks).test(command)
  ) {
    block("fix the failing git hook instead of skipping it.");
  }
  if (/\bgit\b[^\n;|&]*\bpush\b[^\n;|&]*\s(-f|--force[\w-]*|--mirror)(?=\s|=|$)/.test(command)) {
    block("no force push in this repository.");
  }
  if (/(^|[\s"'=/<@])\.env(?!\.example\b)(\.[\w.]+)?(?=$|[\s"';|&)>])/.test(command)) {
    block("do not touch .env files; ask the owner. Only .env.example is open.");
  }
}

if (input.file_path) {
  const text = [input.content, input.new_string].filter(Boolean).join("\n");
  const secret =
    /\bnpg_[A-Za-z0-9]{12,}|\bgh[pousr]_[A-Za-z0-9]{36,}|\bAIza[\w-]{35}|\bgsk_[A-Za-z0-9]{40,}|-----BEGIN [A-Z ]*PRIVATE KEY-----/;
  if (secret.test(text)) block("this text looks like a real secret.");

  const file = relative(root, input.file_path);
  if (/^apps\/api\/alembic\/versions\/.+\.py$/.test(file)) {
    const merged = spawnSync("git", ["-C", root, "cat-file", "-e", `origin/main:${file}`]).status === 0;
    if (merged) block("this migration is already on main. Create a new one with /db-migration.");
  }
}
