// SessionStart hook: tells Claude where work stopped, so a fresh session (after /clear) can continue.
// Plain stdout from a SessionStart hook is added to Claude's context.
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const out = [];

try {
  const progress = fs.readFileSync(path.join(root, "PROGRESS.md"), "utf8");
  const current = progress.match(/## Current[\s\S]*?(?=\n## |$)/);
  const next = progress.match(/## Next[\s\S]*?(?=\n## |$)/);
  out.push("From PROGRESS.md:");
  if (current) out.push(current[0].trim());
  if (next) out.push(next[0].trim());
} catch {
  out.push("PROGRESS.md not found.");
}

try {
  const branch = execSync("git branch --show-current", { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  const status = execSync("git status --short", { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  out.push(`Git branch: ${branch || "(none)"}`);
  out.push(status ? `Uncommitted changes:\n${status.split("\n").slice(0, 15).join("\n")}` : "Working tree clean.");
} catch {
  out.push("Not a git repository yet.");
}

process.stdout.write(out.join("\n") + "\n");
