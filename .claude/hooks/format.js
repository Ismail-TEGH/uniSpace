// PostToolUse hook (Edit|Write): formats the edited JS/CSS/JSON file with Prettier.
// Runs only if Prettier is installed in that app (frontend/ or backend/); otherwise does nothing.
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

let input = "";
process.stdin.on("data", (c) => (input += c));
process.stdin.on("end", () => {
  try {
    const file = (JSON.parse(input).tool_input || {}).file_path || "";
    if (!/\.(js|jsx|mjs|cjs|css|json)$/i.test(file)) return;
    const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();
    for (const app of ["frontend", "backend"]) {
      const appDir = path.join(root, app);
      if (!path.resolve(file).startsWith(appDir + path.sep)) continue;
      const bin = path.join(appDir, "node_modules", ".bin", process.platform === "win32" ? "prettier.cmd" : "prettier");
      if (fs.existsSync(bin)) execFileSync(bin, ["--write", file], { cwd: appDir, stdio: "ignore", shell: process.platform === "win32" });
    }
  } catch {
    // Formatting must never block work.
  }
});
