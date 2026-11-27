'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Calendar,
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileJson,
  Info,
  Layers,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';
import { ControlCard, DeviceChip } from '@/components/marketplace/ControlCard';
import {
  CategoryPixelIcon,
  McStar,
  PlayerAvatar,
  RoleBadge,
  McCraftingIcon,
} from '@/components/ui/McIcons';
import {
  CATEGORY_METADATA,
  type ControlReviewItem,
  type PublicControlItem,
} from '@/lib/types';

export default function ControlDetailView({
  initialControl,
  relatedControls,
}: {
  initialControl: PublicControlItem;
  relatedControls: PublicControlItem[];
}) {
  const { user, accessToken, profile, openAuthModal, openProfilePopup, notify } =
    useApp();

  const [control, setControl] = useState<PublicControlItem>(initialControl);
  const [activeImage, setActiveImage] = useState<string>(
    initialControl.preview_url
  );
  const [showSchematic, setShowSchematic] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  // Reviews & Rating state
  const [reviews, setReviews] = useState<ControlReviewItem[]>([]);
  const [distribution, setDistribution] = useState<Record<number, number>>({
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
  });
  const [loadingReviews, setLoadingReviews] = useState(true);

  const [selectedStars, setSelectedStars] = useState<number>(5);
  const [hoverStars, setHoverStars] = useState<number>(0);
  const [reviewText, setReviewText] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [hasExistingReview, setHasExistingReview] = useState(false);

  const catMeta =
    CATEGORY_METADATA.find((c) => c.id === control.category) ||
    CATEGORY_METADATA[0];

  const isOwner = Boolean(user && control.user_id === user.id);
  const isAdmin = profile?.role === 'admin';

  const loadReviews = useCallback(async () => {
    setLoadingReviews(true);
    try {
      const res = await fetch(`/api/v1/controls/${control.id}/reviews`);
      const json = await res.json();
      if (json.status === 'success') {
        const list = (json.data || []) as ControlReviewItem[];
        setReviews(list);
        if (json.summary) {
          setDistribution(
            json.summary.distribution || { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
          );
          setControl((prev) => ({
            ...prev,
            rating_avg: json.summary.rating_avg ?? prev.rating_avg,
            rating_count: json.summary.rating_count ?? prev.rating_count,
          }));
        }
      }
    } catch {
      // Keep current state
    } finally {
      setLoadingReviews(false);
    }
  }, [control.id]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  // Pre-fill user's own existing rating if they already reviewed this control
  useEffect(() => {
    if (!user) {
      setHasExistingReview(false);
      return;
    }
    const mine = reviews.find((r) => r.user_id === user.id);
    if (mine) {
      setHasExistingReview(true);
      setSelectedStars(mine.rating);
      setReviewText(mine.review_text || '');
    } else {
      setHasExistingReview(false);
    }
  }, [reviews, user]);

  const handleDownload = async (preferExternal = false) => {
    setDownloading(true);
    try {
      const res = await fetch(`/api/v1/controls/${control.id}/download`, {
        method: 'POST',
      });
      const json = await res.json();
      if (json.status === 'success' && json.data) {
        setControl((prev) => ({
          ...prev,
          downloads: Number(json.data.downloads ?? prev.downloads + 1),
        }));

        const targetUrl =
          preferExternal && control.external_download_url
            ? control.external_download_url
            : String(json.data.download_url || control.download_url);

        if (json.data.is_external || preferExternal) {
          window.open(targetUrl, '_blank', 'noopener,noreferrer');
          notify(
            'Opening Download Source',
            `Redirecting to ${control.title} download link.`
          );
        } else {
          const link = document.createElement('a');
          link.href = targetUrl;
          link.download = `${control.id}.json`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          notify(
            'Download Started!',
            `${control.title} (${control.id}.json) is ready to import.`
          );
        }
      } else {
        notify(
          'Download Error',
          json.message || 'Could not start control download.',
          'error'
        );
      }
    } catch {
      notify('Network Error', 'Failed to reach download endpoint.', 'error');
    } finally {
      setDownloading(false);
    }
  };

  const handleCopyId = () => {
    navigator.clipboard?.writeText(control.id);
    setCopiedId(true);
    notify('Control ID Copied', `${control.id} copied for Launcher import.`);
    setTimeout(() => setCopiedId(false), 2000);
  };

  const handleToggleFeatured = async () => {
    if (!accessToken || !isAdmin) return;
    try {
      const res = await fetch(`/api/v1/controls/${control.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ is_featured: !control.is_featured }),
      });
      const json = await res.json();
      if (json.status === 'success') {
        setControl((prev) => ({ ...prev, is_featured: !prev.is_featured }));
        notify(
          !control.is_featured
            ? 'Added to Featured Controls!'
            : 'Removed from Featured',
          control.title
        );
      }
    } catch {
      notify('Error', 'Could not update featured status.', 'error');
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !accessToken) {
      openAuthModal('login');
      return;
    }

    setSubmittingReview(true);
    try {
      const res = await fetch(`/api/v1/controls/${control.id}/reviews`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          rating: selectedStars,
          review_text: reviewText.trim(),
        }),
      });
      const json = await res.json();
      if (json.status === 'success') {
        notify(
          hasExistingReview ? 'Rating Updated!' : 'Rating Submitted!',
          `You rated ${control.title} ${selectedStars}/5 stars.`
        );
        await loadReviews();
      } else {
        notify(
          'Review Error',
          json.message || 'Failed to save rating.',
          'error'
        );
      }
    } catch {
      notify('Network Error', 'Could not submit rating.', 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleDeleteReview = async (reviewId?: string) => {
    if (!accessToken) return;
    const qs = reviewId ? `?review_id=${encodeURIComponent(reviewId)}` : '';
    try {
      const res = await fetch(`/api/v1/controls/${control.id}/reviews${qs}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const json = await res.json();
      if (json.status === 'success') {
        if (!reviewId) {
          setReviewText('');
          setSelectedStars(5);
          setHasExistingReview(false);
        }
        notify('Review Removed', 'Rating total recalculated.', 'info');
        await loadReviews();
      }
    } catch {
      notify('Error', 'Could not remove review.', 'error');
    }
  };

  const gallery =
    control.screenshots && control.screenshots.length > 0
      ? control.screenshots
      : [control.preview_url];

  const hasSchematicButtons =
    (control.layout_summary?.buttons?.length || 0) > 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-9">
      {/* Breadcrumb Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-400 min-w-0">
          <Link
            href="/explore"
            className="inline-flex items-center gap-1 text-slate-300 hover:text-white shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Marketplace</span>
          </Link>
          <span>/</span>
          <Link
            href={`/categories/${catMeta.slug}`}
            className="text-[#7ED959] hover:underline shrink-0"
          >
            {control.category}
          </Link>
          <span>/</span>
          <span className="text-slate-200 truncate">{control.title}</span>
        </div>

        {/* Owner / Admin Quick Bar */}
        {(isOwner || isAdmin) && (
          <div className="flex items-center gap-2">
            {control.status === 'draft' && (
              <span className="px-2.5 py-1 text-[11px] font-black uppercase bg-[#3D2808] text-[#FFD147] border border-[#FFAA00]">
                Draft (Private)
              </span>
            )}
            {isAdmin && (
              <button
                type="button"
                onClick={handleToggleFeatured}
                className={`h-9 px-3 text-xs uppercase tracking-wider ${
                  control.is_featured ? 'mc-btn-gold' : 'mc-btn-stone'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{control.is_featured ? 'Featured ★' : 'Feature'}</span>
              </button>
            )}
            <Link
              href={`/studio?edit=${encodeURIComponent(control.id)}`}
              className="mc-btn-stone h-9 px-3 text-xs uppercase tracking-wider"
            >
              <McCraftingIcon className="w-4 h-4" />
              <span>Edit in Studio</span>
            </Link>
          </div>
        )}
      </div>

      {/* Main 2-Column Marketplace Layout (Mobile-First Order: Preview -> Download/Summary -> Details) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* BLOCK 1 (Desktop Left Top, Mobile #1): Preview & Gallery */}
        <div className="lg:col-span-7">
          {/* Large Preview Frame */}
          <div className="mc-panel overflow-hidden">
            <div className="relative aspect-[16/9] w-full bg-[#101117] overflow-hidden">
              {showSchematic && hasSchematicButtons ? (
                <div className="w-full h-full relative bg-[#12161E] p-3">
                  <div className="absolute inset-0 opacity-20 pointer-events-none mc-deepslate-bg" />
                  {control.layout_summary?.buttons.map((b, i) => (
                    <div
                      key={i}
                      style={{
                        left: `${b.x}%`,
                        top: `${b.y}%`,
                        width: `${b.w}%`,
                        height: `${b.h}%`,
                      }}
                      className="absolute bg-[#3C8527]/80 border-2 border-[#7ED959] flex items-center justify-center text-[9px] sm:text-[10px] font-black text-white overflow-hidden px-0.5"
                    >
                      {b.label}
                    </div>
                  ))}
                  <span className="absolute bottom-2 left-2 px-2 py-1 text-[10px] font-mono font-bold bg-[#111215] text-[#7ED959] border border-[#52A535]">
                    Interactive JSON HUD Map ({control.button_count} Controls)
                  </span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  className="w-full h-full block relative group cursor-zoom-in"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={activeImage}
                    alt={control.title}
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute bottom-2.5 right-2.5 px-2.5 py-1 text-[11px] font-extrabold uppercase bg-[#17181f] text-white border border-[#3a3b47] rounded-xl inline-flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5 text-[#7ED959]" />
                    Tap to Expand
                  </span>
                </button>
              )}

              {hasSchematicButtons && (
                <button
                  type="button"
                  onClick={() => setShowSchematic((v) => !v)}
                  className="absolute top-2.5 right-2.5 mc-btn-stone h-9 px-3 text-[11px] uppercase tracking-wider"
                >
                  <Layers className="w-3.5 h-3.5 text-[#4AEDD9]" />
                  <span>{showSchematic ? 'Show Screenshot' : 'HUD Map'}</span>
                </button>
              )}
            </div>

            {/* Screenshots Gallery Strip */}
            {gallery.length > 0 && (
              <div className="p-3 bg-[#171920] border-t border-[#2f3038] flex items-center gap-2.5 overflow-x-auto no-scrollbar">
                {gallery.map((imgUrl, idx) => {
                  const selected = !showSchematic && activeImage === imgUrl;
                  return (
                    <button
                      key={`${imgUrl}-${idx}`}
                      type="button"
                      onClick={() => {
                        setShowSchematic(false);
                        setActiveImage(imgUrl);
                      }}
                      className={`w-20 sm:w-24 aspect-[16/9] shrink-0 overflow-hidden border-2 transition-transform ${
                        selected
                          ? 'border-[#7ED959] scale-[1.02]'
                          : 'border-[#323642] opacity-75 hover:opacity-100'
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={imgUrl}
                        alt={`Screenshot ${idx + 1}`}
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* BLOCK 3 (Desktop Left Bottom, Mobile #3): Description & Technical Specs */}
        <div className="lg:col-span-7 lg:col-start-1 space-y-6 order-3 lg:order-none">
          {/* Full Description */}
          <section className="mc-panel p-5 sm:p-6">
            <h2 className="text-sm sm:text-base font-extrabold uppercase tracking-wider text-[#7ED959] pb-3 border-b border-[#2f3038]">
              About This Control Configuration
            </h2>
            <div className="mt-3.5 text-sm text-slate-200 leading-relaxed whitespace-pre-line break-words">
              {control.full_description || control.description}
            </div>
          </section>

          {/* Additional Information & Technical Specs */}
          <section className="mc-panel p-5 sm:p-6">
            <div className="flex items-center gap-2 pb-3 border-b border-[#2f3038]">
              <Info className="w-4 h-4 text-[#4AEDD9]" />
              <h2 className="text-sm sm:text-base font-extrabold uppercase tracking-wider text-white">
                Technical Specs & Creator Notes
              </h2>
            </div>

            <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className="mc-slot p-3">
                <p className="text-[10px] font-extrabold uppercase text-slate-400">
                  Grip / Playstyle
                </p>
                <p className="text-xs sm:text-sm font-bold text-white mt-0.5">
                  {control.additional_info?.grip_style || 'Custom HUD Layout'}
                </p>
              </div>
              <div className="mc-slot p-3">
                <p className="text-[10px] font-extrabold uppercase text-slate-400">
                  Sensitivity
                </p>
                <p className="text-xs sm:text-sm font-bold text-white mt-0.5">
                  {control.additional_info?.recommended_sensitivity ||
                    '65 - 75 Default'}
                </p>
              </div>
              <div className="mc-slot p-3">
                <p className="text-[10px] font-extrabold uppercase text-slate-400">
                  HUD Opacity
                </p>
                <p className="text-xs sm:text-sm font-bold text-white mt-0.5">
                  {control.additional_info?.hud_opacity || '80%'}
                </p>
              </div>
              <div className="mc-slot p-3">
                <p className="text-[10px] font-extrabold uppercase text-slate-400">
                  Mapped Buttons
                </p>
                <p className="text-xs sm:text-sm font-bold text-[#7ED959] mt-0.5">
                  {control.button_count > 0
                    ? `${control.button_count} Active Elements`
                    : 'External Pack'}
                </p>
              </div>
              <div className="mc-slot p-3">
                <p className="text-[10px] font-extrabold uppercase text-slate-400">
                  File Size
                </p>
                <p className="text-xs sm:text-sm font-bold text-white mt-0.5">
                  {control.file_size_bytes > 0
                    ? `${Math.max(1, Math.round(control.file_size_bytes / 1024))} KB (.json)`
                    : 'Direct Link'}
                </p>
              </div>
              <div className="mc-slot p-3">
                <p className="text-[10px] font-extrabold uppercase text-slate-400">
                  Control ID
                </p>
                <p className="text-xs sm:text-sm font-mono font-bold text-[#4AEDD9] mt-0.5 truncate">
                  {control.id}
                </p>
              </div>
            </div>

            {control.additional_info?.changelog && (
              <div className="mt-4 mc-slot p-3.5">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#FFD147] mb-1">
                  Changelog
                </p>
                <p className="text-xs text-slate-200 whitespace-pre-line leading-relaxed">
                  {control.additional_info.changelog}
                </p>
              </div>
            )}

            {control.additional_info?.notes && (
              <div className="mt-3 mc-slot p-3.5">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#4AEDD9] mb-1">
                  Additional Installation Info
                </p>
                <p className="text-xs text-slate-200 whitespace-pre-line leading-relaxed">
                  {control.additional_info.notes}
                </p>
              </div>
            )}
          </section>
        </div>

        {/* BLOCK 2 (Desktop Right Sidebar, Mobile #2 right below Preview!): Identity, Download Action, Creator Card */}
        <div className="lg:col-span-5 lg:col-start-8 lg:row-start-1 lg:row-span-2 space-y-5 order-2 lg:order-none">
          {/* Primary Control Summary & Download Panel */}
          <div className="mc-panel p-5 sm:p-6 space-y-5">
            <div className="flex items-start gap-3.5">
              <div className="w-16 h-16 shrink-0 bg-[#121419] border-2 border-[#464B59]  overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={control.icon_url || control.preview_url}
                  alt={`${control.title} icon`}
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5 mb-1">
                  <Link
                    href={`/categories/${catMeta.slug}`}
                    className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-extrabold uppercase border"
                    style={{
                      backgroundColor: catMeta.badgeBg,
                      borderColor: catMeta.accentHex,
                      color: '#FFFFFF',
                    }}
                  >
                    <CategoryPixelIcon
                      iconKey={catMeta.iconKey}
                      className="w-3 h-3"
                    />
                    {control.category}
                  </Link>
                  <DeviceChip device={control.device_type} />
                </div>

                <h1 className="text-xl sm:text-2xl font-black text-white mc-heading leading-tight break-words">
                  {control.title}
                </h1>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              {control.short_description || control.description}
            </p>

            {/* Metrics Bar */}
            <div className="grid grid-cols-3 gap-2.5">
              <div className="bg-[#1a1b23] border border-[#2f3038] rounded-xl p-3 text-center">
                <p className="text-base sm:text-lg font-black text-[#7ED959]">
                  {control.downloads.toLocaleString()}
                </p>
                <p className="text-[10px] uppercase font-bold text-slate-400">
                  Downloads
                </p>
              </div>
              <div className="bg-[#1a1b23] border border-[#2f3038] rounded-xl p-3 text-center">
                <p className="text-base sm:text-lg font-black text-[#FFD147] inline-flex items-center justify-center gap-1">
                  <McStar className="w-4 h-4" />
                  {control.rating_count > 0
                    ? control.rating_avg.toFixed(1)
                    : 'New'}
                </p>
                <p className="text-[10px] uppercase font-bold text-slate-400">
                  {control.rating_count}{' '}
                  {control.rating_count === 1 ? 'Review' : 'Reviews'}
                </p>
              </div>
              <div className="bg-[#1a1b23] border border-[#2f3038] rounded-xl p-3 text-center">
                <p className="text-xs sm:text-sm font-black text-white mt-0.5">
                  {new Date(control.created_at).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                  })}
                </p>
                <p className="text-[10px] uppercase font-bold text-slate-400 mt-0.5">
                  Uploaded
                </p>
              </div>
            </div>

            {/* Primary Download CTA */}
            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                disabled={downloading}
                onClick={() => handleDownload(false)}
                className="mc-btn-green w-full h-13 py-3.5 text-sm uppercase tracking-wider"
              >
                {control.download_source_type === 'link' ? (
                  <ExternalLink className="w-5 h-5" />
                ) : (
                  <Download className="w-5 h-5" />
                )}
                <span>
                  {downloading
                    ? 'Preparing Control...'
                    : control.download_source_type === 'link'
                      ? 'Open Download Source'
                      : 'Download Control (.json)'}
                </span>
              </button>

              {control.download_source_type === 'both' &&
                control.external_download_url && (
                  <button
                    type="button"
                    disabled={downloading}
                    onClick={() => handleDownload(true)}
                    className="mc-btn-stone w-full h-11 text-xs uppercase tracking-wider"
                  >
                    <ExternalLink className="w-4 h-4 text-[#4AEDD9]" />
                    <span>Mirror Download Link</span>
                  </button>
                )}

              <button
                type="button"
                onClick={handleCopyId}
                className="mc-btn-stone w-full h-11 text-xs uppercase tracking-wider"
              >
                {copiedId ? (
                  <>
                    <Check className="w-4 h-4 text-[#7ED959]" />
                    <span>Copied ID: {control.id}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 text-slate-300" />
                    <span>Copy Launcher ID ({control.id})</span>
                  </>
                )}
              </button>
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-400 pt-2 border-t border-[#282C36]">
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                Published{' '}
                {new Date(control.created_at).toLocaleDateString(undefined, {
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric',
                })}
              </span>
              <span className="inline-flex items-center gap-1 text-[#4AEDD9]">
                <FileJson className="w-3.5 h-3.5" />
                Verified Safe
              </span>
            </div>
          </div>

          {/* Creator Profile Card */}
          <div className="mc-panel p-5">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-3">
              Uploaded By Creator
            </p>
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() =>
                  openProfilePopup(
                    control.author_username ||
                      control.user_id ||
                      control.author
                  )
                }
                className="flex items-center gap-3 min-w-0 text-left group"
              >
                <PlayerAvatar
                  username={control.author_username || control.author}
                  displayName={control.author}
                  avatarUrl={control.author_avatar_url}
                  sizeClass="w-12 h-12"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-sm font-extrabold text-white group-hover:text-[#7ED959] truncate">
                      {control.author}
                    </span>
                    <RoleBadge role={control.author_role} />
                  </div>
                  {control.author_username && (
                    <p className="text-xs font-mono text-[#4AEDD9] truncate mt-0.5">
                      @{control.author_username}
                    </p>
                  )}
                </div>
              </button>

              {control.author_username && (
                <Link
                  href={`/users/${encodeURIComponent(control.author_username)}`}
                  className="mc-btn-stone h-9 px-3 text-[11px] uppercase shrink-0"
                >
                  Profile
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* RATINGS & WRITTEN REVIEWS SECTION */}
      <section className="mt-10 mc-panel p-5 sm:p-7">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[#2f3038]">
          <div>
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#FFD147]">
              Community Feedback
            </span>
            <h2 className="text-lg sm:text-2xl font-black text-white mc-heading">
              Ratings & Player Reviews
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-0.5">
              {[1, 2, 3, 4, 5].map((s) => (
                <McStar
                  key={s}
                  filled={s <= Math.round(control.rating_avg || 0)}
                  className="w-5 h-5"
                />
              ))}
            </div>
            <span className="text-lg font-black text-white">
              {control.rating_count > 0 ? control.rating_avg.toFixed(2) : '—'}
            </span>
            <span className="text-xs text-slate-400 font-bold">
              ({control.rating_count}{' '}
              {control.rating_count === 1 ? 'rating' : 'ratings'})
            </span>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Star Distribution + Interactive Rating Form */}
          <div className="lg:col-span-5 space-y-5">
            {/* Star Breakdown Bars */}
            <div className="mc-slot p-4 space-y-2">
              {[5, 4, 3, 2, 1].map((star) => {
                const count = distribution[star] || 0;
                const pct =
                  control.rating_count > 0
                    ? Math.round((count / control.rating_count) * 100)
                    : 0;
                return (
                  <div key={star} className="flex items-center gap-2.5 text-xs">
                    <span className="w-10 font-bold text-slate-300 inline-flex items-center gap-1 shrink-0">
                      {star} <McStar className="w-3 h-3" />
                    </span>
                    <div className="flex-1 h-3 bg-[#1A1D24] border border-[#2F333F] overflow-hidden">
                      <div
                        className="h-full bg-[#FFAA00] transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-8 text-right font-mono text-slate-400">
                      {count}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Submit / Update Rating Form */}
            <form
              onSubmit={handleSubmitReview}
              className="bg-[#1b1c24] border border-[#2f3038] rounded-xl p-4 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-white">
                  {hasExistingReview
                    ? 'Update Your Rating'
                    : 'Rate This Control'}
                </h3>
                {hasExistingReview && (
                  <button
                    type="button"
                    onClick={() => handleDeleteReview()}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-red-400 hover:underline"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remove
                  </button>
                )}
              </div>

              {/* Interactive 1-5 Star Buttons (48px touch friendly!) */}
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => {
                  const active = star <= (hoverStars || selectedStars);
                  return (
                    <button
                      key={star}
                      type="button"
                      onMouseEnter={() => setHoverStars(star)}
                      onMouseLeave={() => setHoverStars(0)}
                      onClick={() => setSelectedStars(star)}
                      aria-label={`Rate ${star} stars`}
                      className={`w-11 h-11 flex items-center justify-center border-2 transition-transform active:scale-95 ${
                        active
                          ? 'bg-[#2E2310] border-[#FFAA00]'
                          : 'bg-[#121418] border-[#2C303C]'
                      }`}
                    >
                      <McStar filled={active} className="w-6 h-6" />
                    </button>
                  );
                })}
                <span className="ml-2 text-sm font-black text-[#FFD147]">
                  {hoverStars || selectedStars} / 5
                </span>
              </div>

              <div>
                <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-1.5">
                  Written Review (Optional)
                </label>
                <textarea
                  rows={3}
                  maxLength={1200}
                  value={reviewText}
                  onChange={(e) => setReviewText(e.target.value)}
                  placeholder="Share how this HUD feels on your phone/tablet, finger grip comfort, or PvP performance..."
                  className="mc-slot w-full p-3 text-xs sm:text-sm leading-relaxed"
                />
              </div>

              {user ? (
                <button
                  type="submit"
                  disabled={submittingReview}
                  className="mc-btn-green w-full h-11 text-xs uppercase tracking-wider"
                >
                  {submittingReview
                    ? 'Saving Rating...'
                    : hasExistingReview
                      ? 'Update Rating & Review'
                      : 'Submit Rating & Review'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => openAuthModal('login')}
                  className="mc-btn-gold w-full h-11 text-xs uppercase tracking-wider"
                >
                  Sign In to Rate & Review
                </button>
              )}
            </form>
          </div>

          {/* Written Reviews Feed */}
          <div className="lg:col-span-7 space-y-3">
            {loadingReviews ? (
              <div className="space-y-3">
                <div className="h-24 mc-skeleton" />
                <div className="h-24 mc-skeleton" />
              </div>
            ) : reviews.length === 0 ? (
              <div className="mc-slot p-8 text-center">
                <p className="text-sm font-extrabold text-white">
                  No Player Reviews Yet
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Be the first Minecraft player to rate and review this
                  control layout!
                </p>
              </div>
            ) : (
              reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="bg-[#171920] border border-[#2f3038] rounded-xl p-4 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => openProfilePopup(rev.reviewer.username)}
                      className="flex items-center gap-2.5 min-w-0 text-left group"
                    >
                      <PlayerAvatar
                        username={rev.reviewer.username}
                        displayName={rev.reviewer.display_name}
                        avatarUrl={rev.reviewer.avatar_url}
                        sizeClass="w-9 h-9"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs sm:text-sm font-extrabold text-white group-hover:text-[#7ED959] truncate">
                            {rev.reviewer.display_name}
                          </span>
                          <RoleBadge role={rev.reviewer.role} />
                        </div>
                        <p className="text-[11px] font-mono text-slate-400 truncate">
                          @{rev.reviewer.username} •{' '}
                          {new Date(rev.updated_at).toLocaleDateString()}
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <McStar
                            key={s}
                            filled={s <= rev.rating}
                            className="w-3.5 h-3.5"
                          />
                        ))}
                      </div>
                      {isAdmin && rev.user_id !== user?.id && (
                        <button
                          type="button"
                          onClick={() => handleDeleteReview(rev.id)}
                          aria-label="Moderate review"
                          className="text-red-400 hover:text-red-300 p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {rev.review_text && (
                    <p className="text-xs sm:text-sm text-slate-200 leading-relaxed whitespace-pre-line break-words">
                      {rev.review_text}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* RELATED CONTROLS */}
      {relatedControls.length > 0 && (
        <section className="mt-12">
          <h2 className="text-lg sm:text-2xl font-black text-white mc-heading mb-4">
            Related {control.category} Controls
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {relatedControls.map((rel) => (
              <ControlCard key={rel.id} control={rel} />
            ))}
          </div>
        </section>
      )}

      {/* Fullscreen Screenshot Lightbox */}
      {lightboxOpen && (
        <div
          className="fixed inset-0 z-[90] bg-black/90 flex items-center justify-center p-3 sm:p-8"
          onClick={() => setLightboxOpen(false)}
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label="Close image preview"
            className="mc-btn-stone w-11 h-11 fixed top-4 right-4 z-10"
          >
            <X className="w-5 h-5" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={activeImage}
            alt={control.title}
            className="max-w-full max-h-[88vh] object-contain border-2 border-[#464B59]"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
