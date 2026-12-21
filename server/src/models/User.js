import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    username: { type: String, required: true, trim: true, lowercase: true, minlength: 2, maxlength: 40, unique: true },
    email: { type: String, required: true, trim: true, lowercase: true, unique: true },
    passwordHash: { type: String, required: true, select: false },
    imageUrl: { type: String, default: "" },
    imageId: { type: String, default: "" },
    bio: { type: String, default: "", maxlength: 500 },
  },
  { timestamps: true }
);

export default mongoose.model("User", userSchema);
