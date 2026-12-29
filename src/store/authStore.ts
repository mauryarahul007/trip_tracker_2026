import { create } from 'zustand';
import type { Session } from '@supabase/supabase-js';
import { Capacitor } from '@capacitor/core';
import { Browser } from '@capacitor/browser';
import { App as CapacitorApp } from '@capacitor/app';
import { supabase, isMissingSupabaseEnv } from '../services/supabaseClient';
import { buildOAuthRedirectUrl, parseNativeAuthCallback } from '../utils/nativeAuth';
import { parseJoinDeepLink, emitJoinDeepLink } from '../utils/joinDeepLink';
import { lockSession } from '../utils/webAuthn';
import { registerForPushNotifications, unregisterPushNotifications } from '../services/pushRegistration';
import { useTripStore } from './tripStore';
import { useNotificationsStore } from './notificationsStore';
import { clearSignupAttribution, loadSignupAttribution } from '../utils/signupAttribution';
import { persistSignupSource, logSuperadminAction } from '../services/tripApi';

async function flushSignupAttribution(userId: string) {
  const attr = loadSignupAttribution();
  if (!attr) return;
  try {
    await persistSignupSource(userId, attr);
  } catch {
    /* signup_source column may not exist until migration 0107 */
  }
  try {
    await logSuperadminAction(null, 'signup_attribution', { ...attr });
    clearSignupAttribution();
  } catch {
    /* keep sessionStorage for a retry on next load */
  }
}

/** Elevate to Ops Deck when the live session passes is_superadmin(); never trust email alone. */
async function runSuperadminCheck(session: Session | null | undefined): Promise<void> {
  const trip = useTripStore.getState();
  // Offline / unconfigured env: leave whatever signInSuperadmin mock set alone.
  if (isMissingSupabaseEnv) return;
  if (!session?.user) {
    if (trip.isSuperadmin) trip.setIsSuperadmin(false);
    return;
  }

  const provider = session.user.app_metadata?.provider;
  const isMock =
    session.user.id === 'demo-user-superadmin' ||
    session.user.id === 'guest-traveler-user-id' ||
    session.access_token === 'demo-access-token' ||
    session.access_token === 'guest-local-token' ||
    provider === 'demo' ||
    provider === 'guest';
  if (isMock) {
    if (trip.isSuperadmin) trip.setIsSuperadmin(false);
    return;
  }

  try {
    const { data: verified, error } = await supabase.rpc('is_superadmin');
    if (error || !verified) {
      trip.setIsSuperadmin(false);
      return;
    }
    trip.setIsSuperadmin(true);
    trip.setIsTravelerPreview(false);
  } catch {
    trip.setIsSuperadmin(false);
  }
}

// getSession() and the auth listener's first event both ask at startup, for
// the same session. Checks that overlap share one; a later one asks anew.
let superadminCheck: { token: string | undefined; result: Promise<void> } | null = null;

function elevateIfSuperadmin(session: Session | null | undefined): Promise<void> {
  const token = session?.access_token;
  if (superadminCheck && superadminCheck.token === token) return superadminCheck.result;
  const check = { token, result: runSuperadminCheck(session) };
  superadminCheck = check;
  void check.result.finally(() => { if (superadminCheck === check) superadminCheck = null; });
  return check.result;
}

interface AuthStore {
  session: Session | null;
  initialized: boolean;
  authError: string | null;
  /** Full-screen pulse label during login / logout transitions. */
  authBusyLabel: string | null;

  initialize: () => void;
  signInWithGoogle: (redirectPath?: string) => Promise<void>;
  signInAsDemoUser: () => void;
  signInAsGuest: (displayName?: string) => void;
  signInSuperadmin: (email: string, password: string, captchaToken?: string) => Promise<boolean>;
  requestSuperadminPasswordReset: (email: string) => Promise<{ success: boolean; message: string }>;
  updateOwnPassword: (newPassword: string) => Promise<{ success: boolean; message: string }>;
  signOut: () => Promise<void>;
  deleteOwnAccount: () => Promise<{ success: boolean; message: string }>;
  clearAuthError: () => void;
  setAuthBusyLabel: (label: string | null) => void;
}

export const useAuthStore = create<AuthStore>((set, get) => ({
  session: null,
  initialized: false,
  authError: null,
  authBusyLabel: null,

  initialize: () => {
    if (get().initialized) return;

    // Hold `initialized` until getSession + is_superadmin() settle so a
    // verified Superadmin Google session lands on Ops Deck (not trips home)
    // and a forged persisted isSuperadmin flag cannot pass RequireAuth early.
    const needsSessionGate = !isMissingSupabaseEnv;
    if (!needsSessionGate) set({ initialized: true });

    const storedDemo = typeof localStorage !== 'undefined' ? localStorage.getItem('trip_tracker_demo_session') : null;
    if (storedDemo) {
      try {
        const parsed = JSON.parse(storedDemo);
        if (parsed?.user) {
          set({ session: parsed });
          const displayName =
            (parsed.user.user_metadata?.full_name as string | undefined) ||
            (parsed.user.user_metadata?.name as string | undefined) ||
            'Rahul (Demo Traveler)';
          useTripStore.getState().setUserIdentity(parsed.user.id, displayName);
          // A demo session is never a real Supabase Auth session -- it
          // can't back is_superadmin()-gated calls (updateUser, RLS
          // writes). Any persisted isSuperadmin from a previous real
          // login doesn't apply here, or the admin UI renders over a
          // session with nothing real behind it.
          if (useTripStore.getState().isSuperadmin) {
            useTripStore.getState().setIsSuperadmin(false);
          }
          if (needsSessionGate) set({ initialized: true });
          return;
        }
      } catch {
        // ignore invalid JSON
      }
    }

    supabase.auth.getSession().then(async ({ data }) => {
      if (data?.session) {
        set({ session: data.session });
        const user = data.session.user;
        const displayName =
          (user.user_metadata?.full_name as string | undefined) ||
          (user.user_metadata?.name as string | undefined) ||
          user.email?.split('@')[0] ||
          null;
        useTripStore.getState().setUserIdentity(user.id, displayName);
        useNotificationsStore.getState().initialize(data.session.user.id);
        void flushSignupAttribution(user.id);
      }

      await elevateIfSuperadmin(data?.session ?? null);
      if (needsSessionGate) set({ initialized: true });
    }).catch(() => {
      // ignore network errors for offline/dummy supabase
      if (needsSessionGate) set({ initialized: true });
    });

    supabase.auth.onAuthStateChange((event, session) => {
      if (session === null && event !== 'SIGNED_OUT') return;
      set({ session });
      if (session?.user) {
        const user = session.user;
        const displayName =
          (user.user_metadata?.full_name as string | undefined) ||
          (user.user_metadata?.name as string | undefined) ||
          user.email?.split('@')[0] ||
          null;
        useTripStore.getState().setUserIdentity(user.id, displayName);
        registerForPushNotifications(session.user.id);
        useNotificationsStore.getState().initialize(session.user.id);
        void flushSignupAttribution(user.id);
        void elevateIfSuperadmin(session);
      } else if (event === 'SIGNED_OUT') {
        useTripStore.getState().setIsSuperadmin(false);
      }
    });

    if (Capacitor.isNativePlatform()) {
      const handleIncomingUrl = async (url: string) => {
        const joinCode = parseJoinDeepLink(url);
        if (joinCode) {
          emitJoinDeepLink(joinCode);
          return;
        }

        const res = parseNativeAuthCallback(url);
        if (!res) return;
        try {
          await Browser.close();
        } catch {
          // In-app browser may already be closed
        }
        if (res.type === 'code') {
          const { data, error } = await supabase.auth.exchangeCodeForSession(res.code);
          if (error) {
            set({ authError: error.message });
          } else if (data?.session) {
            set({ session: data.session, authError: null });
            void elevateIfSuperadmin(data.session);
          }
        } else if (res.type === 'token') {
          const { data, error } = await supabase.auth.setSession({
            access_token: res.accessToken,
            refresh_token: res.refreshToken,
          });
          if (error) {
            set({ authError: error.message });
          } else if (data?.session) {
            set({ session: data.session, authError: null });
            void elevateIfSuperadmin(data.session);
          }
        }
      };

      CapacitorApp.addListener('appUrlOpen', async ({ url }) => {
        await handleIncomingUrl(url);
      });

      // Cold start: OS may open the app with a join URL before listeners attach.
      CapacitorApp.getLaunchUrl()
        .then((result) => {
          if (result?.url) void handleIncomingUrl(result.url);
        })
        .catch(() => {});
    }
  },

  signInAsDemoUser: () => {
    const demoSession: Session = {
      access_token: 'demo-access-token',
      token_type: 'bearer',
      expires_in: 86400,
      refresh_token: 'demo-refresh-token',
      user: {
        id: 'demo-user-superadmin',
        app_metadata: { provider: 'demo' },
        user_metadata: { full_name: 'Rahul (Demo Traveler)', name: 'Rahul (Demo Traveler)' },
        aud: 'authenticated',
        created_at: new Date().toISOString(),
        email: 'traveler@triptracker.local',
      },
    };
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('trip_tracker_demo_session', JSON.stringify(demoSession));
    }
    useTripStore.getState().setUserIdentity(demoSession.user.id, 'Rahul (Demo Traveler)');
    useTripStore.getState().setIsSuperadmin(false);
    set({ session: demoSession, authError: null });
  },

  signInWithGoogle: async (redirectPath = '/') => {
    set({ authError: null, authBusyLabel: 'Signing in…' });
    try {
      const isNative = Capacitor.isNativePlatform();
      const redirectTo = buildOAuthRedirectUrl(isNative, window.location.origin, redirectPath);

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo,
          queryParams: {
            prompt: 'select_account',
            access_type: 'offline',
          },
          ...(isNative ? { skipBrowserRedirect: true } : {}),
        },
      });

      if (error) {
        set({
          authBusyLabel: null,
          authError: `${error.message}. (Tip: If Google OAuth keys are not configured in your Supabase project, you can use "Continue as Guest" or "⚡ Super User Login" to test locally.)`,
        });
        return;
      }

      if (isNative && data?.url) {
        await Browser.open({ url: data.url });
        set({ authBusyLabel: null });
      }
      // Web: browser navigates away to Google; leave busy until unload.
    } catch (e: any) {
      set({
        authBusyLabel: null,
        authError: e?.message || 'Failed to connect to Google authentication provider.',
      });
    }
  },

  signInAsGuest: (displayName = 'Rahul (Traveler)') => {
    const mockSession = {
      access_token: 'guest-local-token',
      token_type: 'bearer',
      expires_in: 86400,
      refresh_token: 'guest-refresh-token',
      user: {
        id: 'guest-traveler-user-id',
        app_metadata: { provider: 'guest' },
        user_metadata: { full_name: displayName, name: displayName },
        aud: 'authenticated',
        email: 'rahul@traveler.local',
        created_at: new Date().toISOString(),
      },
    } as unknown as Session;
    useTripStore.getState().setUserIdentity(mockSession.user.id, displayName);
    useTripStore.getState().setIsSuperadmin(false);
    set({ session: mockSession, authError: null });
  },

  signInSuperadmin: async (email: string, password: string, captchaToken?: string) => {
    set({ authBusyLabel: 'Signing in…', authError: null });
    // Without a real Supabase project there's nothing to authenticate
    // against — accept any credentials for the local-only mock session so
    // the portal stays demoable offline (same trust level as Guest/Demo).
    if (isMissingSupabaseEnv) {
      const mockSession = {
        access_token: 'superadmin-local-token',
        token_type: 'bearer',
        expires_in: 86400,
        refresh_token: 'superadmin-refresh-token',
        user: {
          id: 'superadmin-root-user-id',
          app_metadata: { provider: 'superadmin' },
          user_metadata: { full_name: 'Super Admin', name: 'Super Admin' },
          aud: 'authenticated',
          email,
          created_at: new Date().toISOString(),
        },
      } as unknown as Session;
      set({ session: mockSession, authError: null, authBusyLabel: null });
      useTripStore.getState().setIsSuperadmin(true);
      return true;
    }

    // Real superadmin identity (see supabase/migrations/0057_superadmin_identity_and_rls.sql):
    // sign in with whatever the caller typed -- no shared/hardcoded account
    // -- then require the RLS-side is_superadmin() check to pass before
    // granting the admin UI. A successful password sign-in alone is not
    // enough: any registered user could type their own real credentials.
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
      options: captchaToken ? { captchaToken } : undefined,
    });
    if (error || !data.session) {
      set({ authBusyLabel: null, authError: error?.message || 'Invalid email or password.' });
      return false;
    }

    const { data: verified, error: rpcError } = await supabase.rpc('is_superadmin');
    if (rpcError || !verified) {
      await supabase.auth.signOut();
      set({ session: null, authBusyLabel: null, authError: 'This account is not authorized as a superadmin.' });
      return false;
    }

    set({ session: data.session, authError: null, authBusyLabel: null });
    useTripStore.getState().setIsSuperadmin(true);
    useTripStore.getState().setIsTravelerPreview(false);
    return true;
  },

  requestSuperadminPasswordReset: async (email: string) => {
    if (isMissingSupabaseEnv) {
      return { success: false, message: 'Password reset needs a real Supabase project configured.' };
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) {
      return { success: false, message: error.message };
    }
    return { success: true, message: `If ${email} is registered, a reset link has been sent.` };
  },

  // Used from inside the Admin Portal (already authenticated) so an admin
  // can rotate their own password without leaving the session -- separate
  // from requestSuperadminPasswordReset, which is the logged-out flow.
  updateOwnPassword: async (newPassword: string) => {
    if (isMissingSupabaseEnv) {
      return { success: false, message: 'Password change needs a real Supabase project configured.' };
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      return { success: false, message: error.message };
    }
    return { success: true, message: 'Password updated.' };
  },

  // Self-service deletion (Apple Guideline 5.1.1 / Google Play policy / GDPR Art. 17) --
  // distinct from the superadmin-only delete_user RPC (0068, 0072), which
  // explicitly blocks self-delete. See 0075_delete_own_account.sql: this
  // cascades to delete every trip the caller owns, including ones shared
  // with other members -- the confirmation UI is responsible for warning
  // about that before this is ever called.
  deleteOwnAccount: async () => {
    if (isMissingSupabaseEnv) {
      return { success: false, message: 'Account deletion needs a real Supabase project configured.' };
    }
    const { error } = await supabase.rpc('delete_own_account');
    if (error) {
      return { success: false, message: error.message };
    }

    const userId = get().session?.user.id;
    if (userId) {
      await unregisterPushNotifications(userId);
    }
    useNotificationsStore.getState().teardown();
    await useTripStore.getState().clearDatabase();

    // Comprehensive client-side data erasure (GDPR Right to Erasure / DPDP Act)
    if (typeof indexedDB !== 'undefined' && typeof indexedDB.deleteDatabase === 'function') {
      const databasesToPurge = [
        'trip-tracker-document-vault',
        'trip-tracker-offline-receipts',
        'trip-tracker-pass-attachments',
        'trip-tracker-offline-chats',
      ];
      for (const dbName of databasesToPurge) {
        try {
          indexedDB.deleteDatabase(dbName);
        } catch {
          // Best-effort local cleanup
        }
      }
    }

    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.removeItem('trip_tracker_demo_session');
        localStorage.removeItem('trip_tracker_active_trip');
        localStorage.removeItem('tt_dismiss_alerts_banner');
      } catch {
        // Best-effort local cleanup
      }
    }
    if (typeof sessionStorage !== 'undefined') {
      try {
        sessionStorage.clear();
      } catch {
        // Best-effort local cleanup
      }
    }

    try {
      await supabase.auth.signOut();
    } catch {
      // Account row is already gone server-side; a signout network error
      // here doesn't change that.
    }
    useTripStore.getState().setIsSuperadmin(false);
    set({ session: null });
    return { success: true, message: 'Your account and owned trips have been deleted.' };
  },

  signOut: async () => {
    set({ authBusyLabel: 'Signing out…' });
    lockSession();
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem('trip_tracker_demo_session');
    }
    const userId = get().session?.user.id;
    if (userId) {
      await unregisterPushNotifications(userId);
    }
    useNotificationsStore.getState().teardown();
    try {
      await supabase.auth.signOut();
    } catch {
      // Ignore network errors on signout
    }
    useTripStore.getState().setIsSuperadmin(false);
    set({ session: null, authBusyLabel: null });
  },

  clearAuthError: () => set({ authError: null }),
  setAuthBusyLabel: (label) => set({ authBusyLabel: label }),
}));
