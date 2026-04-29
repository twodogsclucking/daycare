"use client";

import { createContext, useContext, useEffect, useState, useCallback } from "react";
import Cookies from "js-cookie";
import { api } from "@/lib/api";

const TOKEN_KEY = "daycare_token";

interface User {
  id: string;
  email: string;
  role: string;
  createdAt: string;
  updatedAt: string;
}

interface AuthContextValue {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  login: (token: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(() => !!Cookies.get(TOKEN_KEY));

  const login = useCallback(async (newToken: string) => {
    Cookies.set(TOKEN_KEY, newToken, { expires: 7, sameSite: "lax" });
    setToken(newToken);
    const data = await api.get<{ user: User }>("/auth/me", newToken);
    setUser(data.user);
  }, []);

  const logout = useCallback(() => {
    Cookies.remove(TOKEN_KEY);
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    const savedToken = Cookies.get(TOKEN_KEY);
    if (!savedToken) return;
    api
      .get<{ user: User }>("/auth/me", savedToken)
      .then((data) => {
        setToken(savedToken);
        setUser(data.user);
      })
      .catch(() => Cookies.remove(TOKEN_KEY))
      .finally(() => setIsLoading(false));
  }, []);

  return (
    <AuthContext.Provider value={{ user, token, isLoading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
