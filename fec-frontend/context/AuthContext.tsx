"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import {
  ApiError,
  apiFetch,
  AuthResponse,
  AuthUser,
  clearAuth,
  getAccessToken,
  getStoredUser,
  persistAuth,
  warmUpBackend,
} from "@/lib/api";

interface RecruitmentInfo {
  recruitmentOpen: boolean;
  recruitmentTitle: string;
  recruitmentDeadline: string;
}

interface AuthContextType {
  user: AuthUser | null;
  isClubMember: boolean;
  isStaff: boolean;
  isLoading: boolean;
  recruitment: RecruitmentInfo;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (payload: {
    fullName: string;
    username: string;
    email: string;
    password: string;
  }) => Promise<AuthUser>;
  logout: () => Promise<void>;
  updateUser: (updated: AuthUser) => void;
  refreshUser: () => Promise<void>;
  refreshRecruitment: () => Promise<void>;
}

const defaultRecruitment: RecruitmentInfo = {
  recruitmentOpen: true,
  recruitmentTitle: "Mùa Tuyển Quân FEC Gen 2026",
  recruitmentDeadline: "31/12/2026",
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [recruitment, setRecruitment] = useState<RecruitmentInfo>(defaultRecruitment);

  const refreshRecruitment = useCallback(async () => {
    try {
      const data = await apiFetch<RecruitmentInfo>("/settings/public", { auth: false });
      setRecruitment(data);
    } catch {
      // Keep default fallback if backend offline
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const token = getAccessToken();
    if (!token) {
      setUser(null);
      setIsLoading(false);
      return;
    }
    try {
      const me = await apiFetch<AuthUser>("/auth/me");
      setUser(me);
      if (typeof window !== "undefined") {
        localStorage.setItem("fec_user", JSON.stringify(me));
      }
    } catch (err) {
      // Only clear stored session on real authentication failures, not cold-start timeouts/network hiccups
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        clearAuth();
        setUser(null);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const cached = getStoredUser();
    if (cached) setUser(cached);
    warmUpBackend();
    refreshUser();
    refreshRecruitment();

    // Keep Render free-tier warm while user actively keeps the app open
    const keepAliveId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        warmUpBackend(true);
      }
    }, 10 * 60 * 1000);

    return () => window.clearInterval(keepAliveId);
  }, [refreshUser, refreshRecruitment]);

  const login = async (email: string, password: string): Promise<AuthUser> => {
    const data = await apiFetch<AuthResponse>("/auth/login", {
      method: "POST",
      auth: false,
      body: JSON.stringify({ email, password }),
    });
    persistAuth(data);
    setUser(data.user);
    return data.user;
  };

  const register = async (payload: {
    fullName: string;
    username: string;
    email: string;
    password: string;
  }): Promise<AuthUser> => {
    const data = await apiFetch<AuthResponse>("/auth/register", {
      method: "POST",
      auth: false,
      body: JSON.stringify(payload),
    });
    persistAuth(data);
    setUser(data.user);
    return data.user;
  };

  const logout = async () => {
    try {
      if (getAccessToken()) {
        await apiFetch("/auth/logout", { method: "POST" });
      }
    } catch {
      // ignore logout error
    } finally {
      clearAuth();
      setUser(null);
    }
  };

  const updateUser = useCallback((updated: AuthUser) => {
    setUser(updated);
    if (typeof window !== "undefined") {
      localStorage.setItem("fec_user", JSON.stringify(updated));
    }
  }, []);

  const normalizedRole = user?.role?.toUpperCase() || "";
  const isStaff = normalizedRole === "ADMIN" || normalizedRole === "ORGANIZER";
  const isClubMember = isStaff || normalizedRole === "MEMBER";

  return (
    <AuthContext.Provider
      value={{
        user,
        isClubMember,
        isStaff,
        isLoading,
        recruitment,
        login,
        register,
        logout,
        updateUser,
        refreshUser,
        refreshRecruitment,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
