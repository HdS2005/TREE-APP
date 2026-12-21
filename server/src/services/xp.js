import { HttpError } from "../utils/http.js";

// ---------------------------------------------------------------------------
// "Is this a new tree?" and XP rules.
//
// A post earns XP only when ALL of these hold:
//   1. it has GPS coordinates,
//   2. the GPS accuracy is good enough (<= MAX_ACCURACY_M),
//   3. the same user has not already logged a tree within DUPLICATE_RADIUS_M in the last DUPLICATE_DAYS days,
//   4. the user hasn't hit the daily cap.
//
// Honest limit: coordinates come from the user's device, so a determined person can fake them.
// These rules make cheating tedious (no repeat farming of one spot, daily cap), not impossible.
// ---------------------------------------------------------------------------
export const XP_PER_TREE = 10;
export const MAX_ACCURACY_M = 100;
export const DUPLICATE_RADIUS_M = 25;
export const DUPLICATE_DAYS = 30;
export const DAILY_TREE_CAP = 5;
export const XP_PER_LEVEL = 50;

const EARTH_RADIUS_M = 6371000;
const toRad = (d) => (d * Math.PI) / 180;

/** Great-circle distance in metres between two {lat, lng} points. */
export function haversineMeters(a, b) {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * A cheap rectangle around a point, used to let the database narrow candidates down
 * before the exact (more expensive) haversine check runs in JS.
 */
export function boundingBox(lat, lng, radiusM) {
  const dLat = radiusM / 111320;
  const dLng = radiusM / (111320 * Math.max(0.01, Math.cos(toRad(lat))));
  return { minLat: lat - dLat, maxLat: lat + dLat, minLng: lng - dLng, maxLng: lng + dLng };
}

/** Reads lat/lng/accuracy from multipart text fields. Returns null when none were sent. */
export function parseCoords(body) {
  const { lat, lng, accuracy } = body;
  const has = (v) => v !== undefined && v !== null && String(v).trim() !== "";
  if (!has(lat) && !has(lng)) return null;
  if (!has(lat) || !has(lng)) throw new HttpError(400, "Send both latitude and longitude");

  const la = Number(lat);
  const ln = Number(lng);
  const ac = has(accuracy) ? Number(accuracy) : undefined;
  if (!Number.isFinite(la) || la < -90 || la > 90) throw new HttpError(400, "Latitude must be between -90 and 90");
  if (!Number.isFinite(ln) || ln < -180 || ln > 180) throw new HttpError(400, "Longitude must be between -180 and 180");
  if (ac !== undefined && (!Number.isFinite(ac) || ac < 0 || ac > 100000)) throw new HttpError(400, "Invalid accuracy");
  return { lat: la, lng: ln, accuracy: ac };
}

/**
 * Pure decision: does this post earn XP?
 * @param coords        {lat, lng, accuracy} or null
 * @param nearbyTrees   this user's earlier XP-earning posts in the last DUPLICATE_DAYS days (candidates, each {lat, lng})
 * @param treesLast24h  how many XP-earning posts this user already made in the last 24 hours
 * @returns {{xp:number, reason:string}}  reason is one of: earned, no_location, poor_accuracy, already_logged_here, daily_limit
 */
export function evaluateXp({ coords, nearbyTrees = [], treesLast24h = 0 }) {
  if (!coords) return { xp: 0, reason: "no_location" };
  if (coords.accuracy !== undefined && coords.accuracy > MAX_ACCURACY_M) return { xp: 0, reason: "poor_accuracy" };
  if (nearbyTrees.some((t) => haversineMeters(coords, t) <= DUPLICATE_RADIUS_M)) return { xp: 0, reason: "already_logged_here" };
  if (treesLast24h >= DAILY_TREE_CAP) return { xp: 0, reason: "daily_limit" };
  return { xp: XP_PER_TREE, reason: "earned" };
}

const LEVEL_TITLES = ["Seed", "Sprout", "Sapling", "Young tree", "Grove keeper", "Forest guardian"];

export function levelFor(xp) {
  const level = 1 + Math.floor(Math.max(0, xp) / XP_PER_LEVEL);
  return {
    level,
    title: LEVEL_TITLES[Math.min(level - 1, LEVEL_TITLES.length - 1)],
    xpIntoLevel: xp % XP_PER_LEVEL,
    xpForNext: XP_PER_LEVEL,
  };
}

/** Start of "today" for a user whose timezone offset (minutes, like JS getTimezoneOffset) is tzOffset. */
export function startOfDay(now, tzOffsetMinutes = 0) {
  const local = new Date(now.getTime() - tzOffsetMinutes * 60000);
  local.setUTCHours(0, 0, 0, 0);
  return new Date(local.getTime() + tzOffsetMinutes * 60000);
}
