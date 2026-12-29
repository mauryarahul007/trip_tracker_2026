import { describe, it, expect, vi, beforeEach } from 'vitest';

const { rpcMock, onAuthStateChangeMock, getSessionMock, setIsSuperadminMock, setIsTravelerPreviewMock } =
  vi.hoisted(() => ({
    rpcMock: vi.fn(),
    onAuthStateChangeMock: vi.fn(),
    getSessionMock: vi.fn().mockResolvedValue({ data: { session: null } }),
    setIsSuperadminMock: vi.fn(),
    setIsTravelerPreviewMock: vi.fn(),
  }));

const envRef = vi.hoisted(() => ({ missing: false }));

vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => false },
}));

vi.mock('../services/supabaseClient', () => ({
  get isMissingSupabaseEnv() {
    return envRef.missing;
  },
  supabase: {
    auth: {
      getSession: (...args: unknown[]) => getSessionMock(...args),
      onAuthStateChange: onAuthStateChangeMock,
      signInWithOAuth: vi.fn(),
    },
    rpc: (...args: unknown[]) => rpcMock(...args),
  },
}));

vi.mock('./tripStore', () => ({
  useTripStore: {
    getState: () => ({
      isSuperadmin: false,
      setIsSuperadmin: setIsSuperadminMock,
      setIsTravelerPreview: setIsTravelerPreviewMock,
      setUserIdentity: vi.fn(),
    }),
  },
}));

vi.mock('./notificationsStore', () => ({
  useNotificationsStore: {
    getState: () => ({ initialize: vi.fn() }),
  },
}));

vi.mock('../services/pushRegistration', () => ({
  registerForPushNotifications: vi.fn(),
  unregisterPushNotifications: vi.fn(),
}));

vi.mock('../utils/signupAttribution', () => ({
  clearSignupAttribution: vi.fn(),
  loadSignupAttribution: vi.fn(() => null),
}));

vi.mock('../services/tripApi', () => ({
  persistSignupSource: vi.fn(),
  logSuperadminAction: vi.fn(),
}));

import { useAuthStore } from './authStore';

beforeEach(() => {
  envRef.missing = false;
  rpcMock.mockReset();
  setIsSuperadminMock.mockReset();
  setIsTravelerPreviewMock.mockReset();
  onAuthStateChangeMock.mockReset();
  getSessionMock.mockReset();
  getSessionMock.mockResolvedValue({ data: { session: null } });
  useAuthStore.setState({ session: null, initialized: false, authError: null });
});

function realSession(overrides: Record<string, unknown> = {}) {
  return {
    access_token: 'real-jwt',
    user: {
      id: 'sa-user-1',
      email: 'someone@example.com',
      app_metadata: { provider: 'google' },
      user_metadata: { full_name: 'Someone' },
      ...overrides,
    },
  };
}

describe('elevateIfSuperadmin via auth lifecycle', () => {
  it('elevates and clears traveler preview when is_superadmin() returns true on getSession', async () => {
    rpcMock.mockResolvedValue({ data: true, error: null });
    getSessionMock.mockResolvedValue({ data: { session: realSession() } });

    useAuthStore.getState().initialize();
    await vi.waitFor(() => {
      expect(rpcMock).toHaveBeenCalledWith('is_superadmin');
    });

    expect(setIsSuperadminMock).toHaveBeenCalledWith(true);
    expect(setIsTravelerPreviewMock).toHaveBeenCalledWith(false);
    expect(useAuthStore.getState().initialized).toBe(true);
  });

  it('clears superadmin when is_superadmin() returns false', async () => {
    rpcMock.mockResolvedValue({ data: false, error: null });
    getSessionMock.mockResolvedValue({ data: { session: realSession() } });

    useAuthStore.getState().initialize();
    await vi.waitFor(() => {
      expect(rpcMock).toHaveBeenCalledWith('is_superadmin');
    });

    expect(setIsSuperadminMock).toHaveBeenCalledWith(false);
    expect(setIsTravelerPreviewMock).not.toHaveBeenCalled();
  });

  it('elevates on onAuthStateChange when a Google session arrives', async () => {
    rpcMock.mockResolvedValue({ data: true, error: null });
    useAuthStore.getState().initialize();
    const handler = onAuthStateChangeMock.mock.calls[0]?.[0];
    expect(handler).toBeDefined();

    handler('SIGNED_IN', realSession());
    await vi.waitFor(() => {
      expect(rpcMock).toHaveBeenCalledWith('is_superadmin');
    });

    expect(setIsSuperadminMock).toHaveBeenCalledWith(true);
    expect(setIsTravelerPreviewMock).toHaveBeenCalledWith(false);
  });

  it('asks once when startup and the auth listener overlap, and again later', async () => {
    let answer!: (r: unknown) => void;
    rpcMock.mockReturnValueOnce(new Promise((r) => { answer = r; }));
    getSessionMock.mockResolvedValue({ data: { session: realSession() } });
    useAuthStore.getState().initialize();
    const handler = onAuthStateChangeMock.mock.calls[0]?.[0];
    handler('INITIAL_SESSION', realSession());
    await vi.waitFor(() => expect(rpcMock).toHaveBeenCalledTimes(1));
    answer({ data: false, error: null });
    await vi.waitFor(() => expect(useAuthStore.getState().initialized).toBe(true));
    expect(setIsSuperadminMock).toHaveBeenLastCalledWith(false);
    expect(rpcMock).toHaveBeenCalledTimes(1);

    rpcMock.mockResolvedValue({ data: true, error: null });
    handler('TOKEN_REFRESHED', realSession());
    await vi.waitFor(() => expect(setIsSuperadminMock).toHaveBeenLastCalledWith(true));
  });

  it('does not call RPC for demo/guest sessions', async () => {
    getSessionMock.mockResolvedValue({
      data: {
        session: {
          access_token: 'demo-access-token',
          user: {
            id: 'demo-user-superadmin',
            app_metadata: { provider: 'demo' },
            user_metadata: {},
          },
        },
      },
    });

    useAuthStore.getState().initialize();
    await vi.waitFor(() => {
      expect(useAuthStore.getState().initialized).toBe(true);
    });

    expect(rpcMock).not.toHaveBeenCalled();
  });

  it('skips elevation when Supabase env is missing', async () => {
    envRef.missing = true;
    getSessionMock.mockResolvedValue({ data: { session: realSession() } });

    useAuthStore.getState().initialize();
    // initialize marks initialized immediately when env missing and returns early on demo parse miss
    expect(useAuthStore.getState().initialized).toBe(true);
    expect(rpcMock).not.toHaveBeenCalled();
  });
});
