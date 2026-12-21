# NewTree backend

Appwrite is gone. The app now talks to its own API in `server/`:
Express + MongoDB (Mongoose) + JWT auth. Images go to Cloudinary (or `server/uploads` in local dev).

## Run locally

1. Create a free MongoDB Atlas cluster (M0) and copy the connection string.
2. `cd server && cp .env.example .env`, then fill `MONGODB_URI` and `JWT_SECRET` (32+ random chars).
3. `npm install && npm run dev` (API on http://localhost:5000)
4. In another terminal, from the project root: `npm install && npm run dev`
   (frontend reads `VITE_API_URL` from `.env`, default `http://localhost:5000/api`).

`cd server && npm test` runs the API tests. The full-flow tests need MongoDB and download a
temporary one automatically; without internet they skip and only the guard tests run.

## Deploy (all free tiers)

**Backend on Render** (Web Service, root directory `server`, build `npm install`, start `npm start`).
Env vars: `MONGODB_URI`, `JWT_SECRET`, `CLIENT_ORIGIN` (your Vercel URL, no trailing slash),
`CLOUDINARY_URL`, `NODE_ENV=production`. In Atlas > Network Access allow `0.0.0.0/0`.

**Images on Cloudinary**: free account, copy the "API environment variable" into `CLOUDINARY_URL`.
(Render's disk is wiped on restart, so Cloudinary is required in production.)

**Frontend on Vercel**: add env var `VITE_API_URL=https://<your-render-app>.onrender.com/api`, redeploy.

Render's free tier sleeps after inactivity, so the first request can take ~30-50s. Ping `/api/health`
before sharing the link with a recruiter.

## API

| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | /api/auth/signup | no | name, username, email, password |
| POST | /api/auth/login | no | returns `{ token, user }` |
| GET | /api/auth/me | yes | user + posts, liked, save |
| GET | /api/users, /api/users/:id | no | leaderboard / profile |
| PATCH | /api/users/:id | owner | multipart: name, bio, file |
| GET | /api/posts?cursor=&limit= | no | infinite scroll |
| GET | /api/posts/recent, /search?q=, /:id | no | |
| POST | /api/posts | yes | multipart: caption, location, tags, file |
| PUT / DELETE | /api/posts/:id | owner | |
| PUT | /api/posts/:id/likes | yes | body `{ likesArray }`, server only checks your own id |
| POST / DELETE | /api/saves, /api/saves/:id | yes | |

Old Appwrite users and posts are not migrated (that project was deleted), so everyone signs up again.

## GPS, XP and "is this a new tree?"

- When you open **Create Post**, the browser asks for your location (GPS). Posting never depends on it.
- A post earns **10 XP** only if: it has GPS, the GPS accuracy is within 100 m, you haven't already logged a tree within
  25 m of that spot in the last 30 days, and you're under the daily limit of 5 trees.
  Otherwise the post is still published, with a clear message about why it earned no XP.
- Levels: every 50 XP is a level (Seed, Sprout, Sapling, Young tree, Grove keeper, Forest guardian).
- XP, trees and levels are **calculated from the posts** each time, never stored on the user, so they can't drift out of sync.
- The home page "trees planted today / month / year" numbers are real counts (`GET /api/stats/community`).
- Public coordinates are rounded to about 100 m so a home garden isn't pinpointed. Exact values stay in the database for the duplicate check.

**Honest limit:** the coordinates come from the user's device, so someone determined could fake them.
The rules (one tree per spot, daily limit, accuracy check) make cheating tedious, not impossible.
Stronger checks (photo EXIF, a second person confirming) are future work.

## Changing the logo

Replace `public/assets/images/LOGO2.jpg` with your logo (same file name). It updates the sidebar, top bar and the
sign-in/sign-up pages. Also replace the icons in `public/assets/icons/` (favicon, android-chrome, apple-touch-icon) so the browser tab matches.
