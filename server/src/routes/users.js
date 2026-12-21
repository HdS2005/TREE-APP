import { Router } from "express";
import { z } from "zod";
import User from "../models/User.js";
import Post from "../models/Post.js";
import { requireAuth } from "../middleware/auth.js";
import { upload } from "../middleware/upload.js";
import { HttpError, asyncHandler, assertObjectId } from "../utils/http.js";
import { deleteImage, saveImage } from "../utils/storage.js";
import { list, privateUser, publicUser, serializePost } from "../utils/serialize.js";
import { levelFor } from "../services/xp.js";

const router = Router();

// Per-user numbers, always derived from the posts (never stored on the user), so they can't drift.
const statsPipeline = (match = {}) => [
  { $match: match },
  {
    $group: {
      _id: "$creator",
      postCount: { $sum: 1 },
      trees: { $sum: { $cond: [{ $gt: ["$xp", 0] }, 1, 0] } },
      xp: { $sum: "$xp" },
    },
  },
];

const withStats = (user, s = {}) => ({
  ...publicUser(user),
  postCount: s.postCount || 0,
  trees: s.trees || 0,
  xp: s.xp || 0,
  ...levelFor(s.xp || 0),
});

// Leaderboard: highest XP first. Users with no posts yet are appended after the ranked ones.
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 100);

    const ranked = await Post.aggregate([...statsPipeline(), { $sort: { xp: -1, trees: -1, postCount: -1 } }, { $limit: limit }]);
    const statById = new Map(ranked.map((r) => [String(r._id), r]));
    const rankedUsers = await User.find({ _id: { $in: ranked.map((r) => r._id) } });
    const byId = new Map(rankedUsers.map((u) => [String(u._id), u]));
    const out = ranked.filter((r) => byId.has(String(r._id))).map((r) => withStats(byId.get(String(r._id)), r));

    if (out.length < limit) {
      const others = await User.find({ _id: { $nin: ranked.map((r) => r._id) } })
        .sort({ createdAt: -1 })
        .limit(limit - out.length);
      out.push(...others.map((u) => withStats(u, statById.get(String(u._id)))));
    }
    res.json(list(out));
  })
);

router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    assertObjectId(req.params.id, "user id");
    const user = await User.findById(req.params.id);
    if (!user) throw new HttpError(404, "User not found");
    const [posts, [stats]] = await Promise.all([
      Post.find({ creator: user._id }).sort({ createdAt: -1 }).populate("creator"),
      Post.aggregate(statsPipeline({ creator: user._id })),
    ]);
    res.json({ ...withStats(user, stats), posts: posts.map(serializePost) });
  })
);

const updateSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  bio: z.string().max(500).optional().default(""),
});

router.patch(
  "/:id",
  requireAuth,
  upload.single("file"),
  asyncHandler(async (req, res) => {
    assertObjectId(req.params.id, "user id");
    if (String(req.user._id) !== req.params.id) throw new HttpError(403, "You can only edit your own profile");

    const data = updateSchema.parse(req.body);
    const user = req.user;
    user.name = data.name;
    user.bio = data.bio;

    let oldImageId = null;
    if (req.file) {
      const img = await saveImage(req.file);
      oldImageId = user.imageId;
      user.imageUrl = img.url;
      user.imageId = img.id;
    }
    await user.save();
    if (oldImageId) await deleteImage(oldImageId);

    res.json(privateUser(user));
  })
);

export default router;
