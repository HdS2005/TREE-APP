import express from "express";
import cors from "cors";
import helmet from "helmet";
import config from "./config.js";
import authRoutes from "./routes/auth.js";
import userRoutes from "./routes/users.js";
import postRoutes from "./routes/posts.js";
import saveRoutes from "./routes/saves.js";
import statRoutes from "./routes/stats.js";
import { errorHandler, notFound } from "./middleware/error.js";
import { UPLOAD_DIR } from "./utils/storage.js";

export function createApp() {
  const app = express();

  // Render/Vercel sit behind a proxy; needed so rate limiting sees the real client IP
  app.set("trust proxy", 1);

  // Images are loaded by the frontend from another origin
  app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
  app.use(
    cors({
      origin(origin, cb) {
        // no Origin header = curl / server-to-server / same-origin
        if (!origin || config.clientOrigins.includes(origin)) return cb(null, true);
        cb(null, false);
      },
    })
  );
  app.use(express.json({ limit: "100kb" }));

  app.get("/api/health", (_req, res) => res.json({ status: "ok" }));

  // Only used when Cloudinary isn't configured (local dev)
  if (!config.cloudinaryEnabled) app.use("/uploads", express.static(UPLOAD_DIR));

  app.use("/api/auth", authRoutes);
  app.use("/api/users", userRoutes);
  app.use("/api/posts", postRoutes);
  app.use("/api/saves", saveRoutes);
  app.use("/api/stats", statRoutes);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
