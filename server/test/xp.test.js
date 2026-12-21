import { test, describe } from "node:test";
import assert from "node:assert/strict";
import {
  DAILY_TREE_CAP, DUPLICATE_RADIUS_M, XP_PER_TREE,
  boundingBox, evaluateXp, haversineMeters, levelFor, parseCoords, startOfDay,
} from "../src/services/xp.js";

const delhi = { lat: 28.6139, lng: 77.209 };

describe("haversineMeters", () => {
  test("same point is 0", () => assert.equal(haversineMeters(delhi, delhi), 0));
  test("Delhi to Mumbai is about 1150 km", () => {
    const km = haversineMeters(delhi, { lat: 19.076, lng: 72.8777 }) / 1000;
    assert.ok(km > 1135 && km < 1165, `got ${km}`);
  });
  test("0.0001 degrees of latitude is about 11 m", () => {
    const m = haversineMeters(delhi, { lat: delhi.lat + 0.0001, lng: delhi.lng });
    assert.ok(m > 10.5 && m < 11.7, `got ${m}`);
  });
});

describe("boundingBox", () => {
  test("contains every point within the radius", () => {
    const box = boundingBox(delhi.lat, delhi.lng, DUPLICATE_RADIUS_M);
    for (const bearing of [0, 45, 90, 135, 180, 225, 270, 315]) {
      const r = (bearing * Math.PI) / 180;
      const p = { lat: delhi.lat + (24 * Math.cos(r)) / 111320, lng: delhi.lng + (24 * Math.sin(r)) / (111320 * Math.cos((delhi.lat * Math.PI) / 180)) };
      assert.ok(p.lat >= box.minLat && p.lat <= box.maxLat && p.lng >= box.minLng && p.lng <= box.maxLng, `bearing ${bearing}`);
    }
  });
});

describe("evaluateXp", () => {
  const gps = { ...delhi, accuracy: 12 };
  test("good GPS and a new spot earns XP", () => {
    assert.deepEqual(evaluateXp({ coords: gps }), { xp: XP_PER_TREE, reason: "earned" });
  });
  test("no GPS earns nothing", () => assert.deepEqual(evaluateXp({ coords: null }), { xp: 0, reason: "no_location" }));
  test("poor accuracy earns nothing", () => {
    assert.equal(evaluateXp({ coords: { ...delhi, accuracy: 850 } }).reason, "poor_accuracy");
  });
  test("accuracy unknown is allowed", () => assert.equal(evaluateXp({ coords: delhi }).reason, "earned"));
  test("same spot again (within 25 m) is not a new tree", () => {
    const near = { lat: delhi.lat + 0.00005, lng: delhi.lng }; // ~5.5 m
    assert.equal(evaluateXp({ coords: gps, nearbyTrees: [near] }).reason, "already_logged_here");
  });
  test("a spot 100 m away is a new tree", () => {
    const far = { lat: delhi.lat + 0.0009, lng: delhi.lng }; // ~100 m
    assert.equal(evaluateXp({ coords: gps, nearbyTrees: [far] }).reason, "earned");
  });
  test("daily cap", () => {
    assert.equal(evaluateXp({ coords: gps, treesLast24h: DAILY_TREE_CAP - 1 }).reason, "earned");
    assert.equal(evaluateXp({ coords: gps, treesLast24h: DAILY_TREE_CAP }).reason, "daily_limit");
  });
});

describe("parseCoords", () => {
  test("none sent = null", () => assert.equal(parseCoords({}), null));
  test("parses strings from multipart", () => {
    assert.deepEqual(parseCoords({ lat: "28.6", lng: "77.2", accuracy: "15" }), { lat: 28.6, lng: 77.2, accuracy: 15 });
  });
  test("rejects half a pair and out-of-range values", () => {
    assert.throws(() => parseCoords({ lat: "28" }), /both/);
    assert.throws(() => parseCoords({ lat: "91", lng: "10" }), /Latitude/);
    assert.throws(() => parseCoords({ lat: "10", lng: "181" }), /Longitude/);
    assert.throws(() => parseCoords({ lat: "abc", lng: "10" }), /Latitude/);
  });
});

describe("levelFor / startOfDay", () => {
  test("levels", () => {
    assert.equal(levelFor(0).level, 1);
    assert.equal(levelFor(49).level, 1);
    assert.equal(levelFor(50).level, 2);
    assert.equal(levelFor(50).title, "Sprout");
    assert.equal(levelFor(10000).title, "Forest guardian");
  });
  test("start of day in India (UTC+5:30, offset -330)", () => {
    // 2026-12-21 20:00 UTC is 01:30 on the 22nd in India -> day started 2026-12-21 18:30 UTC
    const d = startOfDay(new Date("2026-12-21T20:00:00Z"), -330);
    assert.equal(d.toISOString(), "2026-12-21T18:30:00.000Z");
  });
});
