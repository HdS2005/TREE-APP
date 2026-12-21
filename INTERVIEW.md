# Explaining NewTree in an interview

## 30-second pitch
> "NewTree is a tree-plantation tracker. You post a photo of the tree you planted, the app captures your GPS location,
> and you earn XP and levels, with a leaderboard. The point is proof and motivation: plantation becomes something visible and
> competitive. Front end is React + TypeScript + Tailwind, back end is my own Express + MongoDB + JWT API. The original back end
> (Appwrite) was deleted for inactivity, so I rebuilt it myself."

## What to explain
1. **Is it a new tree?** Haversine distance between the new GPS point and the user's recent trees (25 m, 30 days).
   The database first narrows candidates with a cheap bounding box on `lat`/`lng`, then the exact distance is checked in code.
2. **XP rules** live in one pure function (`evaluateXp`) with unit tests: GPS present, accuracy <= 100 m, not a duplicate spot, daily cap.
3. **Stats are derived, not stored**: XP, trees and level come from a MongoDB aggregation over posts, so they can't get out of sync.
4. **Privacy**: public coordinates are rounded to ~100 m, exact values stay private.
5. **Auth and security**: JWT, bcrypt, rate limit on login, ownership checks (403), CORS allow-list, server decides likes from the token (nobody can like for someone else).
6. **Graceful GPS**: permission denied, timeout, insecure page, all handled; the user can still post, it just earns no XP.
7. **Real data**: the home page counters come from the database. (They used to be hardcoded; I replaced them.)

## Be honest about limits
- GPS comes from the device, so it can be faked. The rules make that tedious, not impossible.
- Vouchers/rewards are future scope (NGO or brand partnerships), not built.
- Followers/follow was removed because it didn't do anything yet.
- The first load on the free Render tier can take 30-50 seconds (cold start).
