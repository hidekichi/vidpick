// scripts/build-cast-master.js
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { extractCastByBlock } from "../_utils/cast-extractor.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const MASTER = path.join(ROOT, "src/_data/castMaster.json");
const POSTS_DIR = path.join(ROOT, "src/posts");
const master = fs.existsSync(MASTER) ? JSON.parse(fs.readFileSync(MASTER, "utf-8")) : {};
const stats = {}; // name -> { count, posSum }



for (const f of fs.readdirSync(POSTS_DIR).filter(f => f.endsWith(".njk"))) {
  const content = fs.readFileSync(path.join(POSTS_DIR, f), "utf-8");
  extractCastByBlock(content, { includeYT: false }).forEach(names => {
    names.forEach((name, i) => {
      stats[name] ??= { count: 0, posSum: 0, lead: 0 };
      stats[name].count++;
      stats[name].posSum += i;
      if (i === 0) stats[name].lead++;
    });
  });
}

let added = 0;
for (const [name, s] of Object.entries(stats)) {
  master[name] = {
    ...master[name],                       // rank, aliases など手動項目は保持
    _count: s.count,
    _lead: s.lead,
    _avgPos: +(s.posSum / s.count).toFixed(1),
  };
}
fs.writeFileSync(MASTER, JSON.stringify(master, null, 2));
console.log(`追加 ${added}件`);
