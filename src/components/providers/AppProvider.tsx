'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import type { User } from '@supabase/supabase-js';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import type { CreatorStats, UserProfile } from '@/lib/types';
import AuthModal from '@/components/modals/AuthModal';
import CreatorProfileModal from '@/components/modals/CreatorProfileModal';
import { playSuccessSound, playErrorSound } from '@/lib/sound';

export interface ToastNotice {
  id: number;
  title: string;
  subtitle?: string;
  tone?: 'success' | 'error' | 'info';
}

interface AppContextValue {
  user: User | null;
  accessToken: string | null;
  profile: UserProfile | null;
  stats: CreatorStats | null;
  loadingAuth: boolean;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
  openAuthModal: (initialTab?: 'login' | 'signup') => void;
  openProfilePopup: (usernameOrId: string) => void;
  notify: (title: string, subtitle?: string, tone?: ToastNotice['tone']) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [stats, setStats] = useState<CreatorStats | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authInitialTab, setAuthInitialTab] = useState<'login' | 'signup'>(
    'login'
  );
  const [profilePopupTarget, setProfilePopupTarget] = useState<string | null>(
    null
  );
  const [toasts, setToasts] = useState<ToastNotice[]>([]);

  const notify = useCallback(
    (
      title: string,
      subtitle?: string,
      tone: ToastNotice['tone'] = 'success'
    ) => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      if (tone === 'error') playErrorSound();
      else playSuccessSound();
      setToasts((prev) => [...prev.slice(-2), { id, title, subtitle, tone }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const fetchProfileWithToken = useCallback(async (token: string) => {
    try {
      const res = await fetch('/api/v1/profile', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const json = await res.json();
      if (json.status === 'success' && json.data?.profile) {
        setProfile(json.data.profile as UserProfile);
        setStats((json.data.stats as CreatorStats) || null);
      }
    } catch {
      // Non-fatal network error
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (session?.access_token) {
      setUser(session.user);
      setAccessToken(session.access_token);
      await fetchProfileWithToken(session.access_token);
    }
  }, [fetchProfileWithToken]);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    let mounted = true;

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!mounted) return;
      setUser(session?.user ?? null);
      setAccessToken(session?.access_token ?? null);
      if (session?.access_token) {
        fetchProfileWithToken(session.access_token).finally(() => {
          if (mounted) setLoadingAuth(false);
        });
      } else {
        setLoadingAuth(false);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      setUser(session?.user ?? null);
      setAccessToken(session?.access_token ?? null);
      if (session?.access_token) {
        fetchProfileWithToken(session.access_token);
      } else {
        setProfile(null);
        setStats(null);
      }
      setLoadingAuth(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [fetchProfileWithToken]);

  const signOut = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    await supabase.auth.signOut();
    setUser(null);
    setAccessToken(null);
    setProfile(null);
    setStats(null);
    notify('Signed Out', 'You are now browsing as Guest.', 'info');
  }, [notify]);

  const openAuthModal = useCallback((tab: 'login' | 'signup' = 'login') => {
    setAuthInitialTab(tab);
    setAuthModalOpen(true);
  }, []);

  const openProfilePopup = useCallback((usernameOrId: string) => {
    if (!usernameOrId) return;
    setProfilePopupTarget(usernameOrId);
  }, []);

  return (
    <AppContext.Provider
      value={{
        user,
        accessToken,
        profile,
        stats,
        loadingAuth,
        refreshProfile,
        signOut,
        openAuthModal,
        openProfilePopup,
        notify,
      }}
    >
      {children}

      {/* Global Auth Modal */}
      {authModalOpen && (
        <AuthModal
          initialTab={authInitialTab}
          onClose={() => setAuthModalOpen(false)}
          onSuccess={async () => {
            setAuthModalOpen(false);
            await refreshProfile();
            notify(
              'Account Connected!',
              'Welcome to CS Controls Browser.'
            );
          }}
        />
      )}

      {/* Global Creator Profile Popup */}
      {profilePopupTarget && (
        <CreatorProfileModal
          usernameOrId={profilePopupTarget}
          onClose={() => setProfilePopupTarget(null)}
        />
      )}

      {/* CS Controls Browser achievement toast stack */}
      {toasts.length > 0 && (
        <div className="fixed top-16 right-3 left-3 sm:left-auto sm:w-96 z-[90] flex flex-col gap-2 pointer-events-none">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`mc-animate-in pointer-events-auto p-3 rounded-xl border shadow-[0_14px_36px_rgba(0,0,0,0.55)] flex items-start gap-3 ${
                t.tone === 'error'
                  ? 'bg-[#2C1416] border-[#D94141]'
                  : t.tone === 'info'
                    ? 'bg-[#1A2433] border-[#3AB3DA]'
                    : 'bg-[#1A2918] border-[#6CC349]'
              }`}
            >
              <div
                className={`w-7 h-7 shrink-0 flex items-center justify-center font-black text-xs border-2 ${
                  t.tone === 'error'
                    ? 'bg-[#B52B2B] border-[#420E0E] text-white'
                    : t.tone === 'info'
                      ? 'bg-[#216387] border-[#0E2B3D] text-white'
                      : 'bg-[#3C8527] border-[#193810] text-white'
                }`}
              >
                {t.tone === 'error' ? '!' : '★'}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-extrabold uppercase tracking-wider text-white">
                  {t.title}
                </p>
                {t.subtitle && (
                  <p className="text-xs text-slate-300 mt-0.5 leading-snug break-words">
                    {t.subtitle}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </AppContext.Provider>
  );
}
