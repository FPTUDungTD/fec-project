"use client";

import React, { createContext, useContext, useEffect, useSyncExternalStore } from "react";
import { vi } from "@/locales/vi";
import { en } from "@/locales/en";

export type Locale = "vi" | "en";
export type Translations = typeof vi;

interface LanguageContextType {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  toggleLocale: () => void;
  t: Translations;
}

const translationsMap: Record<Locale, Translations> = {
  vi,
  en,
};

const LOCALE_KEY = "fec_locale";
const LOCALE_EVENT = "fec-locale-change";

function subscribeLocale(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  const handler = () => callback();
  window.addEventListener("storage", handler);
  window.addEventListener(LOCALE_EVENT, handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener(LOCALE_EVENT, handler);
  };
}

function getLocaleSnapshot(): Locale {
  if (typeof window === "undefined") return "vi";
  const saved = window.localStorage.getItem(LOCALE_KEY);
  return saved === "en" ? "en" : "vi";
}

function getServerLocaleSnapshot(): Locale {
  return "vi";
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const locale = useSyncExternalStore(
    subscribeLocale,
    getLocaleSnapshot,
    getServerLocaleSnapshot
  );

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = locale;
    }
  }, [locale]);

  const setLocale = (newLocale: Locale) => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(LOCALE_KEY, newLocale);
      window.dispatchEvent(new Event(LOCALE_EVENT));
    }
  };

  const toggleLocale = () => {
    const next = locale === "vi" ? "en" : "vi";
    setLocale(next);
  };

  const t = translationsMap[locale];

  return (
    <LanguageContext.Provider value={{ locale, setLocale, toggleLocale, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextType {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error("useLanguage must be used within a LanguageProvider");
  }
  return context;
}
