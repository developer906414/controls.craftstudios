'use client';

import React, { useState } from 'react';
import { X, ShieldCheck, LogIn, UserPlus } from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { McBlockLogo, McKeyIcon, McCraftingIcon } from '@/components/ui/McIcons';

export default function AuthModal({
  initialTab = 'login',
  onClose,
  onSuccess,
}: {
  initialTab?: 'login' | 'signup';
  onClose: () => void;
  onSuccess: () => Promise<void> | void;
}) {
  const [tab, setTab] = useState<'login' | 'signup'>(initialTab);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    const supabase = getSupabaseBrowserClient();

    try {
      if (tab === 'login') {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInErr) throw signInErr;
        await onSuccess();
      } else {
        const cleanUser = username.trim().replace(/[^a-zA-Z0-9_.-]/g, '');
        if (cleanUser.length < 3 || cleanUser.length > 28) {
          throw new Error(
            'Username must be 3–28 characters (letters, numbers, _ . -).'
          );
        }
        const cleanDisplay = (displayName.trim() || cleanUser).slice(0, 50);

        const { data: signUpData, error: signUpErr } =
          await supabase.auth.signUp({
            email: email.trim(),
            password,
            options: {
              data: {
                username: cleanUser,
                display_name: cleanDisplay,
              },
            },
          });

        if (signUpErr) throw signUpErr;

        // Immediately claim exact desired unique username if session returned
        if (signUpData.session?.access_token) {
          await fetch('/api/v1/profile', {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${signUpData.session.access_token}`,
            },
            body: JSON.stringify({
              username: cleanUser,
              display_name: cleanDisplay,
            }),
          });
        }

        await onSuccess();
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Authentication failed. Try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleOAuth = async (provider: 'discord' | 'google') => {
    setError(null);
    const supabase = getSupabaseBrowserClient();
    const { error: oauthErr } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    });
    if (oauthErr) {
      setError(oauthErr.message);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] bg-black/80 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="mc-panel mc-animate-in w-full sm:max-w-md max-h-[92vh] overflow-y-auto p-5 sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#2f3038]">
          <div className="flex items-center gap-3 min-w-0">
            <McBlockLogo className="h-14 w-auto shrink-0" />
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold text-white mc-heading truncate">
                {tab === 'login' ? 'Minecraft Hub Sign In' : 'Create Creator Account'}
              </h2>
              <p className="text-xs text-slate-400">
                Rate controls, customize your profile & access Developer Studio
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="mc-btn-stone w-10 h-10 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Switch Tabs */}
        <div className="grid grid-cols-2 gap-2 mt-4">
          <button
            type="button"
            onClick={() => {
              setTab('login');
              setError(null);
            }}
            className={`h-11 text-xs uppercase tracking-wider font-extrabold flex items-center justify-center gap-2 ${
              tab === 'login' ? 'mc-btn-green' : 'mc-btn-stone'
            }`}
          >
            <LogIn className="w-4 h-4" />
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('signup');
              setError(null);
            }}
            className={`h-11 text-xs uppercase tracking-wider font-extrabold flex items-center justify-center gap-2 ${
              tab === 'signup' ? 'mc-btn-green' : 'mc-btn-stone'
            }`}
          >
            <UserPlus className="w-4 h-4" />
            Register
          </button>
        </div>

        {error && (
          <div className="mt-4 p-3 bg-[#2E1517] border-2 border-[#D94141] text-xs text-red-200 font-semibold">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          {tab === 'signup' && (
            <>
              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-300 mb-1.5">
                  Unique Username *
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={28}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g. NotchClaw_MC"
                  className="mc-slot w-full h-12 px-3.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-300 mb-1.5">
                  Display Name
                </label>
                <input
                  type="text"
                  maxLength={50}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g. NotchClaw"
                  className="mc-slot w-full h-12 px-3.5 text-sm"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-300 mb-1.5">
              Email Address *
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="player@minecraft.net"
              className="mc-slot w-full h-12 px-3.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-300 mb-1.5">
              Password *
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="mc-slot w-full h-12 px-3.5 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="mc-btn-green w-full h-12 text-sm uppercase tracking-wider mt-2"
          >
            {submitting ? (
              'Authenticating...'
            ) : tab === 'login' ? (
              <>
                <McKeyIcon className="w-5 h-5" />
                <span>Enter CS Controls Browser</span>
              </>
            ) : (
              <>
                <McCraftingIcon className="w-5 h-5" />
                <span>Create Account &amp; Unlock Studio</span>
              </>
            )}
          </button>
        </form>

        <div className="mt-4 pt-4 border-t border-[#2f3038]">
          <p className="text-[11px] uppercase tracking-wider font-bold text-slate-400 text-center mb-2.5">
            Or Quick Connect OAuth
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => handleOAuth('discord')}
              className="mc-btn-stone h-11 text-xs font-bold"
            >
              Discord
            </button>
            <button
              type="button"
              onClick={() => handleOAuth('google')}
              className="mc-btn-stone h-11 text-xs font-bold"
            >
              Google
            </button>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2 text-[11px] text-slate-400 bg-[#17181f] p-2.5 border border-[#2C303B]">
          <ShieldCheck className="w-4 h-4 text-[#6CC349] shrink-0" />
          <span>
            Protected by Supabase Auth & Row-Level Security. Only you can manage your uploaded controls.
          </span>
        </div>
      </div>
    </div>
  );
}
