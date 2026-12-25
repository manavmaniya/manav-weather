import fs from "node:fs";
import { createHash } from "node:crypto";
const files = fs
  .readdirSync("dist", { recursive: true })
  .filter((f) => fs.statSync("dist/" + f).isFile())
  .map((f) => "./" + f.replaceAll("\\", "/"));
const hash = createHash("sha256");
for (const f of files) hash.update(fs.readFileSync("dist/" + f));
fs.writeFileSync(
  "dist/sw.js",
  'const VERSION="skyline-' +
    hash.digest("hex").slice(0, 14) +
    '",FILES=' +
    JSON.stringify(files) +
    ";\n" +
    fs.readFileSync("worker.js", "utf8"),
);
for (const f of [...files, "./sw.js"]) {
  fs.mkdirSync(f.slice(0, f.lastIndexOf("/")), { recursive: true });
  fs.copyFileSync("dist/" + f, f);
}
