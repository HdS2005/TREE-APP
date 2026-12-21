import mongoose from "mongoose";

const postSchema = new mongoose.Schema(
  {
    creator: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    caption: { type: String, required: true, trim: true, maxlength: 2200 },
    imageUrl: { type: String, required: true },
    imageId: { type: String, required: true },
    location: { type: String, default: "", maxlength: 1000 },
    tags: { type: [String], default: [] },
    // GPS captured on the device when the post was made. Optional: a post without GPS is allowed but earns no XP.
    lat: { type: Number, min: -90, max: 90 },
    lng: { type: Number, min: -180, max: 180 },
    accuracy: { type: Number, min: 0 }, // metres, as reported by the device
    xp: { type: Number, default: 0 },
    xpReason: { type: String, default: "no_location" },
    likes: { type: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }], default: [], index: true },
  },
  { timestamps: true }
);

// "this user's recent XP-earning posts" (duplicate-tree check, daily cap, stats)
postSchema.index({ creator: 1, createdAt: -1 });

export default mongoose.model("Post", postSchema);
