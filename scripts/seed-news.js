/* One-time seeder: builds data/news.json from the existing static news pages.
   Run with: node scripts/seed-news.js
   It never modifies the original news*.html files. */
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const featuredPages = new Set(["news1.html", "news2.html", "news3.html", "news6.html"]);

function plainText(html) {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function matchOne(source, pattern) {
  const match = source.match(pattern);
  return match ? match[1] : "";
}

const items = [];

for (let i = 1; i <= 6; i += 1) {
  const page = `news${i}.html`;
  const html = fs.readFileSync(path.join(root, page), "utf8");
  const block = matchOne(html, /<div id="blogpsot"[^>]*>([\s\S]*?)<\/div>/i);

  if (!block) {
    throw new Error(`Could not read article body from ${page}`);
  }

  const title = plainText(matchOne(block, /<h2[^>]*>([\s\S]*?)<\/h2>/i));
  const displayDate = plainText(matchOne(block, /<h5[^>]*>([\s\S]*?)<\/h5>/i));
  const image = matchOne(block, /<img[^>]+src="([^"]+)"/i);
  const paragraphs = Array.from(block.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi))
    .map((match) => plainText(match[1]))
    .filter(Boolean);
  const body = paragraphs.join("\n\n");
  const parsedDate = new Date(displayDate);
  const isoDate = Number.isNaN(parsedDate.getTime())
    ? ""
    : parsedDate.toISOString().slice(0, 10);

  items.push({
    id: `news-${i}`,
    title,
    date: displayDate,
    isoDate,
    image,
    excerpt: body.split("\n")[0].slice(0, 180),
    body,
    featured: featuredPages.has(page),
    createdAt: isoDate ? `${isoDate}T00:00:00.000Z` : new Date(0).toISOString(),
    updatedAt: isoDate ? `${isoDate}T00:00:00.000Z` : new Date(0).toISOString(),
  });
}

const data = { version: 1, items };
const outFile = path.join(root, "data", "news.json");
fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, `${JSON.stringify(data, null, 2)}\n`, "utf8");
console.log(`Seeded ${items.length} news item(s) into ${outFile}`);
