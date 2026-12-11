"use client";

import type { AuthResponse, User } from "@repo/types";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  clearSession,
  decodeToken,
  parseStoredUser,
  readStoredUser,
  readToken,
  saveSession,
  subscribeToSession,
} from "@/lib/auth-storage";

export type AuthStatus = "loading" | "authenticated" | "unauthenticated";

interface AuthContextValue {
  /** "loading" until the stored session has been read on the client. */
  status: AuthStatus;
  token: string | null;
  user: User | null;
  isAdmin: boolean;
  signIn: (auth: AuthResponse) => void;
  signOut: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const noopSubscribe = () => () => {};

export function AuthProvider({ children }: { children: ReactNode }) {
  const storedToken = useSyncExternalStore(
    subscribeToSession,
    readToken,
    () => null,
  );
  const storedUser = useSyncExternalStore(
    subscribeToSession,
    readStoredUser,
    () => null,
  );
  // false during server render and hydration, true afterwards.
  const hydrated = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );

  const session = useMemo(() => {
    if (!storedToken) return null;
    const claims = decodeToken(storedToken);
    const user = parseStoredUser(storedUser);
    if (!claims || !user || user.id !== claims.id) return null;
    // The role always comes from the token.
    return { token: storedToken, user: { ...user, role: claims.role } };
  }, [storedToken, storedUser]);

  // Drop a stored session that is malformed or expired.
  useEffect(() => {
    if (hydrated && storedToken && !session) clearSession();
  }, [hydrated, storedToken, session]);

  const signIn = useCallback((auth: AuthResponse) => saveSession(auth), []);
  const signOut = useCallback(() => clearSession(), []);

  const value = useMemo<AuthContextValue>(
    () => ({
      status: !hydrated
        ? "loading"
        : session
          ? "authenticated"
          : "unauthenticated",
      token: session?.token ?? null,
      user: session?.user ?? null,
      isAdmin: session?.user.role === "ADMIN",
      signIn,
      signOut,
    }),
    [hydrated, session, signIn, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside <AuthProvider>");
  }
  return context;
}
