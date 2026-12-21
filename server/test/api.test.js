import { test, before, after, describe } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import request from "supertest";

process.env.JWT_SECRET = "test-secret-test-secret-test-secret-123456";
process.env.CLIENT_ORIGIN = "http://localhost:5173";
delete process.env.CLOUDINARY_URL; // tests store images on local disk

const { createApp } = await import("../src/app.js");
const { UPLOAD_DIR } = await import("../src/utils/storage.js");
const fs = await import("node:fs/promises");
const app = createApp();

// 1x1 transparent PNG
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64"
);

// ---------------------------------------------------------------
// No database needed: validation, auth guards, CORS
// ---------------------------------------------------------------
describe("guards (no DB)", () => {
  test("health", async () => {
    const res = await request(app).get("/api/health");
    assert.equal(res.status, 200);
  });

  test("unknown route is 404", async () => {
    assert.equal((await request(app).get("/api/nope")).status, 404);
  });

  test("malformed ids are rejected before touching the DB", async () => {
    assert.equal((await request(app).get("/api/posts/not-an-id")).status, 400);
    assert.equal((await request(app).get("/api/users/not-an-id")).status, 400);
    assert.equal((await request(app).get("/api/posts?cursor=zzz")).status, 400);
  });

  test("write endpoints need a token", async () => {
    assert.equal((await request(app).post("/api/posts")).status, 401);
    assert.equal((await request(app).put("/api/posts/x/likes").send({ likesArray: [] })).status, 401);
    assert.equal((await request(app).post("/api/saves").send({})).status, 401);
    assert.equal((await request(app).get("/api/auth/me")).status, 401);
  });

  test("garbage token is rejected", async () => {
    const res = await request(app).get("/api/auth/me").set("Authorization", "Bearer abc.def.ghi");
    assert.equal(res.status, 401);
  });

  test("signup validates input", async () => {
    const res = await request(app).post("/api/auth/signup").send({ name: "A", email: "bad", password: "123" });
    assert.equal(res.status, 400);
  });

  test("CORS only allows configured origins", async () => {
    const ok = await request(app).get("/api/health").set("Origin", "http://localhost:5173");
    assert.equal(ok.headers["access-control-allow-origin"], "http://localhost:5173");
    const bad = await request(app).get("/api/health").set("Origin", "https://evil.example");
    assert.equal(bad.headers["access-control-allow-origin"], undefined);
  });
});

// ---------------------------------------------------------------
// Full flow against an in-memory MongoDB. Skipped when mongod can't
// be downloaded/started (e.g. offline sandbox).
// ---------------------------------------------------------------
let mongod = null;
try {
  const { MongoMemoryServer } = await import("mongodb-memory-server");
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  await mongoose.connection.syncIndexes();
} catch (err) {
  console.warn("Skipping DB integration tests:", err.message.split("\n")[0]);
}

describe("full flow (needs MongoDB)", { skip: !mongod }, () => {
  const users = {};

  async function signup(key) {
    const body = { name: `User ${key}`, username: `user_${key}`, email: `${key}@example.com`, password: "password123" };
    const s = await request(app).post("/api/auth/signup").send(body);
    assert.equal(s.status, 201);
    assert.equal(s.body.email, body.email);
    const l = await request(app).post("/api/auth/login").send({ email: body.email, password: body.password });
    assert.equal(l.status, 200);
    users[key] = { id: l.body.user.$id, token: l.body.token };
  }
  const as = (key) => ({ Authorization: `Bearer ${users[key].token}` });

  after(async () => {
    await mongoose.disconnect();
    await mongod.stop();
    await fs.rm(UPLOAD_DIR, { recursive: true, force: true });
  });

  test("auth", async () => {
    await signup("alice");
    await signup("bob");

    const dup = await request(app)
      .post("/api/auth/signup")
      .send({ name: "Alice 2", username: "other", email: "alice@example.com", password: "password123" });
    assert.equal(dup.status, 409);

    const bad = await request(app).post("/api/auth/login").send({ email: "alice@example.com", password: "wrong-password" });
    assert.equal(bad.status, 401);

    const me = await request(app).get("/api/auth/me").set(as("alice"));
    assert.equal(me.status, 200);
    assert.equal(me.body.$id, users.alice.id);
    assert.equal(me.body.passwordHash, undefined);
    assert.deepEqual(me.body.posts, []);
  });

  test("posts, likes, saves, permissions", async () => {
    const create = await request(app)
      .post("/api/posts")
      .set(as("alice"))
      .field("caption", "Planted a mango tree")
      .field("location", "Delhi")
      .field("tags", "tree, green")
      .attach("file", PNG, { filename: "t.png", contentType: "image/png" });
    assert.equal(create.status, 201);
    const post = create.body;
    assert.equal(post.creator.$id, users.alice.id);
    assert.deepEqual(post.tags, ["tree", "green"]);

    // non-image upload is rejected
    const notImg = await request(app)
      .post("/api/posts")
      .set(as("alice"))
      .field("caption", "not an image")
      .attach("file", Buffer.from("hello"), { filename: "a.txt", contentType: "text/plain" });
    assert.equal(notImg.status, 400);

    const recent = await request(app).get("/api/posts/recent");
    assert.equal(recent.body.documents.length, 1);

    const search = await request(app).get("/api/posts/search?q=mango");
    assert.equal(search.body.documents.length, 1);

    // like by bob; bob cannot like on behalf of alice
    const liked = await request(app)
      .put(`/api/posts/${post.$id}/likes`)
      .set(as("bob"))
      .send({ likesArray: [users.bob.id, users.alice.id] });
    assert.deepEqual(liked.body.likes.map((l) => l.$id), [users.bob.id]);
    const unliked = await request(app).put(`/api/posts/${post.$id}/likes`).set(as("bob")).send({ likesArray: [] });
    assert.equal(unliked.body.likes.length, 0);

    // save / unsave
    const saved = await request(app).post("/api/saves").set(as("bob")).send({ postId: post.$id });
    assert.equal(saved.status, 201);
    const meBob = await request(app).get("/api/auth/me").set(as("bob"));
    assert.equal(meBob.body.save.length, 1);
    assert.equal(meBob.body.save[0].post.$id, post.$id);
    assert.equal((await request(app).delete(`/api/saves/${saved.body.$id}`).set(as("alice"))).status, 403);
    assert.equal((await request(app).delete(`/api/saves/${saved.body.$id}`).set(as("bob"))).status, 200);

    // only the owner can edit / delete
    assert.equal(
      (await request(app).put(`/api/posts/${post.$id}`).set(as("bob")).field("caption", "hacked caption")).status,
      403
    );
    assert.equal((await request(app).delete(`/api/posts/${post.$id}`).set(as("bob"))).status, 403);

    const edit = await request(app).put(`/api/posts/${post.$id}`).set(as("alice")).field("caption", "Planted two trees");
    assert.equal(edit.status, 200);
    assert.equal(edit.body.caption, "Planted two trees");
    assert.equal(edit.body.imageId, post.imageId); // no new file = same image

    // pagination
    const page = await request(app).get("/api/posts?limit=9");
    assert.equal(page.body.documents.length, 1);
    const next = await request(app).get(`/api/posts?cursor=${post.$id}`);
    assert.equal(next.body.documents.length, 0);

    const del = await request(app).delete(`/api/posts/${post.$id}`).set(as("alice"));
    assert.equal(del.status, 200);
    assert.equal((await request(app).get(`/api/posts/${post.$id}`)).status, 404);
  });

  test("profile update", async () => {
    const res = await request(app)
      .patch(`/api/users/${users.alice.id}`)
      .set(as("alice"))
      .field("name", "Alice Updated")
      .field("bio", "I plant trees")
      .attach("file", PNG, { filename: "a.png", contentType: "image/png" });
    assert.equal(res.status, 200);
    assert.equal(res.body.name, "Alice Updated");
    assert.ok(res.body.imageUrl);

    const other = await request(app).patch(`/api/users/${users.alice.id}`).set(as("bob")).field("name", "Mallory");
    assert.equal(other.status, 403);

    const list = await request(app).get("/api/users");
    assert.equal(list.body.documents.length, 2);
    assert.equal(list.body.documents[0].email, undefined); // emails never leak in public lists
  });
  test("GPS posts earn XP once per spot, and stats follow", async () => {
    const mk = (key, fields) => {
      let r = request(app).post("/api/posts").set(as(key)).field("caption", "Planted a neem tree");
      for (const [k, v] of Object.entries(fields)) r = r.field(k, String(v));
      return r.attach("file", PNG, { filename: "t.png", contentType: "image/png" });
    };

    const first = await mk("alice", { lat: 28.6139, lng: 77.209, accuracy: 10, location: "Lodhi Garden" });
    assert.equal(first.status, 201);
    assert.equal(first.body.xp, 10);
    assert.equal(first.body.xpReason, "earned");
    assert.equal(first.body.location, "Lodhi Garden"); // typed place name is kept, not replaced by coordinates
    assert.equal(first.body.lat, 28.614); // public coordinates are rounded

    const again = await mk("alice", { lat: 28.61391, lng: 77.20901, accuracy: 10 });
    assert.equal(again.body.xp, 0);
    assert.equal(again.body.xpReason, "already_logged_here");

    // a different user at the same spot is not blocked
    const other = await mk("bob", { lat: 28.6139, lng: 77.209, accuracy: 10 });
    assert.equal(other.body.xp, 10);

    assert.equal((await mk("alice", { lat: 28.7, lng: 77.3, accuracy: 900 })).body.xpReason, "poor_accuracy");
    assert.equal((await mk("alice", {})).body.xpReason, "no_location");
    assert.equal((await mk("alice", { lat: 200, lng: 77 })).status, 400);

    const profile = await request(app).get(`/api/users/${users.alice.id}`);
    assert.equal(profile.body.xp, 10);
    assert.equal(profile.body.trees, 1);
    assert.equal(profile.body.level, 1);

    const board = await request(app).get("/api/users");
    assert.equal(board.body.documents[0].xp >= board.body.documents[1].xp, true);

    const community = await request(app).get("/api/stats/community?tz=-330");
    assert.equal(community.body.total, 2);
  });
});
