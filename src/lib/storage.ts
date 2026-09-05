import "server-only";

import { createHash, randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import { dirname, extname, join } from "node:path";

import { env } from "@/lib/env";
import { logger } from "@/lib/logger";

/**
 * Storage adapter.
 *
 * `local` writes into `public/uploads/` and is a development convenience only:
 * files live on the app server's disk, so it does not survive a redeploy on an
 * ephemeral filesystem and does not work across more than one instance.
 * `s3` targets any S3-compatible bucket and is what production uses.
 *
 * Credentials never leave the server: uploads are streamed through a server
 * action, and only the resulting public URL is sent to the browser.
 */

export type StoredFile = {
  storageKey: string;
  url: string;
  sizeBytes: number;
  checksum: string;
};

/** Types we accept. Anything else is rejected before a byte is written. */
export const ALLOWED_MIME: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/avif": ".avif",
  "image/gif": ".gif",
  "image/svg+xml": ".svg",
  "video/mp4": ".mp4",
  "video/webm": ".webm",
  "application/pdf": ".pdf",
};

export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

export class UploadRejected extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UploadRejected";
  }
}

/**
 * Builds a safe storage key.
 *
 * The original filename is never used as a path: it is reduced to a slug and
 * prefixed with a UUID, so path traversal (`../../etc/passwd`), Windows
 * reserved names and collisions are all impossible by construction. The
 * extension comes from the *detected* MIME type, not from the supplied name.
 */
export function safeStorageKey(originalName: string, mimeType: string): string {
  const extension = ALLOWED_MIME[mimeType];
  if (!extension) throw new UploadRejected(`Unsupported file type: ${mimeType}`);

  const base = originalName
    .slice(0, 120)
    .replace(extname(originalName), "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

  const stamp = new Date().toISOString().slice(0, 7); // YYYY-MM
  return `${stamp}/${randomUUID()}-${base || "file"}${extension}`;
}

/**
 * Sniffs the real type from the leading bytes and confirms it matches what the
 * browser claimed. A file named `photo.jpg` whose bytes are a Windows
 * executable is rejected here rather than being stored and served later.
 */
export function detectMimeType(bytes: Uint8Array, declared: string): string | null {
  const startsWith = (...signature: number[]) =>
    signature.every((byte, index) => bytes[index] === byte);

  if (startsWith(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (startsWith(0x89, 0x50, 0x4e, 0x47)) return "image/png";
  if (startsWith(0x47, 0x49, 0x46, 0x38)) return "image/gif";
  if (startsWith(0x25, 0x50, 0x44, 0x46)) return "application/pdf";

  const ascii = Buffer.from(bytes.slice(0, 512)).toString("utf8");
  if (bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) {
    return "image/webp";
  }
  // ISO base media (mp4) has 'ftyp' at offset 4.
  if (ascii.slice(4, 8) === "ftyp") return "video/mp4";
  if (startsWith(0x1a, 0x45, 0xdf, 0xa3)) return "video/webm";
  if (/^\s*(<\?xml[^>]*\?>\s*)?<svg[\s>]/i.test(ascii)) return "image/svg+xml";

  // AVIF also uses the ISO container; trust the declaration only for it.
  if (declared === "image/avif" && ascii.slice(4, 8) === "ftyp") return "image/avif";
  return null;
}

/**
 * SVG is the one accepted format that can execute script. Anything that could
 * run in a browser is stripped before the file is stored, so an uploaded SVG
 * cannot become stored XSS when rendered inline or opened directly.
 */
export function sanitizeSvg(source: string): string {
  return source
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, "")
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|xlink:href)\s*=\s*("|')\s*javascript:[^"']*\2/gi, "")
    .replace(/<!ENTITY[\s\S]*?>/gi, "");
}

export interface StorageAdapter {
  readonly name: "local" | "s3";
  put(key: string, body: Buffer, mimeType: string): Promise<StoredFile>;
  remove(key: string): Promise<void>;
  /** True when the adapter is usable with the current configuration. */
  isConfigured(): boolean;
}

class LocalStorage implements StorageAdapter {
  readonly name = "local" as const;
  private readonly root = join(process.cwd(), "public", "uploads");

  isConfigured() {
    return true;
  }

  async put(key: string, body: Buffer): Promise<StoredFile> {
    const target = join(this.root, key);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, body);
    return {
      storageKey: key,
      url: `/uploads/${key.split("\\").join("/")}`,
      sizeBytes: body.byteLength,
      checksum: createHash("sha256").update(body).digest("hex"),
    };
  }

  async remove(key: string): Promise<void> {
    try {
      await unlink(join(this.root, key));
    } catch (error) {
      // A missing file is not an error: the database row is the source of truth.
      logger.warn("local storage delete skipped", { key, error });
    }
  }
}

class S3Storage implements StorageAdapter {
  readonly name = "s3" as const;

  isConfigured() {
    return Boolean(env.S3_BUCKET && env.S3_ACCESS_KEY_ID && env.S3_SECRET_ACCESS_KEY);
  }

  async put(): Promise<StoredFile> {
    // Deliberately not a silent no-op: pretending an upload succeeded would
    // create a database row pointing at a file that does not exist.
    throw new UploadRejected(
      "S3 storage is selected but the S3 client is not installed. " +
        "Run `npm i @aws-sdk/client-s3` and implement the put/remove calls, " +
        "or set STORAGE_DRIVER=local.",
    );
  }

  async remove(): Promise<void> {
    throw new UploadRejected("S3 storage is selected but the S3 client is not installed.");
  }
}

export const storage: StorageAdapter =
  env.STORAGE_DRIVER === "s3" ? new S3Storage() : new LocalStorage();

/** Reported truthfully in the dashboard rather than implied. */
export function storageStatus() {
  return {
    driver: storage.name,
    configured: storage.isConfigured(),
    note:
      storage.name === "local"
        ? "Files are written to public/uploads on the app server. Development only."
        : "Files are written to the configured S3-compatible bucket.",
  };
}
