import { Router } from "express";
import Post from "../models/Post.js";
import { asyncHandler } from "../utils/http.js";
import { startOfDay } from "../services/xp.js";

const router = Router();

// Real community numbers for the home page: trees that earned XP today / this month / this year / ever.
// `tz` is the browser's getTimezoneOffset() so "today" means the visitor's own day.
router.get(
  "/community",
  asyncHandler(async (req, res) => {
    const tz = Math.max(-840, Math.min(840, Number(req.query.tz) || 0));
    const now = new Date();
    const today = startOfDay(now, tz);
    const local = new Date(now.getTime() - tz * 60000);
    const monthStart = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1) + tz * 60000);
    const yearStart = new Date(Date.UTC(local.getUTCFullYear(), 0, 1) + tz * 60000);

    const trees = (since) => Post.countDocuments({ xp: { $gt: 0 }, ...(since && { createdAt: { $gte: since } }) });
    const [day, month, year, total] = await Promise.all([trees(today), trees(monthStart), trees(yearStart), trees()]);
    res.json({ today: day, month, year, total });
  })
);

export default router;
