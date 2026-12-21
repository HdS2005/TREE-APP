import jwt from "jsonwebtoken";
import config from "../config.js";
import User from "../models/User.js";
import { HttpError, asyncHandler } from "../utils/http.js";

export const signToken = (userId) => jwt.sign({ sub: String(userId) }, config.jwtSecret, { expiresIn: config.jwtExpiresIn });

export const requireAuth = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) throw new HttpError(401, "Not authenticated");

  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret);
  } catch {
    throw new HttpError(401, "Invalid or expired token");
  }

  const user = await User.findById(payload.sub);
  if (!user) throw new HttpError(401, "User no longer exists");
  req.user = user;
  next();
});
