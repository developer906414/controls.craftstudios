# Minecraft Bedrock Controls Hub

<p align="center">
  <img src="https://i.ibb.co/Jw8wBTG1/cs-control-browser-keyart-png.png" alt="CS Controls Browser keyart — Browse · Explore · Control" width="720" />
</p>
<p align="center">
  <img src="https://i.ibb.co/QFG0x6PS/cs-control-browser-logo-png.png" alt="CS Controls Browser logo" width="240" />
</p>


A mobile-first **Minecraft Bedrock Edition & Official Launcher Controls Marketplace** (`Panel A`) and **Developer Studio** (`Panel B`) built with Next.js App Router, Supabase PostgreSQL + Auth + Storage, and permanent OnlyFiles (`expire=0`) hybrid CDN storage.

- **Production URL**: [`cs-control-browser.vercel.app`](https://cs-control-browser.vercel.app)
- **Cloudflare Worker (same app)**: [`cs-control-browser.joooaooo242.workers.dev`](https://cs-control-browser.joooaooo242.workers.dev) — custom domain `controls.craftstudios.site` (pending registrar NS change)
- **Design System**: Authentic Minecraft Bedrock Ore UI & Official Launcher dark theme — **strictly zero glassmorphism**, solid opaque slate/obsidian panels, 3D beveled stone/emerald/gold buttons, pixel-inspired category icons, and a subtle Minecraft night-shadow animated hero backdrop.

## Key Features

1. **Panel A — Controls Marketplace (Normal User Panel)**
   - Curated Homepage (`/`): Hero search, live telemetry, Featured Controls, Trending Right Now, Popular Categories, Most Downloaded, Recently Uploaded, and Top Creators.
   - Explore Directory (`/explore`): Full-text search, category chips, device filter (`Phone`, `Tablet`, `Universal`), version filter, and sorting (`Popular`, `Downloads`, `Highest Rated`, `Newest`).
   - Category Hubs (`/categories` & `/categories/[slug]`): Dedicated pages for `PvP`, `Crystal`, `Bridging`, `Clutch`, `Bedwars`, `Survival`, `Speedrun`, `Parkour`, `Tablet`, `Thumb`, and `Custom`.
   - Individual Control Pages (`/controls/[id]`): Large HUD preview + screenshot gallery + interactive schematic toggle, main pack icon, supported Bedrock versions, instant `.json` or external pack download, creator card, technical specs, related controls, and 1–5 star player reviews.

2. **Panel B — Developer Studio (`/studio`)**
   - Dedicated creator workspace accessible from Profile & Navigation.
   - **4-Step Control Upload Wizard** supporting unlimited uploads, **Save Draft**, **Publish**, live upload progress, and owner-only **Edit / Delete**:
     1. Identity & Category (`name`, `short_description`, `full_description`, `category`, `device`, `version`, `supported_versions`, `tags`)
     2. Visual Assets (16:9 `preview` image + auto-schematic generator, 1:1 `icon` thumbnail, up to 5 optional `screenshots`)
     3. Control Package (`.json` control file upload with schema validation **or** HTTPS external download URL)
     4. Additional Info (`grip_style`, `recommended_sensitivity`, `hud_opacity`, `notes`, `changelog`) & Review/Publish

3. **User Profiles, Avatars & Ratings**
   - Unique `@username`, avatar image upload (`/api/v1/profile/avatar`), bio, social links, password management, and Developer Studio entry in `/profile`.
   - Interactive Creator Profile Modal (`CreatorProfileModal`) and public creator pages (`/users/[username]` and `/u/[username]`).
   - Verified 1–5 star review system (`/api/v1/controls/[id]/reviews`) enforcing 1 review per user per control (`UNIQUE (control_id, user_id)`) with automatic PostgreSQL rating recalculation triggers.

## REST & Launcher API Endpoints

- `GET /api/v1/marketplace/home` — Curated homepage sections, category counts, and top creators
- `GET | POST /api/v1/controls` — Filterable/sortable controls catalog + multi-asset control upload
- `GET | PATCH | DELETE /api/v1/controls/[id]` — Full control details, owner/admin updates, and deletion
- `GET | POST /api/v1/controls/[id]/download` — Atomic download counter + `.json` attachment or external redirect
- `GET | POST | DELETE /api/v1/controls/[id]/reviews` — Paginated reviews & authenticated 1–5 star review upsert
- `GET | PATCH /api/v1/profile` & `POST /api/v1/profile/avatar` — Authenticated user profile & avatar management
- `GET /api/v1/users/[username]` — Public creator profile, aggregate stats, and published controls
- `GET /api/v1/cdn/{files,previews,media}/[filename]` — Permanent hybrid CDN proxy (Supabase Storage + OnlyFiles `expire=0`)
