/**
 * Downloads the seed's photography and video into `public/uploads/seed/`.
 *
 * Run once and commit the result, so `npm run db:seed` needs no network and the
 * exact assets are pinned. Re-run only to refresh the set.
 *
 * Every image comes from Wikimedia Commons under a licence that permits reuse
 * (public domain, CC0, or CC BY / CC BY-SA with attribution). The attribution
 * for each file is written to `manifest.json` and rendered as the media
 * caption, so credit travels with the asset instead of being lost in a commit
 * message. Replace these with the studio's own photography through the media
 * library before launch.
 */
import "dotenv/config";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";

const OUT_DIR = join(process.cwd(), "public", "uploads", "seed");

/** Commons rate-limits anonymous bursts; pace requests and retry once on 429. */
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function politeFetch(url: string, attempt = 0): Promise<Response> {
  const response = await fetch(url, { headers: { "User-Agent": "NawaSeedFetcher/1.0" } });
  if (response.status === 429 && attempt < 3) {
    await sleep(2000 * (attempt + 1));
    return politeFetch(url, attempt + 1);
  }
  return response;
}

/** Licences we accept. Anything else is skipped rather than used unattributed. */
const ALLOWED_LICENCE =
  /(CC0|Public domain|PDM|CC BY(-SA)? ?[234](\.[05])?)/i;

/** Each slot tries its queries in order until a licensed match is found. */
type Slot = { key: string; queries: string[]; orientation?: "landscape" | "portrait" };

const SLOTS: Slot[] = [
  { key: "sahra-cover", queries: ["desert dunes", "sahara", "erg chebbi", "desert sand"] },
  { key: "sahra-01", queries: ["hotel lobby", "riad courtyard", "hotel interior", "lounge interior"] },
  { key: "sahra-02", queries: ["oasis palm", "desert camp", "palm grove", "date palm oasis"] },
  { key: "qamar-cover", queries: ["modern glass office facade", "office building glass facade"] },
  { key: "qamar-01", queries: ["office desk computer", "coworking space interior", "workspace desk"] },
  { key: "qamar-02", queries: ["city skyline financial district", "skyline skyscrapers downtown"] },
  { key: "mira-cover", queries: ["spa interior", "sauna interior", "wellness centre", "thermal bath"] },
  { key: "mira-01", queries: ["yoga class", "yoga practice people", "pilates studio"] },
  { key: "orbit-cover", queries: ["contemporary art gallery exhibition hall", "art gallery interior"] },
  { key: "orbit-01", queries: ["museum visitors exhibition", "gallery visitors artwork"] },
  { key: "post-bilingual", queries: ["arabic calligraphy", "arabic manuscript", "kufic calligraphy"] },
  { key: "post-motion", queries: ["light trails long exposure", "night traffic long exposure"] },
  { key: "post-strategy", queries: ["notebook pen paper", "sketchbook drawing desk", "whiteboard planning"] },
  { key: "team-a", queries: ["portrait photograph woman", "female portrait studio", "woman portrait"], orientation: "portrait" },
  { key: "team-b", queries: ["portrait photograph man", "male portrait studio", "man portrait"], orientation: "portrait" },
];

/** CC0 sample video published by MDN for documentation use. */
const VIDEO = {
  key: "sahra-film",
  url: "https://mdn.github.io/shared-assets/videos/flower.mp4",
  credit: "MDN shared assets (CC0)",
  source: "https://mdn.github.io/shared-assets/",
};

type Manifest = {
  key: string;
  file: string;
  kind: "image" | "video";
  mimeType: string;
  width: number | null;
  height: number | null;
  sizeBytes: number;
  credit: string;
  licence: string;
  source: string;
};

async function searchOnce(
  query: string,
): Promise<{ url: string; credit: string; licence: string; source: string } | null> {
  const url =
    "https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search" +
    `&gsrsearch=${encodeURIComponent(`filetype:bitmap ${query}`)}` +
    "&gsrlimit=20&gsrnamespace=6&prop=imageinfo&iiprop=url|size|mime|extmetadata&iiurlwidth=1800";

  const response = await politeFetch(url);
  if (!response.ok) return null;
  const payload = (await response.json()) as {
    query?: { pages?: Record<string, { title: string; imageinfo?: Record<string, unknown>[] }> };
  };

  const pages = Object.values(payload.query?.pages ?? {});
  for (const page of pages) {
    const info = page.imageinfo?.[0] as
      | {
          thumburl?: string;
          thumbwidth?: number;
          thumbheight?: number;
          mime?: string;
          descriptionurl?: string;
          extmetadata?: Record<string, { value?: string }>;
        }
      | undefined;
    if (!info?.thumburl) continue;
    if (info.mime !== "image/jpeg" && info.mime !== "image/png") continue;

    const licence = info.extmetadata?.LicenseShortName?.value ?? "";
    if (!ALLOWED_LICENCE.test(licence)) continue;

    // Orientation is no longer filtered: sharp crops to the target ratio, so a
    // portrait source can still fill a landscape slot without distortion.

    const credit =
      (info.extmetadata?.Artist?.value ?? "")
        .replace(/<[^>]+>/g, "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 80) || "Wikimedia Commons";

    return { url: info.thumburl, credit, licence, source: info.descriptionurl ?? "" };
  }
  return null;
}

async function searchCommons(slot: Slot) {
  for (const query of slot.queries) {
    const found = await searchOnce(query);
    if (found) return found;
    await sleep(250);
  }
  return null;
}

async function main() {
  await mkdir(OUT_DIR, { recursive: true });
  const manifest: Manifest[] = [];

  for (const slot of SLOTS) {
    const found = await searchCommons(slot);
    if (!found) {
      console.warn(`  no licensed match for ${slot.key} - skipped`);
      continue;
    }

    await sleep(350);
    const response = await politeFetch(found.url);
    if (!response.ok) {
      console.warn(`  download failed for ${slot.key}: HTTP ${response.status}`);
      continue;
    }
    const original = Buffer.from(await response.arrayBuffer());

    // Re-encode to a consistent, web-appropriate size and format. This also
    // strips EXIF, which can carry camera serial numbers and GPS coordinates.
    const processed = await sharp(original)
      .rotate()
      .resize({
        width: slot.orientation === "portrait" ? 1000 : 1800,
        height: slot.orientation === "portrait" ? 1400 : 1200,
        // `cover` crops rather than letterboxing, so every asset has a known
        // aspect ratio and the grid can reserve space with no layout shift.
        fit: "cover",
        position: "attention",
      })
      .jpeg({ quality: 78, progressive: true })
      .toBuffer();

    const meta = await sharp(processed).metadata();
    const file = `${slot.key}.jpg`;
    await writeFile(join(OUT_DIR, file), processed);

    manifest.push({
      key: slot.key,
      file,
      kind: "image",
      mimeType: "image/jpeg",
      width: meta.width ?? null,
      height: meta.height ?? null,
      sizeBytes: processed.byteLength,
      credit: found.credit,
      licence: found.licence,
      source: found.source,
    });
    console.log(`  ${slot.key}  ${meta.width}x${meta.height}  ${(processed.byteLength / 1024) | 0}KB  ${found.licence}`);
  }

  // Video.
  const videoResponse = await fetch(VIDEO.url);
  if (videoResponse.ok) {
    const bytes = Buffer.from(await videoResponse.arrayBuffer());
    const file = `${VIDEO.key}.mp4`;
    await writeFile(join(OUT_DIR, file), bytes);
    manifest.push({
      key: VIDEO.key,
      file,
      kind: "video",
      mimeType: "video/mp4",
      width: null,
      height: null,
      sizeBytes: bytes.byteLength,
      credit: VIDEO.credit,
      licence: "CC0",
      source: VIDEO.source,
    });
    console.log(`  ${VIDEO.key}  ${(bytes.byteLength / 1024) | 0}KB  CC0 video`);
  } else {
    console.warn(`  video download failed: HTTP ${videoResponse.status}`);
  }

  await writeFile(join(OUT_DIR, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`\nWrote ${manifest.length} assets to public/uploads/seed/`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
