# Technical Plan: CS Launcher Control Browser & Creator Backend API

## 1. Architecture Overview & Permanent Unlimited Storage Discovery

### Core Stack
- **Frontend & REST API**: **Next.js 15 (App Router, TypeScript, Tailwind CSS)** hosted on **Vercel** with Global Edge Caching.
- **Database & Auth**: **Supabase (`cs-control-browser`, Mumbai `ap-south-1`)** — Email/Password + Discord/Google OAuth ready, backed by PostgreSQL 17 and strict Row Level Security (RLS).
- **Permanent Unlimited Storage Engine (Hybrid OnlyFiles `expire=0` + Supabase Storage + Edge CDN Streamer)**:
  - **Live Research Finding on `https://onlyfiles.com/api`**:
    1. `POST https://api.onlyfiles.com/v1/upload` supports `expire=0` (**Forever / Never Expires**), up to **100 MB/file**, **500 files/hour**, **5,000 files/day**, and **unlimited lifetime storage** with zero API key required.
    2. **Critical Catch Solved**: Standard OnlyFiles links (`https://onlyfiles.com/{id}/{name}`) return an HTML web page with ads and a 5-minute HMAC-signed link (`/dl/{timestamp}.{hmac}/{id}/{name}`). Passing that raw URL directly to CS Launcher would break JSON parsing and `<img />` previews.
    3. **Our Solution (Hybrid Permanent Storage + Direct Edge CDN)**:
       - Every uploaded `.json` layout and `.png/.jpg/.webp` preview is stored **permanently (`expire=0`) on OnlyFiles** AND mirrored to **Supabase Storage** (`control-files` & `control-previews`).
       - Even if Supabase Free Storage (1 GB) ever fills up after thousands of uploads, uploads continue **unlimited forever via OnlyFiles (`expire=0`)**.
       - Our clean Edge CDN endpoints (`/api/v1/cdn/files/ctrl_xxxxx.json` and `/api/v1/cdn/previews/ctrl_xxxxx.webp`) serve **pure raw JSON / raw image bytes** directly (resolving OnlyFiles' signed `/dl/` token server-side when needed and caching at Vercel's Edge CDN with `Cache-Control: public, max-age=31536000, s-maxage=31536000, immutable`).

---

## 2. Database Schema (SQL Tables & RLS Policies)

Full executable SQL is in [`supabase/schema.sql`](./supabase/schema.sql).

| Table / Bucket | Purpose | Key Columns / Constraints | RLS / Security |
| :--- | :--- | :--- | :--- |
| `public.profiles` | Creator user accounts synced from `auth.users` | `id (uuid PK)`, `username`, `display_name`, `avatar_url`, `created_at` | `SELECT`: Public<br>`INSERT/UPDATE`: `auth.uid() = id` |
| `public.controls` | Control layout metadata & permanent CDN links | `uid (uuid PK)`, `id ('ctrl_xxxxxxxx' UNIQUE)`, `user_id`, `author`, `title`, `description`, `device_type` (`phone`/`tablet`/`universal`), `category` (`PvP`, `Survival`, `Clutch`, etc.), `downloads`, `file_size_bytes (<=2MB)`, `preview_size_bytes (<=5MB)`, `button_count`, `layout_summary (jsonb)`, `onlyfiles_file_id`, `supabase_file_path`, `preview_url`, `download_url`, `created_at` | `SELECT`: Public<br>`INSERT`: `auth.uid() = user_id`<br>`UPDATE/DELETE`: `auth.uid() = user_id` + `BEFORE UPDATE` trigger blocking tampering on `downloads`, `id`, `user_id`, and storage paths |
| `public.control_download_logs` | Anti-bot deduplication for download counter | `id`, `control_id`, `fingerprint_hash`, `created_at` | Locked down; accessed only via atomic `SECURITY DEFINER` RPC `increment_control_download()` (5-min per-IP/device cooldown) |
| `storage.buckets` (`control-files`, `control-previews`) | Fast direct mirror storage | `control-files`: max `2 MB`, JSON only<br>`control-previews`: max `5 MB`, PNG/JPG/WebP | Public read; Authenticated write/delete restricted to `(storage.foldername(name))[1] = auth.uid()::text` |

---

## 3. API Route Structure

```text
src/app/api/
└── v1/
    ├── controls/
    │   ├── route.ts                     # GET  /api/v1/controls (?q=, ?tag=, ?device=, ?sort=, ?page=, ?limit=)
    │   │                                # POST /api/v1/controls (Authenticated multipart upload — UNLIMITED uploads for creators!)
    │   └── [id]/
    │       ├── route.ts                 # GET    /api/v1/controls/:id (Single control detail + HUD button summary)
    │       │                            # PATCH  /api/v1/controls/:id (Owner-only edit title/description/category/device)
    │       │                            # DELETE /api/v1/controls/:id (Owner-only delete via RLS)
    │       └── download/
    │           └── route.ts             # POST /api/v1/controls/:id/download (Atomic download counter increment for Launcher)
    └── cdn/
        ├── files/
        │   └── [filename]/route.ts      # GET /api/v1/cdn/files/ctrl_98234.json  (Direct raw JSON stream, Edge-cached, CORS *)
        └── previews/
            └── [filename]/route.ts      # GET /api/v1/cdn/previews/ctrl_98234.webp (Direct raw Image stream, Edge-cached, CORS *)
```

### Launcher Public Response Contract (`GET /api/v1/controls?q=claw&tag=pvp&page=1&limit=20`)
```json
{
  "status": "success",
  "data": [
    {
      "id": "ctrl_98234",
      "title": "4-Finger Claw PvP Pro",
      "author": "PlayerName",
      "category": "PvP",
      "device_type": "phone",
      "description": "Zero-delay 4-finger claw HUD optimized for Crystal & Sword PvP.",
      "downloads": 1420,
      "button_count": 18,
      "preview_url": "https://your-domain.vercel.app/api/v1/cdn/previews/ctrl_98234.png",
      "download_url": "https://your-domain.vercel.app/api/v1/cdn/files/ctrl_98234.json",
      "created_at": "2026-11-27T13:00:00Z"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 1,
    "total_pages": 1
  }
}
```

---

## 4. Zero-Admin Security & Validation Matrix

1. **Strict `.json` File Validation (`<= 2 MB`)**:
   - Verifies `.json` extension and byte size `1..2,097,152`.
   - Parses with `JSON.parse()`, enforces object root, checks max nesting depth (`<= 12`), rejects `__proto__` / `constructor` prototype pollution keys, and scans all string values to block `<script`, `javascript:`, `data:text/html`, `onerror=`, `onload=`, `eval(`.
2. **Strict Image Binary Magic-Byte Validation (`<= 5 MB`)**:
   - Inspects raw file header bytes (`89 50 4E 47` for PNG, `FF D8 FF` for JPG, `52 49 46 46 .... 57 45 42 50` for WebP) — disguised `.html` or `.exe` files are rejected before touching storage.
3. **Creator-Friendly Rate Policy (Unlimited Uploads + Anti-DDoS Burst Shield)**:
   - **No hourly upload cap** on authenticated creators (creators can upload 100+ controls freely).
   - Lightweight IP burst guard prevents automated DDoS floods (`120 req/min` on public reads, `5-min` IP+control dedup on download counter).
4. **XSS & SQL Injection Defense**:
   - Server-side HTML/script tag stripping on `title`, `description`, `author` + PostgreSQL CHECK constraints + Supabase parameterized queries.

---

## 5. UI Wireframe Layout (Web Portal + Launcher Browser Preview)

Interactive visual wireframe is also available at [`docs/ui-wireframe.html`](./docs/ui-wireframe.html).

```text
+--------------------------------------------------------------------------------------------------+
| [CS] CONTROL HUB     [ Browse Layouts ]  [ API Docs ]            [ + Upload Control ] [ @Player ]|
+--------------------------------------------------------------------------------------------------+
|  HERO / SEARCH BAR                                                                               |
|  [ Search "4-finger claw, crystal pvp, telly bridge..."          ] [Device: All v] [Sort: Top v] |
|  Categories: ( All ) ( PvP ) ( Survival ) ( Clutch ) ( Bridging ) ( Crystal ) ( Bedwars )        |
+--------------------------------------------------------------------------------------------------+
|  +-----------------------------+  +-----------------------------+  +---------------------------+ |
|  | [ 16:9 HUD Preview Image ]  |  | [ 16:9 HUD Preview Image ]  |  | [ 16:9 HUD Preview Image ]| |
|  | [PvP]             [Phone]   |  | [Clutch]          [Tablet]  |  | [Bridging]        [Phone] | |
|  | 4-Finger Claw PvP Pro       |  | Telly & MLG Clutch Master   |  | Godbridge 3-Finger HUD    | |
|  | by @CraftPro  •  18 btns    |  | by @SkyKing   •  15 btns    |  | by @BedwarsOP •  14 btns  | |
|  | ⬇ 1,420          [Download] |  | ⬇ 890            [Download] |  | ⬇ 640          [Download] | |
|  +-----------------------------+  +-----------------------------+  +---------------------------+ |
+--------------------------------------------------------------------------------------------------+
|  UPLOAD MODAL / DRAWER (Authenticated Users — Unlimited Uploads)                                 |
|  +--------------------------------------------+  +---------------------------------------------+ |
|  | 1. Drop Control .JSON (Max 2MB, Validated) |  | Live Parsed HUD Preview / Screenshot (<=5MB)| |
|  | 2. Title, Category, Device (Phone/Tablet)  |  | Auto-detects Pojav/CS Launcher buttons &    | |
|  | 3. Description (Sanitized)                 |  | renders interactive HUD canvas if needed!   | |
|  | [ Publish Permanently (No Expiry) ]        |  +---------------------------------------------+ |
|  +--------------------------------------------+                                                  |
+--------------------------------------------------------------------------------------------------+
```
