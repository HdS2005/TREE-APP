import { Router } from "express";
import { z } from "zod";
import Post from "../models/Post.js";
import Save from "../models/Save.js";
import { requireAuth } from "../middleware/auth.js";
import { upload } from "../middleware/upload.js";
import { HttpError, asyncHandler, assertObjectId, escapeRegex, parseTags } from "../utils/http.js";
import { deleteImage, saveImage } from "../utils/storage.js";
import { list, serializePost } from "../utils/serialize.js";
import { DUPLICATE_DAYS, DUPLICATE_RADIUS_M, boundingBox, evaluateXp, parseCoords } from "../services/xp.js";

const router = Router();

const postFields = z.object({
  caption: z.string().trim().min(5, "Caption needs at least 5 characters").max(2200),
  location: z.string().trim().max(1000).optional().default(""),
  tags: z.string().optional().default(""),
});

const withCreator = (q) => q.populate("creator");

// Infinite scroll. ObjectIds increase with creation time, so `_id` works as the cursor.
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const limit = Math.min(Math.max(Number(req.query.limit) || 9, 1), 50);
    const filter = {};
    if (req.query.cursor) {
      assertObjectId(req.query.cursor, "cursor");
      filter._id = { $lt: req.query.cursor };
    }
    const posts = await withCreator(Post.find(filter).sort({ _id: -1 }).limit(limit));
    res.json(list(posts.map(serializePost), await Post.estimatedDocumentCount()));
  })
);

router.get(
  "/recent",
  asyncHandler(async (_req, res) => {
    const posts = await withCreator(Post.find().sort({ createdAt: -1 }).limit(20));
    res.json(list(posts.map(serializePost)));
  })
);

router.get(
  "/search",
  asyncHandler(async (req, res) => {
    const q = String(req.query.q || "").trim().slice(0, 100);
    if (!q) return res.json(list([]));
    const rx = new RegExp(escapeRegex(q), "i");
    const posts = await withCreator(
      Post.find({ $or: [{ caption: rx }, { location: rx }, { tags: rx }] })
        .sort({ createdAt: -1 })
        .limit(50)
    );
    res.json(list(posts.map(serializePost)));
  })
);

router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    assertObjectId(req.params.id, "post id");
    const post = await withCreator(Post.findById(req.params.id));
    if (!post) throw new HttpError(404, "Post not found");
    res.json(serializePost(post));
  })
);

router.post(
  "/",
  requireAuth,
  upload.single("file"),
  asyncHandler(async (req, res) => {
    if (!req.file) throw new HttpError(400, "An image is required");
    const data = postFields.parse(req.body);
    const coords = parseCoords(req.body);

    // Decide XP before saving. Only this user's recent XP-earning posts matter.
    const DAY = 24 * 60 * 60 * 1000;
    const now = Date.now();
    let nearbyTrees = [];
    let treesLast24h = 0;
    if (coords) {
      const box = boundingBox(coords.lat, coords.lng, DUPLICATE_RADIUS_M);
      // the database narrows it down with a rectangle; evaluateXp does the exact distance check
      nearbyTrees = await Post.find({
        creator: req.user._id,
        xp: { $gt: 0 },
        createdAt: { $gte: new Date(now - DUPLICATE_DAYS * DAY) },
        lat: { $gte: box.minLat, $lte: box.maxLat },
        lng: { $gte: box.minLng, $lte: box.maxLng },
      }).select("lat lng");
      treesLast24h = await Post.countDocuments({
        creator: req.user._id,
        xp: { $gt: 0 },
        createdAt: { $gte: new Date(now - DAY) },
      });
    }
    const { xp, reason } = evaluateXp({ coords, nearbyTrees, treesLast24h });

    const img = await saveImage(req.file);
    try {
      const post = await Post.create({
        creator: req.user._id,
        caption: data.caption,
        location: data.location,
        tags: parseTags(data.tags),
        imageUrl: img.url,
        imageId: img.id,
        lat: coords?.lat,
        lng: coords?.lng,
        accuracy: coords?.accuracy,
        xp,
        xpReason: reason,
      });
      await post.populate("creator");
      res.status(201).json(serializePost(post));
    } catch (err) {
      await deleteImage(img.id); // don't leave an orphan image behind
      throw err;
    }
  })
);

router.put(
  "/:id",
  requireAuth,
  upload.single("file"),
  asyncHandler(async (req, res) => {
    assertObjectId(req.params.id, "post id");
    const post = await Post.findById(req.params.id);
    if (!post) throw new HttpError(404, "Post not found");
    if (String(post.creator) !== String(req.user._id)) throw new HttpError(403, "You can only edit your own posts");

    const data = postFields.parse(req.body);
    post.caption = data.caption;
    post.location = data.location;
    post.tags = parseTags(data.tags);

    let oldImageId = null;
    if (req.file) {
      const img = await saveImage(req.file);
      oldImageId = post.imageId;
      post.imageUrl = img.url;
      post.imageId = img.id;
    }
    await post.save();
    if (oldImageId) await deleteImage(oldImageId);

    await post.populate("creator");
    res.json(serializePost(post));
  })
);

router.delete(
  "/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    assertObjectId(req.params.id, "post id");
    const post = await Post.findById(req.params.id);
    if (!post) throw new HttpError(404, "Post not found");
    if (String(post.creator) !== String(req.user._id)) throw new HttpError(403, "You can only delete your own posts");

    await post.deleteOne();
    await Save.deleteMany({ post: post._id });
    await deleteImage(post.imageId);
    res.json({ status: "Ok" });
  })
);

// The UI sends the full likes array it wants. We only look at whether *this* user
// is in it, so nobody can add or remove likes on behalf of another user.
router.put(
  "/:id/likes",
  requireAuth,
  asyncHandler(async (req, res) => {
    assertObjectId(req.params.id, "post id");
    const { likesArray } = z.object({ likesArray: z.array(z.string()) }).parse(req.body);
    const wantsLike = likesArray.includes(String(req.user._id));

    const post = await withCreator(
      Post.findByIdAndUpdate(
        req.params.id,
        wantsLike ? { $addToSet: { likes: req.user._id } } : { $pull: { likes: req.user._id } },
        { new: true, timestamps: false }
      )
    );
    if (!post) throw new HttpError(404, "Post not found");
    res.json(serializePost(post));
  })
);

export default router;
