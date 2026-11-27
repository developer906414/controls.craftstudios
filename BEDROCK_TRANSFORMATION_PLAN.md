# Minecraft Bedrock Controls Hub — Architecture Analysis & Transformation Plan

## 1. Deep Audit of Existing Project
- **Framework**: Next.js `16.4.6` (App Router, React 19, TypeScript, Tailwind CSS 3.4).
- **Database & Auth**: Live Supabase PostgreSQL 17 project `cs-control-browser` (`ybqacpexauxawbnhzvon`, `ap-south-1` Mumbai).
  - Existing tables: `public.profiles` (2 users: `CraftStudios` & `ROHIT_45`), `public.controls` (5 live controls), `public.control_download_logs`.
  - Existing triggers & RPCs: `handle_new_user()`, `protect_control_immutable_fields()`, `increment_control_download()`.
- **Storage Architecture**: Hybrid permanent storage combining **OnlyFiles API (`expire=0`)** + **Supabase Storage** (`control-files`, `control-previews`) served via `/api/v1/cdn/files/[filename]` and `/api/v1/cdn/previews/[filename]`.
- **Current Gaps Identified**:
  1. Single-page layout (`ControlBrowserApp.tsx`) using generic slate/emerald glassmorphism (`backdrop-blur`) instead of authentic solid-bevel **Minecraft Bedrock OreUI / Launcher** visual design.
  2. No dedicated routes for Individual Control Pages (`/controls/[id]`), Categories (`/categories`, `/categories/[slug]`), Explore (`/explore`), Public Creator Profiles (`/users/[username]`), Account Settings (`/profile`), or separated **Developer Studio (`/studio`)**.
  3. Missing database support for:
     - 1–5 Star Ratings & Written Reviews (`public.control_reviews` + automatic `rating_avg` & `rating_count` aggregation trigger).
     - Extended Control Marketplace fields: `short_description`, `full_description`, `supported_versions` (`text[]`), `icon_url`, `screenshots` (`jsonb`), `external_download_url`, `additional_info` (`jsonb`), `status` (`'published' | 'draft'`), `is_featured` (`boolean`).
     - Extended User Profile & RBAC fields: `bio`, `role` (`'user' | 'creator' | 'admin'`), avatar upload storage (`avatars` & `control-media` buckets).

---

## 2. Database & Backend Upgrade Plan (100% Additive & Backward-Compatible)
1. **`public.profiles` Enhancements**:
   - Add `bio text NOT NULL DEFAULT ''`, `role text NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'creator', 'admin'))`, `updated_at timestamptz NOT NULL DEFAULT now()`.
   - Promote existing accounts (`ROHIT_45` and `CraftStudios`) to `'admin'` / `'creator'` roles.
2. **`public.controls` Enhancements**:
   - Expand `category` check constraint to include `'Parkour'` and `'Redstone'` alongside `'PvP'`, `'Survival'`, `'Clutch'`, `'Bridging'`, `'Crystal'`, `'Bedwars'`, `'Speedrun'`, `'Other'`.
   - Expand `description` limit and add `short_description` (`<= 180`), `full_description` (`<= 6000`), `supported_versions text[]`, `icon_url text`, `screenshots jsonb` (array of permanent CDN URLs), `external_download_url text`, `download_source_type text` (`'file' | 'link'`), `additional_info jsonb`, `status text` (`'published' | 'draft'`), `is_featured boolean`, `rating_avg numeric(3,2)`, `rating_count integer`.
   - Update RLS so public `SELECT` sees `status = 'published'` while owners (`auth.uid() = user_id`) and admins also see `'draft'` controls.
   - Update `protect_control_immutable_fields()` trigger so non-service-role clients cannot spoof `downloads`, `rating_avg`, `rating_count`, or `is_featured` (unless `role = 'admin'`).
3. **`public.control_reviews` Table + Aggregation Trigger**:
   - Columns: `id uuid`, `control_id text REFERENCES public.controls(id) ON DELETE CASCADE`, `user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE`, `rating smallint CHECK (rating BETWEEN 1 AND 5)`, `review_text text`, `created_at`, `updated_at`, `UNIQUE (control_id, user_id)`.
   - Trigger `recalculate_control_rating()` automatically updates `controls.rating_avg` and `controls.rating_count` on `INSERT`, `UPDATE`, or `DELETE`.
4. **Storage Buckets & Media Upload API**:
   - Add `control-media` (icons & gallery screenshots) and `avatars` (profile pictures) buckets with strict RLS + hybrid OnlyFiles (`expire=0`) permanent backup and `/api/v1/cdn/media/[id]` raw byte streaming.
5. **New & Upgraded API Routes**:
   - `GET / POST /api/v1/controls` — Backward-compatible Launcher API + full multi-field upload, drafts, versions, external download URL, icon & screenshots, sort by `popular | downloads | rating | newest | featured`.
   - `GET / PATCH / DELETE /api/v1/controls/[id]` — Full control details, owner/admin edit (including Draft -> Publish & media updates), owner/admin delete.
   - `POST /api/v1/controls/[id]/download` — Atomic download tracking returning control's configured `download_url` (CDN file or external link).
   - `GET / POST / DELETE /api/v1/controls/[id]/reviews` — Fetch reviews with reviewer profiles, upsert 1–5 star rating + written review (prevents duplicates, allows user to update own rating), delete own/admin review.
   - `GET / PATCH /api/v1/profile` & `POST /api/v1/profile/avatar` — Authenticated account management, unique username check/update, avatar upload.
   - `GET /api/v1/users/[username]` — Public creator profile + aggregated downloads, ratings, and published controls.
   - `GET /api/v1/marketplace/home` — Aggregated fast payload for Homepage (Featured, Trending, Most Downloaded, Recently Uploaded, Category Counts, Top Creators).

---

## 3. Design System: Minecraft Bedrock "Ore UI" + Launcher Dark Theme (Zero Glassmorphism)
- **Zero `backdrop-blur` or translucent glass**: Every card, navbar, modal, bottom bar, and button uses solid opaque layered surfaces with authentic 2px/4px pixel-bevel borders (`box-shadow` hard pixel ledges).
- **Color Palette**:
  - Deepslate Background: `#111214` / `#16181C`
  - OreUI Surface: `#1E2025` / `#262930` with `#383C46` top highlight & `#0D0E11` bottom bevel
  - Creeper Primary Button: `#3C8527` (`#52A535` highlight, `#235116` 4px bottom lip)
  - Gold XP Rating: `#FFAA00`
  - Diamond Badge: `#3AB3DA`
- **Mobile-First Navigation**:
  - Dedicated 5-item bottom bar on smartphones (`Home`, `Explore`, `Categories`, `Studio`, `Profile`), zero horizontal overflow, 48px touch targets, bottom-sheet filters and profile previews.
- **Minecraft Animated Background**:
  - Lightweight looping Minecraft voxel night-shadow & torch-ember animated `.gif` (`/images/mc-shadow-bg.gif`) behind dark readability vignette on the Homepage Hero.
