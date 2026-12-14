 // PreToolUse hook (Edit|Write): blocks edits to secrets, the original FYP doc and committed migrations.
// Exit code 2 blocks the tool call and shows stderr to Claude.
const { execFileSync } = require("child_process");
const path = require("path");

// A migration is "applied/shared" once it is committed to git. A new, uncommitted
// migration (e.g. one made with `prisma migrate dev --create-only`) may still be edited.
function isCommitted(file) {
  try {
    const dir = path.dirname(file);
    const out = execFileSync("git", ["log", "-1", "--format=%H", "--", path.basename(file)], {
      cwd: dir,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    return out.trim().length > 0;
  } catch {
    return false;
  }
}

let input = "";
process.stdin.on("data", (c) => (input += c));
process.stdin.on("end", () => {
  let file = "";
  try {
    file = (JSON.parse(input).tool_input || {}).file_path || "";
  } catch {
    process.exit(0);
  }
  const p = file.replace(/\\/g, "/").toLowerCase();
  const name = p.split("/").pop();

  const rules = [
    [/^\.env(\..*)?$/.test(name) && name !== ".env.example", "Secrets file. Edit .env yourself; Claude only updates .env.example."],
    [p.includes("/docs/original/"), "Original FYP doc. Change the .docx yourself, then update docs/srs/."],
    [/\/prisma\/migrations\/[^/]+\/migration\.sql$/.test(p) && isCommitted(file),
      "Committed migration. Never edit it; create a new migration instead."],
  ];
  for (const [hit, reason] of rules) {
    if (hit) {
      process.stderr.write(`Blocked by protect-files hook: ${file}\n${reason}\n`);
      process.exit(2);
    }
  }
  process.exit(0);
});