import { create } from "zustand";
import api from "@/lib/api";

interface User {
  id: string;
  email: string;
  name: string;
  avatar: string;
}

interface AuthStore {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (token: string, refreshToken: string) => Promise<void>;
  logout: () => void;
  checkAuth: () => Promise<void>;
}

// ─── Token storage (persisted to localStorage) ─────────────────────────
let _accessToken: string | null = null;

const ACCESS_KEY = "wf_access";
const REFRESH_KEY = "wf_refresh";

export function getAccessToken(): string | null {
  if (_accessToken) return _accessToken;
  try {
    const stored = localStorage.getItem(ACCESS_KEY);
    if (stored) { _accessToken = stored; return stored; }
  } catch {}
  return null;
}

export function getRefreshToken(): string | null {
  try { return localStorage.getItem(REFRESH_KEY); } catch {}
  return null;
}

export function setTokens(access: string, refresh: string): void {
  _accessToken = access;
  try {
    localStorage.setItem(ACCESS_KEY, access);
    localStorage.setItem(REFRESH_KEY, refresh);
  } catch {}
}

export function clearTokens(): void {
  _accessToken = null;
  try {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
  } catch {}
}

// ─── Silent refresh ───────────────────────────────────────────────────
let _refreshPromise: Promise<string | null> | null = null;

async function trySilentRefresh(refreshOnly?: string): Promise<string | null> {
  const refresh = refreshOnly || getRefreshToken();
  if (!refresh) return null;
  if (!refreshOnly && _refreshPromise) return _refreshPromise;

  const run = async (): Promise<string | null> => {
    try {
      const { data } = await api.post("/auth/refresh", { refresh_token: refresh });
      if (data.access_token && data.refresh_token) {
        setTokens(data.access_token, data.refresh_token);
        return data.access_token;
      }
    } catch { clearTokens(); }
    return null;
  };

  if (refreshOnly) return run();
  _refreshPromise = run();
  const result = await _refreshPromise;
  _refreshPromise = null;
  return result;
}

// ─── Auth Store ──────────────────────────────────────────────────────
export const useAuthStore = create<AuthStore>((set) => ({
  user: null,
  isAuthenticated: false,
  isLoading: true,

  login: async (token: string, refreshToken: string) => {
    setTokens(token, refreshToken);
    await useAuthStore.getState().checkAuth();
  },

  logout: () => {
    try { api.post("/auth/logout").catch(() => {}); } catch {}
    clearTokens();
    set({ user: null, isAuthenticated: false });
  },

  checkAuth: async () => {
    // Try access token from memory/localStorage first
    let token = getAccessToken();
    if (token) {
      try {
        const { data } = await api.get("/auth/me");
        set({ user: data, isAuthenticated: true, isLoading: false });
        return;
      } catch { _accessToken = null; } // stale — clear, fall through to refresh
    }

    // Try silent refresh
    token = await trySilentRefresh();
    if (token) {
      try {
        const { data } = await api.get("/auth/me");
        set({ user: data, isAuthenticated: true, isLoading: false });
        return;
      } catch { clearTokens(); }
    }

    set({ user: null, isAuthenticated: false, isLoading: false });
  },
}));
