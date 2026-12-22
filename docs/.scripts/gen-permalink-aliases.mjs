// 构建后步骤：为 frontmatter.permalink 生成对应的别名 HTML。
// 背景：vitepress-plugin-permalink 只在 dev 中间件里把 permalink 重写到真实文件路径，
// 静态托管时没有这层中间件，直接用 permalink 访问会 404。
// 这里把每个带 permalink 的 md 对应的产物 HTML 复制一份到 permalink 路径。
import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";

const docsDir = path.resolve(process.cwd());
const distDir = path.join(docsDir, ".vitepress", "dist");
const skipDirs = new Set(["node_modules", "dist", ".vitepress", "public"]);

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".") && entry.name !== ".scripts") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (skipDirs.has(entry.name)) continue;
      walk(full, out);
    } else if (entry.name.endsWith(".md")) {
      out.push(full);
    }
  }
  return out;
}

let copied = 0;
let skippedNoHtml = 0;
let skippedNoPermalink = 0;

for (const mdFile of walk(docsDir)) {
  const raw = fs.readFileSync(mdFile, "utf8");
  let permalink;
  try {
    permalink = matter(raw).data?.permalink;
  } catch {
    continue;
  }
  if (!permalink) {
    skippedNoPermalink++;
    continue;
  }
  const rel = path.relative(docsDir, mdFile).split(path.sep).join("/");
  const htmlRel = rel.replace(/\.md$/, ".html");
  const srcHtml = path.join(distDir, htmlRel);
  if (!fs.existsSync(srcHtml)) {
    skippedNoHtml++;
    continue;
  }
  let perm = String(permalink).trim();
  if (!perm.startsWith("/")) perm = "/" + perm;
  if (perm.endsWith("/")) perm = perm.slice(0, -1);
  if (!perm.endsWith(".html")) perm += ".html";
  const dest = path.join(distDir, perm.slice(1));
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(srcHtml, dest);
  copied++;
}

console.log(
  `[permalink-aliases] copied=${copied}, skipped(no html)=${skippedNoHtml}, skipped(no permalink)=${skippedNoPermalink}`
);
