import { createContext } from "react";
import type { CurrentUser } from "../types/models";

export interface AuthState {
  loading: boolean;
  setupComplete: boolean;
  authenticated: boolean;
  user: CurrentUser | null;
}

export interface AuthContextValue extends AuthState {
  refresh: () => Promise<void>;
  /** Returns the logged-in identity so callers can route by role. */
  login: (username: string, password: string) => Promise<CurrentUser | null>;
  logout: () => Promise<void>;
  setup: (username: string, password: string) => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined);
