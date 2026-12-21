import { Router } from "express";
import bcrypt from "bcryptjs";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import User from "../models/User.js";
import Post from "../models/Post.js";
import Save from "../models/Save.js";
import { requireAuth, signToken } from "../middleware/auth.js";
import { HttpError, asyncHandler } from "../utils/http.js";
import { privateUser, serializePost } from "../utils/serialize.js";

const router = Router();

// Slows down password guessing and signup spam
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many attempts, try again in a few minutes" },
});

const signupSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  username: z.string().trim().min(2, "Username must be at least 2 characters").max(40),
  email: z.string().trim().email("Invalid email"),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
});

const loginSchema = z.object({
  email: z.string().trim().email("Invalid email"),
  password: z.string().min(1).max(128),
});

router.post(
  "/signup",
  authLimiter,
  asyncHandler(async (req, res) => {
    const data = signupSchema.parse(req.body);
    const passwordHash = await bcrypt.hash(data.password, 12);
    const user = await User.create({
      name: data.name,
      username: data.username,
      email: data.email,
      passwordHash,
    });
    res.status(201).json(privateUser(user));
  })
);

router.post(
  "/login",
  authLimiter,
  asyncHandler(async (req, res) => {
    const { email, password } = loginSchema.parse(req.body);
    const user = await User.findOne({ email: email.toLowerCase() }).select("+passwordHash");
    // Same message for unknown email and wrong password
    const ok = user && (await bcrypt.compare(password, user.passwordHash));
    if (!ok) throw new HttpError(401, "Invalid email or password");
    res.json({ token: signToken(user._id), user: privateUser(user) });
  })
);

// Current user with their posts, liked posts and saved posts (what the UI's context expects)
router.get(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    const me = req.user;
    const [posts, liked, saves] = await Promise.all([
      Post.find({ creator: me._id }).sort({ createdAt: -1 }).populate("creator"),
      Post.find({ likes: me._id }).sort({ createdAt: -1 }).populate("creator"),
      Save.find({ user: me._id })
        .sort({ createdAt: 1 })
        .populate({ path: "post", populate: { path: "creator" } }),
    ]);

    res.json({
      ...privateUser(me),
      posts: posts.map(serializePost),
      liked: liked.map(serializePost),
      // Drop saves whose post was deleted
      save: saves
        .filter((s) => s.post)
        .map((s) => ({ $id: String(s._id), post: serializePost(s.post) })),
    });
  })
);

export default router;
