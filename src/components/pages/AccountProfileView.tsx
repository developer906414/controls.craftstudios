'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Camera,
  Check,
  Download,
  ExternalLink,
  KeyRound,
  Layers,
  LogOut,
  Save,
  Upload,
} from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { McStar, PlayerAvatar, RoleBadge,
  McCraftingIcon,
} from '@/components/ui/McIcons';

export default function AccountProfileView() {
  const {
    user,
    accessToken,
    profile,
    stats,
    loadingAuth,
    openAuthModal,
    refreshProfile,
    signOut,
    notify,
  } = useApp();

  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    if (profile) {
      setUsername(profile.username || '');
      setDisplayName(profile.display_name || '');
      setBio(profile.bio || '');
    }
  }, [profile]);

  if (!loadingAuth && !user) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12 sm:py-20">
        <div className="mc-panel p-6 sm:p-10 text-center space-y-4">
          <h1 className="text-2xl sm:text-3xl font-black text-white mc-heading">
            Account & Profile Settings
          </h1>
          <p className="text-xs sm:text-sm text-slate-300">
            Sign in or register to customize your profile picture, claim a
            unique @username, and unlock Developer Studio.
          </p>
          <div className="flex flex-col sm:flex-row justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="mc-btn-green h-12 px-6 text-xs uppercase"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => openAuthModal('signup')}
              className="mc-btn-stone h-12 px-6 text-xs uppercase"
            >
              Create Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleAvatarChange = async (file: File | null) => {
    if (!file || !accessToken) return;
    if (file.size > 3 * 1024 * 1024) {
      notify('Image Too Large', 'Avatar must be 3 MB or smaller.', 'error');
      return;
    }

    setUploadingAvatar(true);
    try {
      const fd = new FormData();
      fd.append('avatar', file);
      const res = await fetch('/api/v1/profile/avatar', {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
        body: fd,
      });
      const json = await res.json();
      if (json.status === 'success') {
        await refreshProfile();
        notify('Profile Picture Updated!', 'New avatar saved permanently.');
      } else {
        notify('Avatar Error', json.message || 'Upload failed.', 'error');
      }
    } catch {
      notify('Network Error', 'Could not upload avatar.', 'error');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;
    setSavingProfile(true);
    try {
      const res = await fetch('/api/v1/profile', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          username: username.trim(),
          display_name: displayName.trim(),
          bio: bio.trim(),
        }),
      });
      const json = await res.json();
      if (json.status === 'success') {
        await refreshProfile();
        notify('Profile Saved!', 'Username and creator details updated.');
      } else {
        notify('Update Error', json.message || 'Failed to update.', 'error');
      }
    } catch {
      notify('Network Error', 'Could not save profile changes.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      notify('Weak Password', 'Enter at least 6 characters.', 'error');
      return;
    }
    setSavingPassword(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (error) throw error;
      setNewPassword('');
      notify('Password Updated!', 'Your account password has been changed.');
    } catch (err) {
      notify(
        'Security Error',
        err instanceof Error ? err.message : 'Failed to update password.',
        'error'
      );
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6">
      {/* Top Identity & Stats Card — launcher account-panel style banner */}
      <div className="mc-panel overflow-hidden">
        <div
          aria-hidden="true"
          className="h-24 sm:h-28 bg-cover bg-[position:65%_30%] border-b border-[#262732]"
          style={{
            backgroundImage:
              'linear-gradient(180deg, rgba(13,13,20,0.25) 0%, rgba(30,32,38,0.9) 100%), url(/images/banner-cs-control-browser.jpg)',
          }}
        />
        <div className="p-5 sm:p-7 -mt-10 sm:-mt-14 relative">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-center gap-4 min-w-0">
            <div className="relative shrink-0 rounded-2xl ring-4 ring-[#1e2026] bg-[#1e2026]">
              <PlayerAvatar
                username={profile?.username}
                displayName={profile?.display_name}
                avatarUrl={profile?.avatar_url}
                sizeClass="w-20 h-20"
              />
              <label
                title="Change Profile Picture"
                className="absolute -bottom-2 -right-2 mc-btn-green w-9 h-9 cursor-pointer"
              >
                <Camera className="w-4 h-4" />
                <input
                  type="file"
                  accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
                  className="hidden"
                  disabled={uploadingAvatar}
                  onChange={(e) =>
                    handleAvatarChange(e.target.files?.[0] || null)
                  }
                />
              </label>
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-black text-white mc-heading truncate">
                  {profile?.display_name || 'Player'}
                </h1>
                <RoleBadge role={profile?.role} />
              </div>
              <p className="text-xs sm:text-sm font-mono text-[#4AEDD9] truncate mt-0.5">
                @{profile?.username || '...'}
              </p>
              <p className="text-xs text-slate-400 mt-1 truncate">
                {user?.email} • Joined{' '}
                {profile?.created_at
                  ? new Date(profile.created_at).toLocaleDateString()
                  : 'Recently'}
              </p>
              {uploadingAvatar && (
                <p className="text-xs text-[#7ED959] font-bold mt-1">
                  Uploading profile picture...
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {profile?.username && (
              <Link
                href={`/users/${encodeURIComponent(profile.username)}`}
                className="mc-btn-stone h-10 px-3.5 text-xs uppercase"
              >
                <span>Public Profile</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            )}
            <button
              type="button"
              onClick={signOut}
              className="mc-btn-red h-10 px-3.5 text-xs uppercase"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Logout</span>
            </button>
          </div>
        </div>

        {/* Account Creator Metrics */}
        <div className="mt-6 grid grid-cols-3 gap-3">
          <div className="bg-[#1a1b23] border border-[#2f3038] rounded-xl p-3.5 text-center">
            <p className="text-lg sm:text-xl font-black text-[#7ED959] inline-flex items-center gap-1.5">
              <Layers className="w-4 h-4" />
              {(stats?.published_controls ?? 0) + (stats?.draft_controls ?? 0)}
            </p>
            <p className="text-[10px] sm:text-xs uppercase font-bold text-slate-400">
              Total Controls
            </p>
          </div>
          <div className="bg-[#1a1b23] border border-[#2f3038] rounded-xl p-3.5 text-center">
            <p className="text-lg sm:text-xl font-black text-[#4AEDD9] inline-flex items-center gap-1.5">
              <Download className="w-4 h-4" />
              {(stats?.total_downloads ?? 0).toLocaleString()}
            </p>
            <p className="text-[10px] sm:text-xs uppercase font-bold text-slate-400">
              Downloads Received
            </p>
          </div>
          <div className="bg-[#1a1b23] border border-[#2f3038] rounded-xl p-3.5 text-center">
            <p className="text-lg sm:text-xl font-black text-[#FFD147] inline-flex items-center gap-1.5">
              <McStar className="w-4 h-4" />
              {stats && stats.avg_rating > 0
                ? stats.avg_rating.toFixed(1)
                : '—'}
            </p>
            <p className="text-[10px] sm:text-xs uppercase font-bold text-slate-400">
              {stats?.total_ratings ?? 0} Ratings
            </p>
          </div>
        </div>
        </div>
      </div>

      {/* DEDICATED "DEVELOPER STUDIO" SECTION INSIDE USER PROFILE */}
      <section className="mc-panel p-5 sm:p-7 border-l-4 border-l-[#FFAA00]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#FFD147]">
              <McCraftingIcon className="w-4 h-4" />
              <span>Creator Panel • Dedicated Workspace</span>
            </div>
            <h2 className="text-lg sm:text-2xl font-black text-white mc-heading mt-1">
              Developer Studio
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-2xl leading-relaxed">
              Upload new Minecraft controls, save private drafts, manage
              preview screenshots & download links, and track live download and
              rating statistics.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 shrink-0">
            <Link
              href="/studio?tab=upload"
              className="mc-btn-green h-12 px-5 text-xs uppercase tracking-wider"
            >
              <Upload className="w-4 h-4" />
              <span>Upload Control</span>
            </Link>
            <Link
              href="/studio"
              className="mc-btn-gold h-12 px-5 text-xs uppercase tracking-wider"
            >
              <McCraftingIcon className="w-4 h-4" />
              <span>Open Studio</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Edit Profile & Account Security Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-7 mc-panel p-5 sm:p-6 space-y-4"
        >
          <h2 className="text-sm sm:text-base font-extrabold uppercase tracking-wider text-white pb-3 border-b border-[#2f3038]">
            Edit Profile & Unique Username
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-extrabold uppercase text-slate-300 mb-1.5">
                Unique @Username *
              </label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={28}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="mc-slot w-full h-12 px-3.5 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold uppercase text-slate-300 mb-1.5">
                Display Name *
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={50}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="mc-slot w-full h-12 px-3.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-extrabold uppercase text-slate-300 mb-1.5">
              Creator Bio / About ({bio.length}/400)
            </label>
            <textarea
              rows={3}
              maxLength={400}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Tell players about your device, PvP style, or HUD setups..."
              className="mc-slot w-full p-3 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={savingProfile}
            className="mc-btn-green h-12 px-6 text-xs uppercase tracking-wider"
          >
            <Save className="w-4 h-4" />
            <span>{savingProfile ? 'Saving...' : 'Save Profile Details'}</span>
          </button>
        </form>

        <form
          onSubmit={handlePasswordUpdate}
          className="lg:col-span-5 mc-panel p-5 sm:p-6 space-y-4 flex flex-col justify-between"
        >
          <div className="space-y-4">
            <h2 className="text-sm sm:text-base font-extrabold uppercase tracking-wider text-white pb-3 border-b border-[#2f3038]">
              Account Security
            </h2>

            <div>
              <label className="block text-xs font-extrabold uppercase text-slate-300 mb-1.5">
                Change Password
              </label>
              <input
                type="password"
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter new password (min 6 chars)"
                className="mc-slot w-full h-12 px-3.5 text-sm"
              />
            </div>

            <div className="mc-slot p-3 text-xs text-slate-400 space-y-1">
              <p className="inline-flex items-center gap-1.5 text-[#7ED959] font-bold">
                <Check className="w-3.5 h-3.5" />
                Profile Photo Upload Enabled (.png / .jpg / .webp)
              </p>
              <p>
                Click the green camera button on your avatar above to upload a
                new profile picture at any time.
              </p>
            </div>
          </div>

          <button
            type="submit"
            disabled={savingPassword || !newPassword}
            className="mc-btn-stone w-full h-12 text-xs uppercase tracking-wider"
          >
            <KeyRound className="w-4 h-4 text-[#FFD147]" />
            <span>
              {savingPassword ? 'Updating...' : 'Update Account Password'}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}
