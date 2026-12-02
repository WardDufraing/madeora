// Usage: node tests/e2e/scripts/accept-visual-pictures.ts <folder with the CI artifact>
//
// Turns the "visual-regression-output" artifact of a CI run into new baselines: every
// `<name>-actual.png` found under the folder is copied to tests/e2e/visual/__screenshots__/<name>.png.
// Look at the pictures first (docs/visual-regression.md); this accepts all of them.
import { copyFileSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const source = process.argv[2];
if (!source) {
  console.error("Give the folder the artifact was unpacked into.");
  process.exit(1);
}
const target = resolve(dirname(fileURLToPath(import.meta.url)), "..", "visual", "__screenshots__");
mkdirSync(target, { recursive: true });

function* walk(folder: string): Generator<string> {
  for (const entry of readdirSync(folder)) {
    const path = join(folder, entry);
    if (statSync(path).isDirectory()) yield* walk(path);
    else yield path;
  }
}

let copied = 0;
for (const file of walk(resolve(source))) {
  const match = /([^/\\]+)-actual\.png$/.exec(file);
  if (!match?.[1]) continue;
  copyFileSync(file, join(target, `${match[1]}.png`));
  copied += 1;
}
console.log(`Accepted ${String(copied)} picture(s) into ${target}`);
