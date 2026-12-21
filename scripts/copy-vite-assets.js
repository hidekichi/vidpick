import fs from "fs-extra";
import path from "path";

const root = process.cwd();

const source = path.join(root, "_site/.vite-build/assets");
const destination = path.join(root, "_site/assets");

if (!fs.existsSync(source)) {
  throw new Error("Vite build output not found.");
}

fs.copySync(source, destination, {
  overwrite: true,
});

console.log("Vite assets copied to _site/assets.");
