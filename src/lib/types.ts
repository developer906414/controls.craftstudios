export const CONTROL_CATEGORIES = [
  'PvP',
  'Survival',
  'Clutch',
  'Bridging',
  'Crystal',
  'Bedwars',
  'Speedrun',
  'Parkour',
  'Redstone',
  'Other',
] as const;

export type ControlCategory = (typeof CONTROL_CATEGORIES)[number];

export interface CategoryMeta {
  id: ControlCategory;
  slug: string;
  title: string;
  tagline: string;
  description: string;
  accentHex: string;
  badgeBg: string;
  iconKey:
    | 'sword'
    | 'pickaxe'
    | 'bucket'
    | 'blocks'
    | 'crystal'
    | 'bed'
    | 'timer'
    | 'feather'
    | 'redstone'
    | 'compass';
}

export const CATEGORY_METADATA: CategoryMeta[] = [
  {
    id: 'PvP',
    slug: 'pvp',
    title: 'PvP Combat',
    tagline: 'Claw HUDs for combos, strafing & instant aim',
    description:
      'Competitive 3-finger, 4-finger, and 5-finger Minecraft combat layouts built for zero-latency sprint resets, strafe combos, and precision crosshair tracking.',
    accentHex: '#E04646',
    badgeBg: '#3A191B',
    iconKey: 'sword',
  },
  {
    id: 'Clutch',
    slug: 'clutch',
    title: 'Block & Water Clutch',
    tagline: 'Reflex hotbar slots for MLG saves & extensions',
    description:
      'High-speed reflex HUD configurations featuring oversized right-thumb place zones and instant hotbar swap buttons for MLG water buckets and 5-block extensions.',
    accentHex: '#3AB3DA',
    badgeBg: '#152B36',
    iconKey: 'bucket',
  },
  {
    id: 'Bridging',
    slug: 'bridging',
    title: 'Godbridge & Telly',
    tagline: 'Precision sneak-place timing & movement pads',
    description:
      'Engineered for speedbridging, jump-bridging, and Telly bridging on touchscreens with separated sneak toggles and locked placement ergonomics.',
    accentHex: '#52A535',
    badgeBg: '#1B3018',
    iconKey: 'blocks',
  },
  {
    id: 'Bedwars',
    slug: 'bedwars',
    title: 'Bedwars & Skywars',
    tagline: 'Fast shop access, fireball throws & rush HUDs',
    description:
      'All-round tournament layouts tailored for Hypixel/Hive/Lifeboat Bedwars, Treasure Wars, and Skywars rushing with quick inventory and drop triggers.',
    accentHex: '#F05454',
    badgeBg: '#381B22',
    iconKey: 'bed',
  },
  {
    id: 'Crystal',
    slug: 'crystal',
    title: 'Crystal & Anchor',
    tagline: 'Multi-slot obsidian, crystal & totem switching',
    description:
      'High-APM multi-finger layouts optimized for End Crystal, Respawn Anchor, and instant offhand Totem hotkeys on phones and tablets.',
    accentHex: '#B36BFF',
    badgeBg: '#2B1B3D',
    iconKey: 'crystal',
  },
  {
    id: 'Survival',
    slug: 'survival',
    title: 'Survival & Hardcore',
    tagline: 'Clean, ergonomic HUDs for long play sessions',
    description:
      'Comfortable, low-fatigue survival layouts with unobstructed viewports, quick crouch/elytra triggers, and intuitive inventory reach.',
    accentHex: '#6CC349',
    badgeBg: '#1C3119',
    iconKey: 'pickaxe',
  },
  {
    id: 'Speedrun',
    slug: 'speedrun',
    title: 'Speedrunning',
    tagline: 'Rapid crafting, pearl throws & bastion routing',
    description:
      'Streamlined layouts built for Any% Glitchless speedruns with instant F5 perspective toggle, quick drop, and pearl/bed hotbar reach.',
    accentHex: '#FFAA00',
    badgeBg: '#362711',
    iconKey: 'timer',
  },
  {
    id: 'Parkour',
    slug: 'parkour',
    title: 'Parkour & Movement',
    tagline: 'Neo jumps, headhitters & frame-tight momentum',
    description:
      'Ultra-responsive movement D-Pads and dual sprint-jump triggers designed for neo jumps, momentum chaining, and Neo/Tower parkour maps.',
    accentHex: '#4AEDD9',
    badgeBg: '#14312E',
    iconKey: 'feather',
  },
  {
    id: 'Redstone',
    slug: 'redstone',
    title: 'Building & Redstone',
    tagline: 'Precision block placement, pick-block & fly HUDs',
    description:
      'Builder and technical Redstone HUDs with fine-grained crouch-place controls, Creative flight verticality buttons, and clean camera visibility.',
    accentHex: '#D94141',
    badgeBg: '#361818',
    iconKey: 'redstone',
  },
  {
    id: 'Other',
    slug: 'other',
    title: 'Custom & Experimental',
    tagline: 'Specialty shader, addon & hybrid controller setups',
    description:
      'Unique community HUD experiments, mini-game layouts, roleplay interfaces, and hybrid gyro/controller configurations.',
    accentHex: '#9BA3B0',
    badgeBg: '#23262E',
    iconKey: 'compass',
  },
];

export function getCategoryBySlug(slug: string): CategoryMeta | undefined {
  const clean = slug.trim().toLowerCase();
  return CATEGORY_METADATA.find(
    (c) => c.slug === clean || c.id.toLowerCase() === clean
  );
}

export const DEVICE_TYPES = ['phone', 'tablet', 'universal'] as const;
export type DeviceType = (typeof DEVICE_TYPES)[number];

export type UserRole = 'user' | 'creator' | 'admin';
export type ControlStatus = 'published' | 'draft';
export type DownloadSourceType = 'file' | 'link' | 'both';

export interface HudButtonPreview {
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  isRound?: boolean;
}

export interface LayoutSummary {
  version?: number | string;
  buttonCount: number;
  buttons: HudButtonPreview[];
}

export interface AdditionalControlInfo {
  grip_style?: string;
  hud_opacity?: string;
  recommended_sensitivity?: string;
  changelog?: string;
  notes?: string;
}

export interface UserProfile {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  bio: string;
  role: UserRole;
  created_at: string;
  updated_at?: string;
}

export interface CreatorStats {
  published_controls: number;
  draft_controls: number;
  total_downloads: number;
  total_ratings: number;
  avg_rating: number;
}

export interface ControlRow {
  uid: string;
  id: string;
  slug: string | null;
  user_id: string | null;
  author: string;
  title: string;
  description: string;
  short_description: string;
  full_description: string;
  device_type: DeviceType;
  category: ControlCategory;
  downloads: number;
  file_size_bytes: number;
  preview_size_bytes: number;
  button_count: number;
  layout_summary: LayoutSummary;
  storage_provider: 'hybrid' | 'onlyfiles' | 'supabase' | 'external';
  onlyfiles_file_id: string | null;
  onlyfiles_file_name: string | null;
  onlyfiles_preview_id: string | null;
  onlyfiles_preview_name: string | null;
  supabase_file_path: string | null;
  supabase_preview_path: string | null;
  preview_url: string;
  icon_url: string | null;
  screenshots: string[];
  download_url: string;
  external_download_url: string | null;
  download_source_type: DownloadSourceType;
  additional_info: AdditionalControlInfo;
  status: ControlStatus;
  is_featured: boolean;
  rating_avg: number;
  rating_count: number;
  created_at: string;
  updated_at: string;
}

export interface PublicControlItem {
  id: string;
  slug?: string | null;
  title: string;
  author: string;
  author_username?: string;
  author_avatar_url?: string | null;
  author_role?: UserRole;
  description: string;
  short_description: string;
  full_description: string;
  category: ControlCategory;
  device_type: DeviceType;
  downloads: number;
  button_count: number;
  file_size_bytes: number;
  layout_summary?: LayoutSummary;
  user_id?: string | null;
  preview_url: string;
  icon_url: string;
  screenshots: string[];
  download_url: string;
  external_download_url?: string | null;
  download_source_type: DownloadSourceType;
  additional_info: AdditionalControlInfo;
  status: ControlStatus;
  is_featured: boolean;
  rating_avg: number;
  rating_count: number;
  created_at: string;
  updated_at?: string;
}

export interface ControlReviewItem {
  id: string;
  control_id: string;
  user_id: string;
  rating: number;
  review_text: string;
  created_at: string;
  updated_at: string;
  reviewer: {
    id: string;
    username: string;
    display_name: string;
    avatar_url: string | null;
    role: UserRole;
  };
}

export interface ControlsApiResponse {
  status: 'success' | 'error';
  data: PublicControlItem[];
  pagination?: {
    page: number;
    limit: number;
    total: number;
    total_pages: number;
  };
  message?: string;
}
