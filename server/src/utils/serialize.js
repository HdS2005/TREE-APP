// The React app was written against Appwrite's document shape ($id, $createdAt,
// { total, documents }). These helpers keep that shape so the UI barely changes.

const idOf = (v) => String(v?._id ?? v);

export function publicUser(u) {
  if (!u) return null;
  return {
    $id: idOf(u),
    $createdAt: u.createdAt,
    $updatedAt: u.updatedAt,
    name: u.name,
    username: u.username,
    imageUrl: u.imageUrl,
    imageId: u.imageId,
    bio: u.bio,
  };
}

// Only the owner ever sees their own email
export function privateUser(u) {
  return { ...publicUser(u), email: u.email };
}

// `post.creator` must be populated (or an id) before calling this
export function serializePost(p) {
  if (!p) return null;
  const creator = p.creator && p.creator.name !== undefined ? publicUser(p.creator) : { $id: idOf(p.creator) };
  return {
    $id: idOf(p),
    $createdAt: p.createdAt,
    $updatedAt: p.updatedAt,
    caption: p.caption,
    imageUrl: p.imageUrl,
    imageId: p.imageId,
    location: p.location,
    tags: p.tags,
    // Public coordinates are rounded to 3 decimals (about 100 m) so a home garden isn't pinpointed.
    // The exact values stay in the database for the duplicate-tree check.
    lat: typeof p.lat === "number" ? Math.round(p.lat * 1000) / 1000 : null,
    lng: typeof p.lng === "number" ? Math.round(p.lng * 1000) / 1000 : null,
    accuracy: typeof p.accuracy === "number" ? Math.round(p.accuracy) : null,
    xp: p.xp ?? 0,
    xpReason: p.xpReason ?? "no_location",
    creator,
    likes: (p.likes || []).map((l) => ({ $id: idOf(l) })),
  };
}

export const list = (docs, total = docs.length) => ({ total, documents: docs });
