import { Router } from "express";
import { z } from "zod";
import Post from "../models/Post.js";
import Save from "../models/Save.js";
import { requireAuth } from "../middleware/auth.js";
import { HttpError, asyncHandler, assertObjectId } from "../utils/http.js";

const router = Router();

router.post(
  "/",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { postId } = z.object({ postId: z.string() }).parse(req.body);
    assertObjectId(postId, "post id");
    if (!(await Post.exists({ _id: postId }))) throw new HttpError(404, "Post not found");

    // Idempotent: saving twice returns the existing record (unique index on user+post)
    let save;
    try {
      save = await Save.create({ user: req.user._id, post: postId });
    } catch (err) {
      if (err?.code !== 11000) throw err;
      save = await Save.findOne({ user: req.user._id, post: postId });
    }
    res.status(201).json({ $id: String(save._id), user: String(save.user), post: String(save.post) });
  })
);

router.delete(
  "/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    assertObjectId(req.params.id, "save id");
    const save = await Save.findById(req.params.id);
    if (!save) throw new HttpError(404, "Saved record not found");
    if (String(save.user) !== String(req.user._id)) throw new HttpError(403, "Not allowed");
    await save.deleteOne();
    res.json({ status: "Ok" });
  })
);

export default router;
