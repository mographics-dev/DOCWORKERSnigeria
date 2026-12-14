// One-off build helper: copies only the images the redesigned homepage
// actually references, resizing/recompressing each into redesign/assets/images.
// Run with: npm run optimize-images
import sharp from "sharp";
import { mkdir } from "node:fs/promises";
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SITE_ROOT = path.resolve(__dirname, "..", "..");
const OUT_ROOT = path.resolve(__dirname, "..", "assets", "images");

/**
 * @typedef {{ src: string, out: string, width: number, quality?: number }} ImageJob
 */

/** @type {ImageJob[]} */
const jobs = [];

function addJob(srcRel, outRel, width, quality = 78) {
  jobs.push({ src: path.join(SITE_ROOT, srcRel), out: path.join(OUT_ROOT, outRel), width, quality });
}

// Logo / hero
addJob("image/labelledicon.png", "brand/logo.png", 400, 90);
addJob("image/whiteicon.png", "brand/logo-white.png", 400, 90);
addJob("image/justice.png", "hero/justice.png", 320, 90);
addJob("image/lashing.jpg", "hero/lashing.jpg", 320, 82);
addJob("image/wallpaper.jpg", "hero/wallpaper.jpg", 1600, 75);

// Presidents (10 unique files referenced by index.html)
const presidents = [
  "IMG-20210912-WA0027-Copy.jpg",
  "IMG-20210912-WA0030-Copy.jpg",
  "akeem-agboola.jpeg",
  "francis-bunuabi.jpeg",
  "irabor.jpeg",
  "pre2.jpg",
  "pre3.jpg",
  "pre4.jpg",
  "pre5.jpg",
  "pre6.jpg",
];
for (const f of presidents) {
  addJob(`presidents/images/${f}`, `presidents/${slug(f)}.jpg`, 500, 78);
}

// Executives (14 files actually used on the homepage)
const executives = [
  "exec-president.jpeg",
  "exec-vice-president.jpeg",
  "exec-general-secretary.jpeg",
  "exec-treasurer.jpeg",
  "exec-trustee1.jpeg",
  "exec-trustee2.jpeg",
  "exec-financial-secretary.jpeg",
  "exec-auditor1.jpeg",
  "exec-auditor2.jpeg",
  "exec-orgsec1.jpeg",
  "exec-orgsec2.jpeg",
  "exec-orgsec3.jpeg",
  "COMRADE JOSEPH ODOMENE ORGANISING SEC DOCKWORKERS BRANCH.jpeg",
  "exec-sfm.jpeg",
];
for (const f of executives) {
  addJob(`executives/${f}`, `executives/${slug(f)}.jpg`, 500, 78);
}

// Staff (7 files)
const staff = {
  "image2.jpg": "thelma-christopher",
  "image3.jpeg": "austine-aghogho",
  "com.rotimiadesomboolutolacomputeroperator.jpg": "rotimi-olutola",
  "m3.jpeg": "sulimon-lukumon",
  "m5.jpeg": "yunusa-joseph",
  "m6.jpeg": "barnabas-ogangwu",
  "m7.jpeg": "tommy-briggs",
};
for (const [f, name] of Object.entries(staff)) {
  addJob(`staff/images/${f}`, `staff/${name}.jpg`, 500, 78);
}

// Contact panel decorative photo
addJob("contact/images/IMG-20210921-WA0027.jpg", "contact/panel.jpg", 900, 78);

// About Us: two overlapping photos
addJob("aboutus/images/IMG-20210921-WA0032.jpg", "aboutus/main.jpg", 700, 80);
addJob("aboutus/images/IMG-20210912-WA0013.jpg", "aboutus/overlay.jpg", 600, 80);

// Gallery: every image in gallery/images, single reasonable size used for
// both the main viewer and (browser-downscaled) thumbnail strip.
const galleryDir = path.join(SITE_ROOT, "gallery", "images");
if (existsSync(galleryDir)) {
  for (const f of readdirSync(galleryDir)) {
    if (!/\.(jpe?g|png)$/i.test(f)) continue;
    addJob(`gallery/images/${f}`, `gallery/${slug(f)}.jpg`, 1000, 72);
  }
}

function slug(filename) {
  return path
    .basename(filename, path.extname(filename))
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

async function run() {
  let done = 0;
  let skipped = 0;
  for (const job of jobs) {
    if (!existsSync(job.src)) {
      console.warn(`skip (missing source): ${job.src}`);
      skipped++;
      continue;
    }
    await mkdir(path.dirname(job.out), { recursive: true });
    const image = sharp(job.src).rotate().resize({ width: job.width, withoutEnlargement: true });
    if (job.out.endsWith(".png")) {
      await image.png({ quality: job.quality, compressionLevel: 9 }).toFile(job.out);
    } else {
      await image.jpeg({ quality: job.quality, mozjpeg: true }).toFile(job.out);
    }
    done++;
  }
  console.log(`Optimized ${done} images (${skipped} skipped/missing).`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
