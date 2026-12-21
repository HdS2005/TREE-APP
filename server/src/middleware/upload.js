import multer from "multer";
import config from "../config.js";
import { ALLOWED_MIME } from "../utils/storage.js";
import { HttpError } from "../utils/http.js";

// Files are held in memory (max 5MB) and then pushed to Cloudinary / disk
export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxUploadBytes, files: 1 },
  fileFilter(_req, file, cb) {
    if (!ALLOWED_MIME.includes(file.mimetype)) {
      return cb(new HttpError(400, "Only JPG, PNG, WEBP, GIF or AVIF images are allowed"));
    }
    cb(null, true);
  },
});
