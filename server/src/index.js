import dns from "node:dns";
import mongoose from "mongoose";
import config, { assertConfig } from "./config.js";
import { createApp } from "./app.js";

// Some ISPs/routers fail Atlas's SRV lookup; use public DNS for it
dns.setServers(["8.8.8.8", "1.1.1.1"]);

assertConfig();

await mongoose.connect(config.mongoUri);
console.log("MongoDB connected");

// Make sure unique indexes exist before accepting traffic
await mongoose.connection.syncIndexes();

const app = createApp();
app.listen(config.port, () => {
  console.log(`NewTree API listening on :${config.port}`);
  if (!config.cloudinaryEnabled) console.log("CLOUDINARY_URL not set: images are stored in server/uploads (dev only)");
});
