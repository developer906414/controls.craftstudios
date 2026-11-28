'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  BarChart3,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileJson,
  FolderKanban,
  Image as ImageIcon,
  Link2,
  Loader2,
  Plus,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';
import { McStar, RoleBadge, McCraftingIcon } from '@/components/ui/McIcons';
import { slugifyControlTitle } from '@/lib/slug';
import {
  CONTROL_CATEGORIES,
  DEVICE_TYPES,
  type ControlCategory,
  type ControlStatus,
  type DeviceType,
  type PublicControlItem,
} from '@/lib/types';

type StudioTab = 'overview' | 'upload' | 'manage' | 'admin';

/* ───────────── Puter.js (free AI image generation, no API key needed) ───────────── */
declare global {
  interface Window {
    puter?: {
      ai?: {
        txt2img?: (
          prompt: string,
          options?: Record<string, unknown>
        ) => Promise<{ src: string }>;
      };
      net?: {
        fetch?: (url: string) => Promise<Response>;
      };
    };
  }
}

let puterLoadPromise: Promise<void> | null = null;

function loadPuter(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Puter.js can only load in the browser.'));
  }
  if (window.puter?.ai?.txt2img) return Promise.resolve();
  if (!puterLoadPromise) {
    puterLoadPromise = new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://js.puter.com/v2/';
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => {
        puterLoadPromise = null;
        reject(
          new Error(
            'Could not load Puter.js from js.puter.com — check your internet connection.'
          )
        );
      };
      document.head.appendChild(script);
    });
  }
  return puterLoadPromise;
}

export default function DeveloperStudioView() {
  const searchParams = useSearchParams();
  const {
    user,
    accessToken,
    profile,
    stats,
    loadingAuth,
    openAuthModal,
    refreshProfile,
    notify,
  } = useApp();

  const initialTabParam = searchParams.get('tab');
  const editIdParam = searchParams.get('edit');

  const [activeTab, setActiveTab] = useState<StudioTab>(
    initialTabParam === 'upload'
      ? 'upload'
      : initialTabParam === 'manage' || editIdParam
        ? 'manage'
        : 'overview'
  );

  // Creator's own controls (published + drafts)
  const [myControls, setMyControls] = useState<PublicControlItem[]>([]);
  const [loadingMine, setLoadingMine] = useState(false);
  const [manageFilter, setManageFilter] = useState<'all' | 'published' | 'draft'>(
    'all'
  );

  // Admin moderation controls list
  const [adminControls, setAdminControls] = useState<PublicControlItem[]>([]);
  const [loadingAdmin, setLoadingAdmin] = useState(false);

  // Multi-step Upload Wizard State (All 10 Required Fields!)
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [title, setTitle] = useState('');
  const [shortDesc, setShortDesc] = useState('');
  const [fullDesc, setFullDesc] = useState('');
  const [category, setCategory] = useState<ControlCategory>('PvP');
  const [deviceType, setDeviceType] = useState<DeviceType>('phone');

  // Media files & object URL previews
  const [previewFile, setPreviewFile] = useState<File | null>(null);
  const [previewPreviewUrl, setPreviewPreviewUrl] = useState<string | null>(
    null
  );
  const [iconFile, setIconFile] = useState<File | null>(null);
  const [iconPreviewUrl, setIconPreviewUrl] = useState<string | null>(null);
  const [screenshotFiles, setScreenshotFiles] = useState<File[]>([]);
  const [screenshotPreviews, setScreenshotPreviews] = useState<string[]>([]);

  // Control Source (.json File OR HTTPS Link OR Both)
  const [sourceMode, setSourceMode] = useState<'file' | 'link' | 'both'>('file');
  const [controlFile, setControlFile] = useState<File | null>(null);
  const [controlJsonText, setControlJsonText] = useState<string | null>(null);
  const [externalUrl, setExternalUrl] = useState('');

  // Additional Information
  const [gripStyle, setGripStyle] = useState('4-Finger Claw');
  const [hudOpacity, setHudOpacity] = useState('80%');
  const [sensitivity, setSensitivity] = useState('70');
  const [changelog, setChangelog] = useState('v1.0 — Initial release.');
  const [extraNotes, setExtraNotes] = useState('');

  // Upload progress & result state
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [formError, setFormError] = useState<string | null>(null);
  const [createdControl, setCreatedControl] =
    useState<PublicControlItem | null>(null);
  const [autoGenerating, setAutoGenerating] = useState(false);

  // Edit Existing Control Modal State
  const [editingControl, setEditingControl] =
    useState<PublicControlItem | null>(null);
  const [editSaving, setEditSaving] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const editAutoOpenedRef = useRef(false);

  const loadMyControls = useCallback(async () => {
    if (!accessToken) return;
    setLoadingMine(true);
    try {
      const res = await fetch('/api/v1/controls?mine=1&status=all&limit=100', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const json = await res.json();
      if (json.status === 'success') {
        setMyControls(json.data || []);
      }
    } catch {
      // Non-fatal
    } finally {
      setLoadingMine(false);
    }
  }, [accessToken]);

  const loadAdminControls = useCallback(async () => {
    if (!accessToken || profile?.role !== 'admin') return;
    setLoadingAdmin(true);
    try {
      const res = await fetch('/api/v1/controls?status=all&limit=50', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const json = await res.json();
      if (json.status === 'success') {
        setAdminControls(json.data || []);
      }
    } catch {
      // Non-fatal
    } finally {
      setLoadingAdmin(false);
    }
  }, [accessToken, profile?.role]);

  useEffect(() => {
    if (accessToken) {
      loadMyControls();
    }
  }, [accessToken, loadMyControls]);

  useEffect(() => {
    if (activeTab === 'admin' && profile?.role === 'admin') {
      loadAdminControls();
    }
  }, [activeTab, loadAdminControls, profile?.role]);

  // Auto-open Edit drawer when arriving via /studio?edit=ctrl_xxx
  useEffect(() => {
    if (editIdParam && myControls.length > 0 && !editAutoOpenedRef.current) {
      const target = myControls.find((c) => c.id === editIdParam);
      if (target) {
        editAutoOpenedRef.current = true;
        setActiveTab('manage');
        setEditingControl(target);
      }
    }
  }, [editIdParam, myControls]);

  const handleSelectPreviewFile = (file: File | null) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setFormError('Preview image must be 5 MB or smaller.');
      return;
    }
    setFormError(null);
    setPreviewFile(file);
    setPreviewPreviewUrl(URL.createObjectURL(file));
  };

  const handleSelectIconFile = (file: File | null) => {
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      setFormError('Main Icon image must be 3 MB or smaller.');
      return;
    }
    setFormError(null);
    setIconFile(file);
    setIconPreviewUrl(URL.createObjectURL(file));
  };

  // Builds the AI prompt from the control's own title, category and description
  const buildAutoIconPrompt = () =>
    [
      `Minimalist square game-icon emblem for a Minecraft Bedrock control pack titled "${title.trim()}"`,
      `category: ${category}`,
      deviceType === 'tablet' ? 'tablet/palm-layout oriented' : null,
      deviceType === 'universal' ? 'universal touch layout' : null,
      shortDesc.trim() ? `what it is: ${shortDesc.trim().slice(0, 180)}` : null,
      'bold flat colors with a subtle 3D bevel and crisp edges, single centered emblem on a dark obsidian background, high contrast, video-game pack icon style, no text, no letters, no words, no watermark',
    ]
      .filter(Boolean)
      .join(', ');

  // Auto-generates the pack icon with Puter.js AI (free, no API key) and
  // normalizes it to a 512×512 PNG through a canvas (guaranteed upload-safe).
  const generateAutoIcon = async () => {
    if (autoGenerating) return;
    if (!title.trim()) {
      setFormError(
        'Step 1: enter a control title first — the AI designs the logo from it.'
      );
      return;
    }
    setAutoGenerating(true);
    setFormError(null);
    try {
      await loadPuter();
      const puter = window.puter!;
      const img = await puter.ai!.txt2img!(buildAutoIconPrompt(), {
        width: 512,
        height: 512,
      });
      const src = img?.src;
      if (!src) {
        throw new Error('Puter.js returned an empty result. Please try again.');
      }

      // Prefer data URIs (no network); otherwise fetch — Puter URLs are
      // temporary, so the bytes are pulled immediately. puter.net.fetch is
      // the CORS-free fallback when direct fetch is blocked.
      let blob: Blob | null = null;
      if (src.startsWith('data:')) {
        blob = await (await fetch(src)).blob();
      } else {
        try {
          blob = await (await fetch(src)).blob();
        } catch {
          if (puter.net?.fetch) {
            blob = await (await puter.net.fetch(src)).blob();
          } else {
            throw new Error(
              'Your browser blocked downloading the AI image. Please try again.'
            );
          }
        }
      }
      if (!blob) {
        throw new Error('Could not download the AI-generated image. Try again.');
      }

      // Normalize through a canvas → 512×512 PNG, ≤ 3 MB guaranteed
      const bitmap = await createImageBitmap(blob);
      const SIZE = 512;
      const canvas = document.createElement('canvas');
      canvas.width = SIZE;
      canvas.height = SIZE;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas is not available in this browser.');
      ctx.fillStyle = '#101117';
      ctx.fillRect(0, 0, SIZE, SIZE);
      const scale = Math.min(SIZE / bitmap.width, SIZE / bitmap.height);
      const drawW = Math.max(1, Math.round(bitmap.width * scale));
      const drawH = Math.max(1, Math.round(bitmap.height * scale));
      ctx.drawImage(
        bitmap,
        Math.floor((SIZE - drawW) / 2),
        Math.floor((SIZE - drawH) / 2),
        drawW,
        drawH
      );
      if (typeof bitmap.close === 'function') bitmap.close();

      const outBlob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) =>
            b
              ? resolve(b)
              : reject(new Error('Could not encode the generated image.')),
          'image/png'
        );
      });

      const base = slugifyControlTitle(title) || 'control';
      const file = new File([outBlob], `${base}-icon.png`, {
        type: 'image/png',
      });
      setIconFile(file);
      if (iconPreviewUrl?.startsWith('blob:')) URL.revokeObjectURL(iconPreviewUrl);
      setIconPreviewUrl(URL.createObjectURL(file));
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'AI icon generation failed. Please try again.'
      );
    } finally {
      setAutoGenerating(false);
    }
  };

  const handleSelectScreenshots = (files: FileList | null) => {
    if (!files) return;
    const incoming = Array.from(files).slice(0, 4 - screenshotFiles.length);
    for (const f of incoming) {
      if (f.size > 5 * 1024 * 1024) {
        setFormError(`Screenshot "${f.name}" exceeds 5 MB limit.`);
        return;
      }
    }
    setFormError(null);
    const updatedFiles = [...screenshotFiles, ...incoming].slice(0, 4);
    setScreenshotFiles(updatedFiles);
    setScreenshotPreviews(updatedFiles.map((f) => URL.createObjectURL(f)));
  };

  const removeScreenshotAt = (idx: number) => {
    const nextFiles = screenshotFiles.filter((_, i) => i !== idx);
    setScreenshotFiles(nextFiles);
    setScreenshotPreviews(nextFiles.map((f) => URL.createObjectURL(f)));
  };

  const handleSelectControlJson = async (file: File | null) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.json')) {
      setFormError('Control file must end with .json extension.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setFormError('Control .json file must be 2 MB or smaller.');
      return;
    }
    try {
      const txt = await file.text();
      JSON.parse(txt);
      setControlFile(file);
      setControlJsonText(txt);
      setFormError(null);
    } catch {
      setFormError('Selected .json file contains invalid JSON syntax.');
    }
  };

  const handleDrop = (
    e: React.DragEvent<HTMLElement>,
    apply: (files: File[]) => void
  ) => {
    e.preventDefault();
    e.stopPropagation();
    const dropped = Array.from(e.dataTransfer?.files || []);
    if (dropped.length > 0) apply(dropped);
  };

  const dragOver = (e: React.DragEvent<HTMLElement>) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'copy';
  };

  const validateStep = (targetStep: number): boolean => {
    setFormError(null);
    if (targetStep > 1) {
      if (title.trim().length < 3) {
        setFormError('Step 1: Control Name must be at least 3 characters.');
        setStep(1);
        return false;
      }
    }
    if (targetStep > 2) {
      if (!previewFile) {
        setFormError(
          'Step 2: Upload a Preview Image.'
        );
        setStep(2);
        return false;
      }
    }
    if (targetStep > 3) {
      if (sourceMode === 'file' && !controlFile) {
        setFormError('Step 3: Select your Control .json File to upload.');
        setStep(3);
        return false;
      }
      if (sourceMode === 'link' && !externalUrl.trim().startsWith('https://')) {
        setFormError(
          'Step 3: Enter a valid https:// Download Link for this control.'
        );
        setStep(3);
        return false;
      }
      if (
        sourceMode === 'both' &&
        (!controlFile || !externalUrl.trim().startsWith('https://'))
      ) {
        setFormError(
          'Step 3: Provide both the .json file and https:// mirror link, or switch source mode.'
        );
        setStep(3);
        return false;
      }
    }
    return true;
  };

  const submitControlUpload = (targetStatus: ControlStatus) => {
    if (!accessToken) {
      openAuthModal('login');
      return;
    }
    if (!validateStep(4)) return;

    setUploading(true);
    setUploadProgress(8);
    setFormError(null);

    const fd = new FormData();
    fd.append('title', title.trim());
    fd.append('short_description', shortDesc.trim());
    fd.append('full_description', (fullDesc.trim() || shortDesc.trim()));
    fd.append('category', category);
    fd.append('device_type', deviceType);
    fd.append('status', targetStatus);
    fd.append(
      'additional_info',
      JSON.stringify({
        grip_style: gripStyle.trim(),
        hud_opacity: hudOpacity.trim(),
        recommended_sensitivity: sensitivity.trim(),
        changelog: changelog.trim(),
        notes: extraNotes.trim(),
      })
    );

    if (previewFile) fd.append('preview_image', previewFile);
    if (iconFile) fd.append('icon_image', iconFile);
    for (const sc of screenshotFiles) {
      fd.append('screenshots', sc);
    }

    if ((sourceMode === 'file' || sourceMode === 'both') && controlFile) {
      fd.append('control_file', controlFile);
    }
    if (
      (sourceMode === 'link' || sourceMode === 'both') &&
      externalUrl.trim()
    ) {
      fd.append('external_download_url', externalUrl.trim());
    }

    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/v1/controls');
    xhr.setRequestHeader('Authorization', `Bearer ${accessToken}`);

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable) {
        const pct = Math.min(92, Math.max(12, Math.round((evt.loaded / evt.total) * 90)));
        setUploadProgress(pct);
      }
    };

    xhr.onload = async () => {
      setUploading(false);
      try {
        const res = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300 && res.status === 'success') {
          setUploadProgress(100);
          setCreatedControl(res.data as PublicControlItem);
          notify(
            targetStatus === 'draft'
              ? 'Draft Saved in Studio!'
              : 'Control Published Live!',
            res.data.title
          );
          await Promise.all([loadMyControls(), refreshProfile()]);
        } else {
          setFormError(res.message || 'Upload failed.');
        }
      } catch {
        setFormError('Unexpected server response during upload.');
      }
    };

    xhr.onerror = () => {
      setUploading(false);
      setFormError('Network error while uploading control assets.');
    };

    xhr.send(fd);
  };

  const resetUploadWizard = () => {
    setCreatedControl(null);
    setStep(1);
    setTitle('');
    setShortDesc('');
    setFullDesc('');
    setPreviewFile(null);
    setPreviewPreviewUrl(null);
    setIconFile(null);
    setIconPreviewUrl(null);
    setScreenshotFiles([]);
    setScreenshotPreviews([]);
    setControlFile(null);
    setControlJsonText(null);
    setExternalUrl('');
    setExtraNotes('');
    setUploadProgress(0);
    setFormError(null);
  };

  const handleCopyControlLink = async (slugOrId: string) => {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/controls/${slugOrId}`
      );
      notify('Link Copied!', 'Public control URL copied to clipboard.');
    } catch {
      notify('Copy Failed', 'Clipboard access was blocked by the browser.', 'error');
    }
  };

  const handleToggleStatus = async (ctrl: PublicControlItem) => {
    if (!accessToken) return;
    const nextStatus: ControlStatus =
      ctrl.status === 'draft' ? 'published' : 'draft';
    try {
      const res = await fetch(`/api/v1/controls/${ctrl.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = await res.json();
      if (json.status === 'success') {
        notify(
          nextStatus === 'published'
            ? 'Control Published!'
            : 'Moved to Drafts',
          ctrl.title
        );
        await Promise.all([loadMyControls(), refreshProfile()]);
      }
    } catch {
      notify('Error', 'Could not update publication status.', 'error');
    }
  };

  const handleDeleteControl = async (id: string) => {
    if (!accessToken) return;
    try {
      const res = await fetch(`/api/v1/controls/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const json = await res.json();
      if (json.status === 'success') {
        setDeleteConfirmId(null);
        notify('Control Deleted', `Removed ${id} permanently.`, 'info');
        await Promise.all([
          loadMyControls(),
          loadAdminControls(),
          refreshProfile(),
        ]);
      } else {
        notify('Delete Error', json.message || 'Delete failed.', 'error');
      }
    } catch {
      notify('Error', 'Network error while deleting control.', 'error');
    }
  };

  const handleAdminFeatureToggle = async (ctrl: PublicControlItem) => {
    if (!accessToken) return;
    const res = await fetch(`/api/v1/controls/${ctrl.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ is_featured: !ctrl.is_featured }),
    });
    const json = await res.json();
    if (json.status === 'success') {
      notify(
        !ctrl.is_featured ? 'Marked as Featured ★' : 'Unfeatured',
        ctrl.title
      );
      await loadAdminControls();
    }
  };

  // Auth Gate for Guests entering Panel B
  if (!loadingAuth && !user) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 sm:py-20">
        <div className="mc-panel p-6 sm:p-10 text-center space-y-5">
          <div className="w-16 h-16 mx-auto bg-[#2B2210] border-2 border-[#FFAA00] flex items-center justify-center">
            <McCraftingIcon className="w-9 h-9" />
          </div>
          <div>
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#FFD147]">
              Panel B • Creator Workspace
            </span>
            <h1 className="text-2xl sm:text-4xl font-black text-white mc-heading mt-1">
              Welcome to Developer Studio
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-2 max-w-xl mx-auto leading-relaxed">
              Sign in or create a free Creator Account to upload unlimited
              Minecraft controls, save drafts, customize preview banners
              & icons, and track real-time download & rating analytics.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="mc-btn-green h-12 px-6 text-xs sm:text-sm uppercase tracking-wider w-full sm:w-auto"
            >
              Sign In to Studio
            </button>
            <button
              type="button"
              onClick={() => openAuthModal('signup')}
              className="mc-btn-gold h-12 px-6 text-xs sm:text-sm uppercase tracking-wider w-full sm:w-auto"
            >
              Register Creator Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  const filteredMine = myControls.filter((c) =>
    manageFilter === 'all' ? true : c.status === manageFilter
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-9">
      {/* Studio Banner Header */}
      <div className="mc-panel p-4 sm:p-6 mb-6 border-t-4 border-t-[#FFAA00]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2 py-0.5 text-[10px] font-black uppercase tracking-wider bg-[#3D2808] text-[#FFD147] border border-[#FFAA00]">
                Panel B • Creator Mode
              </span>
              <RoleBadge role={profile?.role || 'creator'} />
            </div>
            <h1 className="text-xl sm:text-3xl font-black text-white mc-heading mt-1.5">
              Developer Studio
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
              Publish new Minecraft controls, manage media, and keep
              and monitor player downloads.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setCreatedControl(null);
                setActiveTab('upload');
              }}
              className="mc-btn-green h-11 px-4 text-xs uppercase tracking-wider"
            >
              <Plus className="w-4 h-4" />
              <span>New Upload</span>
            </button>
            <Link
              href="/explore"
              className="mc-btn-stone h-11 px-3.5 text-xs uppercase tracking-wider"
            >
              <span>Back to Marketplace</span>
            </Link>
          </div>
        </div>

        {/* Studio Navigation Tabs */}
        <div className="mt-5 pt-4 border-t border-[#2f3038] flex items-center gap-2 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`h-10 px-4 text-xs font-extrabold uppercase tracking-wider shrink-0 inline-flex items-center gap-2 ${
              activeTab === 'overview' ? 'mc-btn-gold' : 'mc-btn-stone'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span>Overview</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('upload')}
            className={`h-10 px-4 text-xs font-extrabold uppercase tracking-wider shrink-0 inline-flex items-center gap-2 ${
              activeTab === 'upload' ? 'mc-btn-gold' : 'mc-btn-stone'
            }`}
          >
            <Upload className="w-4 h-4" />
            <span>Upload Control</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('manage')}
            className={`h-10 px-4 text-xs font-extrabold uppercase tracking-wider shrink-0 inline-flex items-center gap-2 ${
              activeTab === 'manage' ? 'mc-btn-gold' : 'mc-btn-stone'
            }`}
          >
            <FolderKanban className="w-4 h-4" />
            <span>My Uploads ({myControls.length})</span>
          </button>

          {profile?.role === 'admin' && (
            <button
              type="button"
              onClick={() => setActiveTab('admin')}
              className={`h-10 px-4 text-xs font-extrabold uppercase tracking-wider shrink-0 inline-flex items-center gap-2 ${
                activeTab === 'admin' ? 'mc-btn-gold' : 'mc-btn-stone'
              }`}
            >
              <ShieldAlert className="w-4 h-4 text-[#D8B4FE]" />
              <span>Admin Console</span>
            </button>
          )}
        </div>
      </div>

      {/* TAB 1: STUDIO OVERVIEW & ANALYTICS */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="mc-panel p-4">
              <p className="text-[11px] font-extrabold uppercase text-slate-400">
                Published Controls
              </p>
              <p className="text-2xl sm:text-3xl font-black text-[#7ED959] mt-1">
                {stats?.published_controls ??
                  myControls.filter((c) => c.status === 'published').length}
              </p>
            </div>
            <div className="mc-panel p-4">
              <p className="text-[11px] font-extrabold uppercase text-slate-400">
                Saved Drafts
              </p>
              <p className="text-2xl sm:text-3xl font-black text-[#FFD147] mt-1">
                {stats?.draft_controls ??
                  myControls.filter((c) => c.status === 'draft').length}
              </p>
            </div>
            <div className="mc-panel p-4">
              <p className="text-[11px] font-extrabold uppercase text-slate-400">
                Total Downloads
              </p>
              <p className="text-2xl sm:text-3xl font-black text-[#4AEDD9] mt-1">
                {(stats?.total_downloads ?? 0).toLocaleString()}
              </p>
            </div>
            <div className="mc-panel p-4">
              <p className="text-[11px] font-extrabold uppercase text-slate-400">
                Creator Rating
              </p>
              <p className="text-2xl sm:text-3xl font-black text-white mt-1 inline-flex items-center gap-1.5">
                <McStar className="w-6 h-6" />
                {stats && stats.avg_rating > 0
                  ? stats.avg_rating.toFixed(1)
                  : '—'}
              </p>
            </div>
          </div>

          <div className="mc-panel p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#2f3038]">
              <h2 className="text-sm sm:text-base font-extrabold uppercase tracking-wider text-white">
                Control Download & Rating Performance
              </h2>
              <button
                type="button"
                onClick={() => setActiveTab('manage')}
                className="text-xs font-extrabold text-[#7ED959] hover:underline"
              >
                Manage All →
              </button>
            </div>

            {loadingMine ? (
              <div className="py-6 space-y-3">
                <div className="h-14 mc-skeleton" />
                <div className="h-14 mc-skeleton" />
              </div>
            ) : myControls.length === 0 ? (
              <div className="py-10 text-center">
                <p className="text-sm font-extrabold text-white">
                  You Haven’t Uploaded Any Controls Yet
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Launch the multi-step uploader to publish your first Minecraft
                  HUD layout!
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('upload')}
                  className="mc-btn-green h-11 px-5 text-xs uppercase tracking-wider mt-4"
                >
                  <Upload className="w-4 h-4" />
                  <span>Upload First Control</span>
                </button>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {myControls.slice(0, 8).map((ctrl) => {
                  const maxDl = Math.max(
                    1,
                    ...myControls.map((c) => c.downloads)
                  );
                  const barPct = Math.max(
                    4,
                    Math.round((ctrl.downloads / maxDl) * 100)
                  );
                  return (
                    <div
                      key={ctrl.id}
                      className="bg-[#1b1c24] border border-[#2f3038] rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-extrabold text-white truncate">
                            {ctrl.title}
                          </span>
                          <span
                            className={`px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                              ctrl.status === 'draft'
                                ? 'bg-[#3D2808] text-[#FFD147] border border-[#FFAA00]'
                                : 'bg-[#1D351A] text-[#7ED959] border border-[#52A535]'
                            }`}
                          >
                            {ctrl.status}
                          </span>
                        </div>
                        <div className="mt-2 h-2.5 bg-[#101117] border border-[#2C303C] overflow-hidden">
                          <div
                            className="h-full bg-[#52A535]"
                            style={{ width: `${barPct}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex items-center gap-4 shrink-0 text-xs font-bold">
                        <span className="text-[#4AEDD9] inline-flex items-center gap-1">
                          <Download className="w-3.5 h-3.5" />
                          {ctrl.downloads.toLocaleString()}
                        </span>
                        <span className="text-[#FFD147] inline-flex items-center gap-1">
                          <McStar className="w-3.5 h-3.5" />
                          {ctrl.rating_count > 0
                            ? `${ctrl.rating_avg.toFixed(1)} (${ctrl.rating_count})`
                            : 'No ratings'}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingControl(ctrl);
                            setActiveTab('manage');
                          }}
                          className="mc-btn-stone h-8 px-2.5 text-[11px] uppercase"
                        >
                          Edit
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: MULTI-STEP CONTROL UPLOAD WIZARD */}
      {activeTab === 'upload' && (
        <div className="mc-panel p-5 sm:p-7">
          {createdControl ? (
            <div className="py-8 text-center space-y-5 mc-animate-in">
              <div className="w-16 h-16 mx-auto bg-[#1D351A] border-2 border-[#7ED959] flex items-center justify-center ">
                <Check className="w-9 h-9 text-[#7ED959]" />
              </div>
              <div>
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#7ED959]">
                  {createdControl.status === 'draft'
                    ? 'Draft Saved Safely'
                    : 'Achievement Unlocked • Published!'}
                </span>
                <h2 className="text-2xl sm:text-3xl font-black text-white mc-heading mt-1">
                  {createdControl.title}
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 mt-1.5 max-w-md mx-auto">
                  {createdControl.status === 'draft'
                    ? 'Your draft is stored privately in Developer Studio. You can edit and publish it whenever you are ready.'
                    : 'Your control configuration is now live on CS Controls Browser & the CS Launcher API!'}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                <Link
                  href={`/controls/${createdControl.slug || createdControl.id}`}
                  className="mc-btn-green h-12 px-6 text-xs uppercase tracking-wider w-full sm:w-auto"
                >
                  <Eye className="w-4 h-4" />
                  <span>Open Control Page</span>
                </Link>
                <button
                  type="button"
                  onClick={resetUploadWizard}
                  className="mc-btn-gold h-12 px-6 text-xs uppercase tracking-wider w-full sm:w-auto"
                >
                  <Plus className="w-4 h-4" />
                  <span>Upload Another Control</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resetUploadWizard();
                    setActiveTab('manage');
                  }}
                  className="mc-btn-stone h-12 px-5 text-xs uppercase tracking-wider w-full sm:w-auto"
                >
                  <span>Manage Uploads</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Step Indicator Bar */}
              <div className="grid grid-cols-4 gap-2">
                {[
                  { n: 1, label: 'Details' },
                  { n: 2, label: 'Media' },
                  { n: 3, label: 'Source' },
                  { n: 4, label: 'Publish' },
                ].map((s) => {
                  const active = step === s.n;
                  const done = step > s.n;
                  return (
                    <button
                      key={s.n}
                      type="button"
                      aria-current={active ? 'step' : undefined}
                      onClick={() => {
                        if (s.n < step || validateStep(s.n)) {
                          setStep(s.n as 1 | 2 | 3 | 4);
                        }
                      }}
                      className={`h-12 sm:h-14 px-2 rounded-xl border text-[10px] sm:text-xs font-extrabold uppercase tracking-wider transition-all truncate flex flex-col items-center justify-center gap-0.5 ${
                        active
                          ? 'bg-gradient-to-b from-[#49a131] to-[#3c8527] text-white border-[#6cc349] shadow-[0_0_18px_rgba(108,195,73,0.35)]'
                          : done
                            ? 'bg-[#182411] text-[#8ee060] border-[#3c8527]'
                            : 'bg-[#17181f] text-slate-400 border-[#2c2d36]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        {done && <Check className="w-3.5 h-3.5" />}
                        <span className="mc-font-pixel text-xs sm:text-sm">{s.n}</span>
                        <span className="hidden xs:inline">{s.label}</span>
                        <span className="xs:hidden">{s.label}</span>
                      </span>
                    </button>
                  );
                })}
              </div>

              {formError && (
                <div className="p-3.5 bg-[#2E1517] border-2 border-[#D94141] text-xs sm:text-sm font-bold text-red-200">
                  {formError}
                </div>
              )}

              {/* STEP 1: IDENTITY & DESCRIPTIONS */}
              {step === 1 && (
                <div className="space-y-4 mc-animate-in">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-300 mb-1.5">
                        1. Control Name *
                      </label>
                      <input
                        type="text"
                        maxLength={80}
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="e.g. Clutch PvP Pro HUD"
                        className="mc-slot w-full h-12 px-3.5 text-sm"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-300 mb-1.5">
                          Category *
                        </label>
                        <select
                          value={category}
                          onChange={(e) =>
                            setCategory(e.target.value as ControlCategory)
                          }
                          className="mc-slot w-full h-12 px-3 text-sm font-bold"
                        >
                          {CONTROL_CATEGORIES.map((c) => (
                            <option key={c} value={c} className="bg-[#181A20]">
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-300 mb-1.5">
                          Target Device *
                        </label>
                        <select
                          value={deviceType}
                          onChange={(e) =>
                            setDeviceType(e.target.value as DeviceType)
                          }
                          className="mc-slot w-full h-12 px-3 text-sm font-bold uppercase"
                        >
                          {DEVICE_TYPES.map((d) => (
                            <option key={d} value={d} className="bg-[#181A20]">
                              {d}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-300 mb-1.5">
                      2. Short Description{' '}
                      <span className="text-slate-500 normal-case font-bold">
                        (optional · {shortDesc.length}/160)
                      </span>
                    </label>
                    <input
                      type="text"
                      maxLength={160}
                      value={shortDesc}
                      onChange={(e) => setShortDesc(e.target.value)}
                      placeholder="Concise summary displayed on Marketplace cards..."
                      className="mc-slot w-full h-12 px-3.5 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-300 mb-1.5">
                      3. Full Description{' '}
                      <span className="text-slate-500 normal-case font-bold">
                        (optional)
                      </span>
                    </label>
                    <textarea
                      rows={5}
                      maxLength={5000}
                      value={fullDesc}
                      onChange={(e) => setFullDesc(e.target.value)}
                      placeholder="Explain button placement, finger ergonomics, hotbar keybinds, and why players will love this setup..."
                      className="mc-slot w-full p-3.5 text-sm leading-relaxed"
                    />
                  </div>

                </div>
              )}

              {/* STEP 2: VISUAL MEDIA (PREVIEW IMAGE, MAIN ICON, OPTIONAL SCREENSHOTS) */}
              {step === 2 && (
                <div className="space-y-6 mc-animate-in">
                  {/* 6. Preview Image */}
                  <div className="bg-[#1b1c24] border border-[#2f3038] rounded-xl p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-xs font-extrabold uppercase tracking-wider text-white">
                          4. Main Preview Image (16:9) *
                        </h3>
                        <p className="text-[11px] text-slate-400">
                          PNG, JPG, or WebP up to 5 MB. Shown on cards & top of
                          your control page.
                        </p>
                      </div>
                    </div>

                    {previewPreviewUrl ? (
                      <div className="relative aspect-[16/9] max-w-xl bg-[#101117] border-2 border-[#52A535] overflow-hidden">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={previewPreviewUrl}
                          alt="Selected preview"
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setPreviewFile(null);
                            setPreviewPreviewUrl(null);
                          }}
                          className="mc-btn-red h-8 px-2.5 text-[11px] absolute top-2 right-2"
                        >
                          Replace
                        </button>
                      </div>
                    ) : (
                      <label
                        onDragOver={dragOver}
                        onDrop={(e) =>
                          handleDrop(e, (files) =>
                            handleSelectPreviewFile(files[0] || null)
                          )
                        }
                        className="mc-dropzone flex flex-col items-center justify-center h-44 sm:h-48 cursor-pointer p-4 text-center"
                      >
                        <ImageIcon className="w-9 h-9 text-[#7ED959] mb-2" />
                        <span className="text-xs sm:text-sm font-extrabold text-white uppercase">
                          Drop Preview Image Here
                        </span>
                        <span className="text-[11px] text-slate-400 mt-1">
                          or tap to browse — .png, .jpg, .webp · max 5 MB
                        </span>
                        <input
                          type="file"
                          accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
                          className="hidden"
                          onChange={(e) =>
                            handleSelectPreviewFile(e.target.files?.[0] || null)
                          }
                        />
                      </label>
                    )}
                  </div>

                  {/* 5. Main Icon / Thumbnail */}
                  <div className="bg-[#1b1c24] border border-[#2f3038] rounded-xl p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-xs font-extrabold uppercase tracking-wider text-white">
                          5. Pack Icon / Square Thumbnail
                        </h3>
                        <p className="text-[11px] text-slate-400">
                          Square 1:1 icon (PNG/JPG/WebP up to 3 MB). Defaults to
                          preview if omitted.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-4">
                      {iconPreviewUrl ? (
                        <div className="relative w-24 h-24 bg-[#101117] border-2 border-[#7ED959] shrink-0">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={iconPreviewUrl}
                            alt="Pack icon"
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              setIconFile(null);
                              setIconPreviewUrl(null);
                            }}
                            className="absolute -top-2 -right-2 w-6 h-6 bg-[#B52B2B] text-white flex items-center justify-center border border-black"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <label
                          onDragOver={dragOver}
                          onDrop={(e) =>
                            handleDrop(e, (files) =>
                              handleSelectIconFile(files[0] || null)
                            )
                          }
                          className="mc-slot w-24 h-24 sm:w-28 sm:h-28 flex flex-col items-center justify-center cursor-pointer shrink-0 text-center p-2 border-dashed border-2 hover:border-[#3ab3da]"
                        >
                          <Plus className="w-6 h-6 text-[#4aedd9]" />
                          <span className="text-[10px] font-bold text-slate-300 mt-1">
                            Drop Icon
                          </span>
                          <input
                            type="file"
                            accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
                            className="hidden"
                            onChange={(e) =>
                              handleSelectIconFile(e.target.files?.[0] || null)
                            }
                          />
                        </label>
                      )}
                      <p className="text-xs text-slate-400">
                        Displayed next to your control title on cards and detail
                        pages, just like `pack_icon.png` in Minecraft!
                      </p>
                    </div>

                    {/* AI Auto-Generate (Puter.js) */}
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-3 border-t border-[#26272f]">
                      <button
                        type="button"
                        onClick={generateAutoIcon}
                        disabled={autoGenerating}
                        className="inline-flex shrink-0 items-center justify-center gap-2 px-3 py-2 text-[11px] font-extrabold uppercase tracking-wider text-[#08130a] bg-gradient-to-b from-[#8ee060] to-[#3c8527] border border-[#24531a] rounded-lg shadow-[0_2px_0_#24531a] transition-all hover:from-[#9df070] active:translate-y-[1px] active:shadow-none disabled:pointer-events-none disabled:opacity-60"
                      >
                        {autoGenerating ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Sparkles className="w-4 h-4" />
                        )}
                        {autoGenerating
                          ? 'AI is painting…'
                          : iconFile
                            ? 'Regenerate with AI'
                            : 'Auto-Generate Icon (AI)'}
                      </button>
                      <p className="text-[10px] leading-snug text-slate-500">
                        Designs a 512×512 square icon from your{' '}
                        <span className="text-slate-300 font-semibold">
                          title, category &amp; description
                        </span>{' '}
                        using free{' '}
                        <span className="text-[#8ee060] font-bold">Puter.js</span>{' '}
                        AI — no API key, no upload needed. 5–20 seconds.
                      </p>
                    </div>
                    {autoGenerating ? (
                      <p className="text-[10px] text-[#ffd94a] animate-pulse">
                        Generating with Puter.js AI — do not close this tab…
                      </p>
                    ) : null}
                  </div>

                  {/* 6. Optional Gallery Screenshots */}
                  <div className="bg-[#1b1c24] border border-[#2f3038] rounded-xl p-4 space-y-3">
                    <div>
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-white">
                        6. Optional In-Game Screenshots ({screenshotFiles.length}
                        /4)
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        Add up to 4 extra HUD screenshots for your Control
                        Details gallery.
                      </p>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {screenshotPreviews.map((url, i) => (
                        <div
                          key={url}
                          className="relative aspect-[16/9] bg-[#101117] border border-[#3a3b47] rounded-xl"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={url}
                            alt={`Gallery ${i + 1}`}
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => removeScreenshotAt(i)}
                            className="absolute top-1 right-1 w-6 h-6 bg-[#B52B2B] text-white flex items-center justify-center"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}

                      {screenshotFiles.length < 4 && (
                        <label
                          onDragOver={dragOver}
                          onDrop={(e) =>
                            handleDrop(e, (files) => {
                              const dt = new DataTransfer();
                              for (const f of files.slice(0, 4)) dt.items.add(f);
                              handleSelectScreenshots(dt.files);
                            })
                          }
                          className="mc-slot aspect-[16/9] flex flex-col items-center justify-center cursor-pointer p-2 text-center border-dashed border-2 hover:border-[#3c8527]"
                        >
                          <Plus className="w-6 h-6 text-[#8ee060]" />
                          <span className="text-[10px] font-bold text-slate-300 mt-1">
                            Drop Shot
                          </span>
                          <input
                            type="file"
                            multiple
                            accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
                            className="hidden"
                            onChange={(e) =>
                              handleSelectScreenshots(e.target.files)
                            }
                          />
                        </label>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 3: DOWNLOAD SOURCE & ADDITIONAL INFORMATION */}
              {step === 3 && (
                <div className="space-y-6 mc-animate-in">
                  {/* 7. Download Link or Control File */}
                  <div className="bg-[#1b1c24] border border-[#2f3038] rounded-xl p-4 space-y-4">
                    <div>
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-white">
                        7. Control File or Download Link *
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        Upload a validated `.json` control layout file (stored
                        permanently on our CDN), provide an HTTPS download link,
                        or include both!
                      </p>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: 'file', label: 'Control .JSON File' },
                          { id: 'link', label: 'HTTPS Download Link' },
                          { id: 'both', label: 'File + Mirror Link' },
                        ] as const
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setSourceMode(m.id)}
                          className={`h-10 px-2 text-[11px] font-extrabold uppercase ${
                            sourceMode === m.id
                              ? 'mc-btn-green'
                              : 'mc-btn-stone'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>

                    {(sourceMode === 'file' || sourceMode === 'both') && (
                      <div>
                        <label
                          onDragOver={dragOver}
                          onDrop={(e) =>
                            handleDrop(e, (files) =>
                              handleSelectControlJson(files[0] || null)
                            )
                          }
                          className="mc-dropzone flex items-center justify-between gap-3 p-4 sm:p-5 cursor-pointer"
                        >
                          <div className="flex items-center gap-4 min-w-0">
                            <FileJson className="w-9 h-9 text-[#8ee060] shrink-0" />
                            <div className="min-w-0">
                              <p className="text-xs sm:text-sm font-extrabold text-white truncate">
                                {controlFile
                                  ? `${controlFile.name} (${Math.max(1, Math.round(controlFile.size / 1024))} KB)`
                                  : 'Drop Control Layout (.json) Here'}
                              </p>
                              <p className="text-[11px] text-slate-400">
                                or tap to browse · strict JSON validation · max
                                2 MB · permanent zero-expiry storage
                              </p>
                            </div>
                          </div>
                          <span className="mc-btn-stone h-10 px-4 text-xs uppercase shrink-0">
                            Browse
                          </span>
                          <input
                            type="file"
                            accept=".json,application/json"
                            className="hidden"
                            onChange={(e) =>
                              handleSelectControlJson(
                                e.target.files?.[0] || null
                              )
                            }
                          />
                        </label>
                      </div>
                    )}

                    {(sourceMode === 'link' || sourceMode === 'both') && (
                      <div>
                        <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-300 mb-1.5">
                          External HTTPS Download Link *
                        </label>
                        <div className="relative">
                          <Link2 className="w-4 h-4 text-[#4AEDD9] absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="url"
                            value={externalUrl}
                            onChange={(e) => setExternalUrl(e.target.value)}
                            placeholder="https://example.com/my-control-pack.json"
                            className="mc-slot w-full h-12 pl-10 pr-3.5 text-sm"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* 8. Additional Information */}
                  <div className="bg-[#1b1c24] border border-[#2f3038] rounded-xl p-4 space-y-4">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-white">
                      8. Additional Information & Setup Specs
                    </h3>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
                          Grip Style
                        </label>
                        <input
                          type="text"
                          maxLength={40}
                          value={gripStyle}
                          onChange={(e) => setGripStyle(e.target.value)}
                          placeholder="e.g. 4-Finger Claw"
                          className="mc-slot w-full h-11 px-3 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
                          Recommended Sensitivity
                        </label>
                        <input
                          type="text"
                          maxLength={30}
                          value={sensitivity}
                          onChange={(e) => setSensitivity(e.target.value)}
                          placeholder="e.g. 68 - 75"
                          className="mc-slot w-full h-11 px-3 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
                          HUD Opacity
                        </label>
                        <input
                          type="text"
                          maxLength={20}
                          value={hudOpacity}
                          onChange={(e) => setHudOpacity(e.target.value)}
                          placeholder="e.g. 80%"
                          className="mc-slot w-full h-11 px-3 text-xs"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
                        Changelog
                      </label>
                      <input
                        type="text"
                        maxLength={400}
                        value={changelog}
                        onChange={(e) => setChangelog(e.target.value)}
                        className="mc-slot w-full h-11 px-3 text-xs"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
                        Installation / Keybind Notes
                      </label>
                      <textarea
                        rows={2}
                        maxLength={600}
                        value={extraNotes}
                        onChange={(e) => setExtraNotes(e.target.value)}
                        placeholder="Optional setup tips for players..."
                        className="mc-slot w-full p-3 text-xs"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 4: FINAL REVIEW, SAVE DRAFT OR PUBLISH */}
              {step === 4 && (
                <div className="space-y-5 mc-animate-in">
                  <div className="bg-[#1b1c24] border border-[#2f3038] rounded-xl p-4 sm:p-5">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#7ED959]">
                      Ready For Launch
                    </span>
                    <h3 className="text-lg sm:text-xl font-black text-white mt-0.5">
                      {title || 'Untitled Control'}
                    </h3>
                    <p className="text-xs text-slate-300 mt-1">
                      {shortDesc.trim() || 'No description provided.'}
                    </p>

                    <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                      <div className="mc-slot p-2.5">
                        <span className="text-[10px] uppercase text-slate-400 block">
                          Category
                        </span>
                        <strong className="text-white">{category}</strong>
                      </div>
                      <div className="mc-slot p-2.5">
                        <span className="text-[10px] uppercase text-slate-400 block">
                          Device
                        </span>
                        <strong className="text-white uppercase">
                          {deviceType}
                        </strong>
                      </div>
                      <div className="mc-slot p-2.5">
                        <span className="text-[10px] uppercase text-slate-400 block">
                          Download Source
                        </span>
                        <strong className="text-[#4AEDD9] uppercase">
                          {sourceMode}
                        </strong>
                      </div>
                    </div>

                    {previewPreviewUrl && (
                      <div className="mt-4 aspect-[16/9] max-w-md border border-[#3a3b47] rounded-xl overflow-hidden">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={previewPreviewUrl}
                          alt="Final preview"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                  </div>

                  {/* Animated Upload Progress Bar */}
                  {uploading && (
                    <div className="mc-slot p-4 space-y-2">
                      <div className="flex items-center justify-between text-xs font-extrabold">
                        <span className="text-[#7ED959] uppercase">
                          Uploading & Validating Assets...
                        </span>
                        <span className="font-mono text-white">
                          {uploadProgress}%
                        </span>
                      </div>
                      <div className="h-4 bg-[#0D0F13] border border-[#2f3038] rounded-xl overflow-hidden">
                        <div
                          className="h-full bg-[#52A535] transition-all duration-200"
                          style={{ width: `${uploadProgress}%` }}
                        />
                      </div>
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row gap-3">
                    <button
                      type="button"
                      disabled={uploading}
                      onClick={() => submitControlUpload('draft')}
                      className="mc-btn-stone h-12 px-6 text-xs sm:text-sm uppercase tracking-wider flex-1"
                    >
                      Save as Draft
                    </button>
                    <button
                      type="button"
                      disabled={uploading}
                      onClick={() => submitControlUpload('published')}
                      className="mc-btn-green mc-shine mc-play-btn h-14 sm:h-16 px-8 text-sm sm:text-base uppercase tracking-widest flex-1"
                    >
                      <Upload className="w-5 h-5" />
                      <span>
                        {uploading ? 'Publishing…' : 'Publish Control Live'}
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {/* Wizard Prev / Next Footer — sticky above the mobile nav */}
              <div className="pt-3 pb-1 lg:pt-4 border-t border-[#2c2d36] flex items-center justify-between gap-2 sticky bottom-[4.5rem] lg:static z-10 bg-[#1e2026]/95 backdrop-blur-sm -mx-2 px-2 lg:mx-0 lg:px-0">
                <button
                  type="button"
                  disabled={step === 1 || uploading}
                  onClick={() =>
                    setStep((s) => Math.max(1, s - 1) as 1 | 2 | 3 | 4)
                  }
                  className="mc-btn-stone h-11 px-4 text-xs uppercase"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Previous</span>
                </button>

                {step < 4 && (
                  <button
                    type="button"
                    onClick={() => {
                      const next = (step + 1) as 1 | 2 | 3 | 4;
                      if (validateStep(next)) setStep(next);
                    }}
                    className="mc-btn-green h-11 px-5 text-xs uppercase"
                  >
                    <span>Next Step</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: MANAGE EXISTING UPLOADS (PUBLISHED & DRAFTS) */}
      {activeTab === 'manage' && (
        <div className="mc-panel p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#2f3038]">
            <h2 className="text-base sm:text-lg font-extrabold text-white uppercase tracking-wider">
              Manage Your Controls ({filteredMine.length})
            </h2>
            <div className="flex items-center gap-2">
              {(['all', 'published', 'draft'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setManageFilter(f)}
                  className={`h-9 px-3 text-xs font-extrabold uppercase ${
                    manageFilter === f ? 'mc-btn-green' : 'mc-btn-stone'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          {loadingMine ? (
            <div className="space-y-3">
              <div className="h-20 mc-skeleton" />
              <div className="h-20 mc-skeleton" />
            </div>
          ) : filteredMine.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm font-extrabold text-white">
                No Controls In This View
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('upload')}
                className="mc-btn-green h-11 px-5 text-xs uppercase mt-4"
              >
                <Plus className="w-4 h-4" />
                <span>Create Control</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredMine.map((ctrl) => (
                <div
                  key={ctrl.id}
                  className="bg-[#1b1c24] border border-[#2f3038] rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={ctrl.icon_url || ctrl.preview_url}
                      alt={ctrl.title}
                      className="w-16 h-16 object-cover border border-[#3a3b47] rounded-xl shrink-0 bg-[#101117]"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/controls/${ctrl.slug || ctrl.id}`}
                          className="text-sm sm:text-base font-extrabold text-white hover:text-[#7ED959] truncate"
                        >
                          {ctrl.title}
                        </Link>
                        <span
                          className={`px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                            ctrl.status === 'draft'
                              ? 'bg-[#3D2808] text-[#FFD147] border border-[#FFAA00]'
                              : 'bg-[#1D351A] text-[#7ED959] border border-[#52A535]'
                          }`}
                        >
                          {ctrl.status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-1 line-clamp-1">
                        {ctrl.category} • {ctrl.device_type.toUpperCase()} •{' '}
                        {ctrl.downloads.toLocaleString()} Downloads • ★{' '}
                        {ctrl.rating_count > 0
                          ? `${ctrl.rating_avg.toFixed(1)} (${ctrl.rating_count})`
                          : 'Unrated'}
                      </p>
                      <div className="flex items-center gap-1.5 mt-0.5 min-w-0">
                        <a
                          href={`/controls/${ctrl.slug || ctrl.id}`}
                          target="_blank"
                          rel="noreferrer"
                          title={ctrl.slug || ctrl.id}
                          className="text-[11px] font-mono text-[#4aedd9] hover:underline truncate"
                        >
                          /controls/{ctrl.slug || ctrl.id}
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopyControlLink(ctrl.slug || ctrl.id)
                          }
                          className="shrink-0 w-6 h-6 inline-flex items-center justify-center text-slate-500 hover:text-white"
                          aria-label="Copy public link"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Link
                      href={`/controls/${ctrl.slug || ctrl.id}`}
                      className="mc-btn-stone h-9 px-3 text-xs uppercase"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>View</span>
                    </Link>

                    <button
                      type="button"
                      onClick={() => handleToggleStatus(ctrl)}
                      className="mc-btn-stone h-9 px-3 text-xs uppercase"
                    >
                      {ctrl.status === 'draft' ? 'Publish' : 'Set Draft'}
                    </button>

                    <button
                      type="button"
                      onClick={() => setEditingControl(ctrl)}
                      className="mc-btn-gold h-9 px-3 text-xs uppercase"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDeleteConfirmId(ctrl.id)}
                      className="mc-btn-red h-9 px-3 text-xs uppercase"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: ADMINISTRATOR MODERATION CONSOLE */}
      {activeTab === 'admin' && profile?.role === 'admin' && (
        <div className="mc-panel p-5 sm:p-6 space-y-4">
          <div className="pb-3 border-b border-[#2f3038]">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#D8B4FE]">
              Server-Enforced RBAC • Administrator Role
            </span>
            <h2 className="text-lg font-black text-white mt-0.5">
              Marketplace Featured & Moderation Queue
            </h2>
          </div>

          {loadingAdmin ? (
            <div className="h-24 mc-skeleton" />
          ) : (
            <div className="space-y-2.5">
              {adminControls.map((ctrl) => (
                <div
                  key={ctrl.id}
                  className="bg-[#1b1c24] border border-[#2f3038] rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold text-white truncate">
                      {ctrl.title}{' '}
                      <span className="text-xs font-normal text-slate-400">
                        by {ctrl.author} ({ctrl.id})
                      </span>
                    </p>
                    <p className="text-xs text-slate-400">
                      {ctrl.category} • {ctrl.status.toUpperCase()} •{' '}
                      {ctrl.downloads.toLocaleString()} DLs
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleAdminFeatureToggle(ctrl)}
                      className={`h-9 px-3 text-xs uppercase ${
                        ctrl.is_featured ? 'mc-btn-gold' : 'mc-btn-stone'
                      }`}
                    >
                      {ctrl.is_featured ? '★ Featured' : 'Feature'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteConfirmId(ctrl.id)}
                      className="mc-btn-red h-9 px-3 text-xs uppercase"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* EDIT CONTROL MODAL / DRAWER */}
      {editingControl && accessToken && (
        <EditControlModal
          control={editingControl}
          accessToken={accessToken}
          saving={editSaving}
          setSaving={setEditSaving}
          onClose={() => setEditingControl(null)}
          onSaved={async (updated) => {
            setEditingControl(null);
            notify('Control Updated!', `${updated.title} changes saved.`);
            await loadMyControls();
          }}
        />
      )}

      {/* DELETE CONFIRMATION DIALOG */}
      {deleteConfirmId && (
        <div
          className="fixed inset-0 z-[90] bg-black/80 flex items-center justify-center p-4"
          onClick={() => setDeleteConfirmId(null)}
        >
          <div
            className="mc-panel mc-animate-in max-w-md w-full p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-black text-white">
              Delete Control Permanently?
            </h3>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              This will permanently remove{' '}
              <strong className="text-white font-mono">{deleteConfirmId}</strong>{' '}
              from the Marketplace, Launcher API, and your Developer Studio.
            </p>
            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmId(null)}
                className="mc-btn-stone h-11 text-xs uppercase"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleDeleteControl(deleteConfirmId)}
                className="mc-btn-red h-11 text-xs uppercase"
              >
                Delete Forever
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function EditControlModal({
  control,
  accessToken,
  saving,
  setSaving,
  onClose,
  onSaved,
}: {
  control: PublicControlItem;
  accessToken: string;
  saving: boolean;
  setSaving: (v: boolean) => void;
  onClose: () => void;
  onSaved: (updated: PublicControlItem) => Promise<void>;
}) {
  const [title, setTitle] = useState(control.title);
  const [shortDesc, setShortDesc] = useState(control.short_description || '');
  const [fullDesc, setFullDesc] = useState(
    control.full_description || control.description || ''
  );
  const [category, setCategory] = useState<ControlCategory>(control.category);
  const [deviceType, setDeviceType] = useState<DeviceType>(control.device_type);
  const [status, setStatus] = useState<ControlStatus>(control.status);
  const [externalUrl, setExternalUrl] = useState(
    control.external_download_url || ''
  );
  const [gripStyle, setGripStyle] = useState(
    control.additional_info?.grip_style || ''
  );
  const [changelog, setChangelog] = useState(
    control.additional_info?.changelog || ''
  );
  const [newPreview, setNewPreview] = useState<File | null>(null);
  const [newIcon, setNewIcon] = useState<File | null>(null);
  const [newJsonFile, setNewJsonFile] = useState<File | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setSaving(true);

    try {
      const fd = new FormData();
      fd.append('title', title.trim());
      fd.append('short_description', shortDesc.trim());
      fd.append('full_description', fullDesc.trim());
      fd.append('category', category);
      fd.append('device_type', deviceType);
      fd.append('status', status);
      fd.append('external_download_url', externalUrl.trim());
      fd.append(
        'additional_info',
        JSON.stringify({
          ...control.additional_info,
          grip_style: gripStyle.trim(),
          changelog: changelog.trim(),
        })
      );
      if (newPreview) fd.append('preview_image', newPreview);
      if (newIcon) fd.append('icon_image', newIcon);
      if (newJsonFile) fd.append('control_file', newJsonFile);

      const res = await fetch(`/api/v1/controls/${control.id}`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${accessToken}` },
        body: fd,
      });
      const json = await res.json();
      if (json.status === 'success' && json.data) {
        await onSaved(json.data as PublicControlItem);
      } else {
        setErr(json.message || 'Could not update control.');
      }
    } catch {
      setErr('Network error while saving control updates.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[85] bg-black/80 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSave}
        onClick={(e) => e.stopPropagation()}
        className="mc-panel mc-animate-in w-full sm:max-w-2xl max-h-[92vh] overflow-y-auto p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-center justify-between pb-3 border-b border-[#2f3038]">
          <h3 className="text-base sm:text-lg font-extrabold text-white">
            Edit Control • {control.id}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="mc-btn-stone w-9 h-9"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {err && (
          <div className="p-3 bg-[#2E1517] border-2 border-[#D94141] text-xs font-bold text-red-200">
            {err}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-extrabold uppercase text-slate-300 mb-1">
              Control Name
            </label>
            <input
              type="text"
              required
              minLength={3}
              maxLength={80}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mc-slot w-full h-11 px-3 text-sm"
            />
            <p className="text-[10px] font-mono text-slate-500 mt-1 truncate">
              URL: /controls/
              <span className="text-[#8ee060]">{slugifyControlTitle(title)}</span>
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-[11px] font-extrabold uppercase text-slate-300 mb-1">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ControlCategory)}
                className="mc-slot w-full h-11 px-2 text-xs font-bold"
              >
                {CONTROL_CATEGORIES.map((c) => (
                  <option key={c} value={c} className="bg-[#181A20]">
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-extrabold uppercase text-slate-300 mb-1">
                Device
              </label>
              <select
                value={deviceType}
                onChange={(e) => setDeviceType(e.target.value as DeviceType)}
                className="mc-slot w-full h-11 px-2 text-xs font-bold uppercase"
              >
                {DEVICE_TYPES.map((d) => (
                  <option key={d} value={d} className="bg-[#181A20]">
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-extrabold uppercase text-slate-300 mb-1">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ControlStatus)}
                className="mc-slot w-full h-11 px-2 text-xs font-bold uppercase"
              >
                <option value="published" className="bg-[#181A20]">
                  Published
                </option>
                <option value="draft" className="bg-[#181A20]">
                  Draft
                </option>
              </select>
            </div>
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-extrabold uppercase text-slate-300 mb-1">
            Short Description
          </label>
          <input
            type="text"
            maxLength={180}
            value={shortDesc}
            onChange={(e) => setShortDesc(e.target.value)}
            className="mc-slot w-full h-11 px-3 text-sm"
          />
        </div>

        <div>
          <label className="block text-[11px] font-extrabold uppercase text-slate-300 mb-1">
            Full Description
          </label>
          <textarea
            rows={4}
            maxLength={5000}
            value={fullDesc}
            onChange={(e) => setFullDesc(e.target.value)}
            className="mc-slot w-full p-3 text-sm"
          />
        </div>

        <div>
          <label className="block text-[11px] font-extrabold uppercase text-slate-300 mb-1">
            External HTTPS Download Link
          </label>
          <input
            type="url"
            value={externalUrl}
            onChange={(e) => setExternalUrl(e.target.value)}
            placeholder="https://..."
            className="mc-slot w-full h-11 px-3 text-xs"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-extrabold uppercase text-slate-300 mb-1">
              Grip Style
            </label>
            <input
              type="text"
              value={gripStyle}
              onChange={(e) => setGripStyle(e.target.value)}
              className="mc-slot w-full h-11 px-3 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-extrabold uppercase text-slate-300 mb-1">
              Changelog
            </label>
            <input
              type="text"
              value={changelog}
              onChange={(e) => setChangelog(e.target.value)}
              className="mc-slot w-full h-11 px-3 text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
          <label className="mc-slot p-2.5 cursor-pointer text-xs">
            <span className="font-extrabold text-[#7ED959] block">
              Replace Preview Image
            </span>
            <span className="text-[11px] text-slate-400 truncate block">
              {newPreview ? newPreview.name : 'Keep current preview'}
            </span>
            <input
              type="file"
              accept=".png,.jpg,.jpeg,.webp"
              className="hidden"
              onChange={(e) => setNewPreview(e.target.files?.[0] || null)}
            />
          </label>

          <label className="mc-slot p-2.5 cursor-pointer text-xs">
            <span className="font-extrabold text-[#FFD147] block">
              Replace Main Icon
            </span>
            <span className="text-[11px] text-slate-400 truncate block">
              {newIcon ? newIcon.name : 'Keep current icon'}
            </span>
            <input
              type="file"
              accept=".png,.jpg,.jpeg,.webp"
              className="hidden"
              onChange={(e) => setNewIcon(e.target.files?.[0] || null)}
            />
          </label>

          <label className="mc-slot p-2.5 cursor-pointer text-xs">
            <span className="font-extrabold text-[#4AEDD9] block">
              Replace .JSON File
            </span>
            <span className="text-[11px] text-slate-400 truncate block">
              {newJsonFile ? newJsonFile.name : 'Keep current file'}
            </span>
            <input
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => setNewJsonFile(e.target.files?.[0] || null)}
            />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-3 border-t border-[#2f3038]">
          <button
            type="button"
            onClick={onClose}
            className="mc-btn-stone h-12 text-xs uppercase"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="mc-btn-green h-12 text-xs uppercase"
          >
            {saving ? 'Saving Updates...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
}
