// PreToolUse hook (Edit|Write): blocks edits to secrets, the original FYP doc and applied migrations.
// Exit code 2 blocks the tool call and shows stderr to Claude.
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
    [/\/prisma\/migrations\/[^/]+\/migration\.sql$/.test(p) && require("fs").existsSync(file),
      "Applied migration. Never edit it; create a new migration instead."],
  ];
  for (const [hit, reason] of rules) {
    if (hit) {
      process.stderr.write(`Blocked by protect-files hook: ${file}\n${reason}\n`);
      process.exit(2);
    }
  }
  process.exit(0);
});
