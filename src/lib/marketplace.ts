import { createAdminSupabaseClient } from './supabase/server';
import type {
  AdditionalControlInfo,
  ControlRow,
  PublicControlItem,
  UserProfile,
  UserRole,
} from './types';

function rewriteLocalCdnOrigin(url: string | null | undefined, origin: string): string {
  if (!url) return '';
  const idx = url.indexOf('/api/v1/cdn/');
  if (idx !== -1) {
    return `${origin}${url.slice(idx)}`;
  }
  return url;
}

export function formatControlRow(
  row: ControlRow,
  origin: string,
  profile?: Pick<UserProfile, 'username' | 'display_name' | 'avatar_url' | 'role'> | null,
  includeExtended = true
): PublicControlItem {
  const previewExt =
    row.onlyfiles_preview_name?.split('.').pop()?.toLowerCase() ||
    row.supabase_preview_path?.split('.').pop()?.toLowerCase() ||
    'png';
  const safeExt = ['png', 'jpg', 'webp'].includes(previewExt)
    ? previewExt
    : 'png';

  // Prefer the permanently hosted URL stored on the row (ImgBB), fall back to the CDN route.
  const storedPreview = row.preview_url?.trim() || '';
  const previewUrl = /^https?:\/\//i.test(storedPreview)
    ? rewriteLocalCdnOrigin(storedPreview, origin)
    : `${origin}/api/v1/cdn/previews/${row.id}.${safeExt}`;
  const cdnJsonUrl = `${origin}/api/v1/cdn/files/${row.id}.json`;

  const effectiveDownloadUrl =
    row.download_source_type === 'link' && row.external_download_url
      ? row.external_download_url
      : cdnJsonUrl;

  const rawIcon = rewriteLocalCdnOrigin(row.icon_url, origin);
  const iconUrl = rawIcon || previewUrl;

  const rawScreens = Array.isArray(row.screenshots) ? row.screenshots : [];
  const normalizedScreens = rawScreens
    .map((s) => rewriteLocalCdnOrigin(String(s), origin))
    .filter(Boolean);
  if (normalizedScreens.length === 0) {
    normalizedScreens.push(previewUrl);
  }

  const shortDesc =
    row.short_description?.trim() ||
    row.description?.slice(0, 160) ||
    `${row.title} — Minecraft control configuration.`;

  const fullDesc =
    row.full_description?.trim() ||
    row.description?.trim() ||
    shortDesc;

  const item: PublicControlItem = {
    id: row.id,
    slug: row.slug ?? null,
    title: row.title,
    author: profile?.display_name || row.author,
    author_username: profile?.username,
    author_avatar_url: profile?.avatar_url
      ? rewriteLocalCdnOrigin(profile.avatar_url, origin)
      : null,
    author_role: (profile?.role as UserRole) || 'creator',
    description: row.description || shortDesc,
    short_description: shortDesc,
    full_description: fullDesc,
    category: row.category,
    device_type: row.device_type,
    downloads: Number(row.downloads ?? 0),
    button_count: Number(row.button_count ?? 0),
    file_size_bytes: Number(row.file_size_bytes ?? 0),
    preview_url: previewUrl,
    icon_url: iconUrl,
    screenshots: normalizedScreens,
    download_url: effectiveDownloadUrl,
    external_download_url: row.external_download_url ?? null,
    download_source_type: row.download_source_type || 'file',
    additional_info: (row.additional_info || {}) as AdditionalControlInfo,
    status: row.status || 'published',
    is_featured: Boolean(row.is_featured),
    rating_avg: Number(row.rating_avg ?? 0),
    rating_count: Number(row.rating_count ?? 0),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };

  if (includeExtended) {
    item.layout_summary = row.layout_summary;
    item.user_id = row.user_id;
  }

  return item;
}

export async function enrichControlRowsWithProfiles(
  rows: ControlRow[],
  origin: string,
  includeExtended = true
): Promise<PublicControlItem[]> {
  if (rows.length === 0) return [];
  const userIds = Array.from(
    new Set(rows.map((r) => r.user_id).filter(Boolean) as string[])
  );

  const profileMap = new Map<
    string,
    Pick<UserProfile, 'id' | 'username' | 'display_name' | 'avatar_url' | 'role'>
  >();

  if (userIds.length > 0) {
    const supabase = createAdminSupabaseClient();
    const { data: profiles } = await supabase
      .from('profiles')
      .select('id, username, display_name, avatar_url, role')
      .in('id', userIds);

    for (const p of profiles || []) {
      profileMap.set(p.id, p as Pick<
        UserProfile,
        'id' | 'username' | 'display_name' | 'avatar_url' | 'role'
      >);
    }
  }

  return rows.map((r) =>
    formatControlRow(
      r,
      origin,
      r.user_id ? profileMap.get(r.user_id) || null : null,
      includeExtended
    )
  );
}

export interface TopCreatorSummary {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  role: UserRole;
  bio: string;
  total_controls: number;
  total_downloads: number;
  avg_rating: number;
}

export interface MarketplaceHomePayload {
  featured: PublicControlItem[];
  trending: PublicControlItem[];
  mostDownloaded: PublicControlItem[];
  recentlyUploaded: PublicControlItem[];
  categoryCounts: Record<string, number>;
  topCreators: TopCreatorSummary[];
  stats: {
    totalControls: number;
    totalDownloads: number;
    totalCreators: number;
    totalReviews: number;
  };
}

export async function fetchMarketplaceHomeData(
  origin: string
): Promise<MarketplaceHomePayload> {
  const supabase = createAdminSupabaseClient();

  const CONTROL_COLUMNS =
    'id,user_id,author,title,description,short_description,full_description,device_type,category,downloads,file_size_bytes,button_count,layout_summary,storage_provider,onlyfiles_preview_name,supabase_preview_path,preview_url,icon_url,screenshots,download_url,external_download_url,download_source_type,additional_info,status,is_featured,rating_avg,rating_count,created_at,updated_at,slug';
  const [publishedRes, profilesRes, reviewsCountRes] = await Promise.all([
    supabase
      .from('controls')
      .select(CONTROL_COLUMNS)
      .eq('status', 'published')
      .order('downloads', { ascending: false })
      .limit(80),
    supabase
      .from('profiles')
      .select('id, username, display_name, avatar_url, role, bio, created_at')
      .limit(100),
    supabase
      .from('control_reviews')
      .select('id', { count: 'exact', head: true }),
  ]);

  const rawRows = (publishedRes.data || []) as ControlRow[];
  const profiles = (profilesRes.data || []) as UserProfile[];
  const profileMap = new Map<string, UserProfile>();
  for (const p of profiles) {
    profileMap.set(p.id, p);
  }

  const allControls = rawRows.map((r) =>
    formatControlRow(
      r,
      origin,
      r.user_id ? profileMap.get(r.user_id) || null : null,
      true
    )
  );

  // Featured Controls (prioritize is_featured = true, fallback to top rated/downloaded)
  const featuredExplicit = allControls.filter((c) => c.is_featured);
  const featured =
    featuredExplicit.length > 0
      ? featuredExplicit.slice(0, 6)
      : allControls.slice(0, 4);

  // Trending Controls: weighted score combining recentness + ratings + downloads
  const nowMs = Date.now();
  const trending = [...allControls]
    .sort((a, b) => {
      const ageDaysA = Math.max(
        0.5,
        (nowMs - new Date(a.created_at).getTime()) / 86_400_000
      );
      const ageDaysB = Math.max(
        0.5,
        (nowMs - new Date(b.created_at).getTime()) / 86_400_000
      );
      const scoreA =
        (a.downloads + 40) / Math.pow(ageDaysA, 0.35) +
        a.rating_avg * 65 +
        a.rating_count * 25;
      const scoreB =
        (b.downloads + 40) / Math.pow(ageDaysB, 0.35) +
        b.rating_avg * 65 +
        b.rating_count * 25;
      return scoreB - scoreA;
    })
    .slice(0, 6);

  // Most Downloaded
  const mostDownloaded = [...allControls]
    .sort((a, b) => b.downloads - a.downloads)
    .slice(0, 6);

  // Recently Uploaded
  const recentlyUploaded = [...allControls]
    .sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    )
    .slice(0, 6);

  // Category Counts
  const categoryCounts: Record<string, number> = {};
  let totalDownloads = 0;
  const creatorAgg = new Map<
    string,
    {
      controls: number;
      downloads: number;
      ratingSum: number;
      ratedCount: number;
    }
  >();

  for (const c of allControls) {
    categoryCounts[c.category] = (categoryCounts[c.category] || 0) + 1;
    totalDownloads += c.downloads;
    if (c.user_id) {
      const prev = creatorAgg.get(c.user_id) || {
        controls: 0,
        downloads: 0,
        ratingSum: 0,
        ratedCount: 0,
      };
      prev.controls += 1;
      prev.downloads += c.downloads;
      if (c.rating_count > 0) {
        prev.ratingSum += c.rating_avg;
        prev.ratedCount += 1;
      }
      creatorAgg.set(c.user_id, prev);
    }
  }

  const topCreators: TopCreatorSummary[] = [];
  for (const [uid, agg] of creatorAgg.entries()) {
    const p = profileMap.get(uid);
    if (!p) continue;
    topCreators.push({
      id: p.id,
      username: p.username,
      display_name: p.display_name,
      avatar_url: p.avatar_url
        ? rewriteLocalCdnOrigin(p.avatar_url, origin)
        : null,
      role: p.role,
      bio: p.bio || '',
      total_controls: agg.controls,
      total_downloads: agg.downloads,
      avg_rating:
        agg.ratedCount > 0
          ? Math.round((agg.ratingSum / agg.ratedCount) * 10) / 10
          : 0,
    });
  }
  topCreators.sort(
    (a, b) =>
      b.total_downloads - a.total_downloads ||
      b.total_controls - a.total_controls
  );

  return {
    featured,
    trending,
    mostDownloaded,
    recentlyUploaded,
    categoryCounts,
    topCreators: topCreators.slice(0, 8),
    stats: {
      totalControls: allControls.length,
      totalDownloads,
      totalCreators: Math.max(topCreators.length, profiles.length),
      totalReviews: reviewsCountRes.count ?? 0,
    },
  };
}
