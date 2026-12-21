import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { v2 as cloudinary } from "cloudinary";
import config from "../config.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const UPLOAD_DIR = path.resolve(__dirname, "../../uploads");

const EXT = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
};

if (config.cloudinaryEnabled) {
  // Reads CLOUDINARY_URL from the environment on its own
  cloudinary.config({ secure: true });
}

// Returns { url, id }. `id` is stored as imageId so the file can be deleted later.
export async function saveImage(file) {
  if (config.cloudinaryEnabled) {
    const result = await new Promise((resolve, reject) => {
      cloudinary.uploader
        .upload_stream({ folder: "newtree", resource_type: "image" }, (err, res) => (err ? reject(err) : resolve(res)))
        .end(file.buffer);
    });
    return { url: result.secure_url, id: result.public_id };
  }

  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  const name = `${randomUUID()}.${EXT[file.mimetype] || "bin"}`;
  await fs.writeFile(path.join(UPLOAD_DIR, name), file.buffer);
  return { url: `${config.publicUrl}/uploads/${name}`, id: name };
}

// Never throws: a leftover file is better than a failed request
export async function deleteImage(id) {
  if (!id) return;
  try {
    if (config.cloudinaryEnabled) {
      await cloudinary.uploader.destroy(id);
    } else {
      await fs.unlink(path.join(UPLOAD_DIR, path.basename(id)));
    }
  } catch (err) {
    console.warn("deleteImage failed:", id, err?.message);
  }
}

export const ALLOWED_MIME = Object.keys(EXT);
