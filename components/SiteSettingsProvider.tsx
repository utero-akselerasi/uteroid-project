"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import {
  defaultAppearance,
  defaultSiteSettings,
  mergeSiteSettings,
  type AppearanceConfig,
  type SiteSettings,
  AVAILABLE_TYPEFACES,
} from "@/lib/siteSettings";

interface SiteSettingsContextType {
  settings: SiteSettings;
  updateLocalSettings: (newSettings: Partial<SiteSettings>) => void;
  refreshSettings: () => Promise<void>;
  loading: boolean;
}

const SiteSettingsContext = createContext<SiteSettingsContextType>({
  settings: defaultSiteSettings,
  updateLocalSettings: () => {},
  refreshSettings: async () => {},
  loading: false,
});

export function SiteSettingsProvider({
  children,
  initialSettings,
}: {
  children: React.ReactNode;
  initialSettings?: SiteSettings;
}) {
  const [settings, setSettings] = useState<SiteSettings>(initialSettings || defaultSiteSettings);
  const [loading, setLoading] = useState(false);

  const applyTypeface = (typefaceFontFamily: string) => {
    if (typeof document === "undefined") return;

    // Find if it's one of our known Google Fonts
    const match = AVAILABLE_TYPEFACES.find(
      (t) => t.fontFamily === typefaceFontFamily || t.name === typefaceFontFamily
    );

    const root = document.documentElement;
    const effectiveFamily = match ? match.fontFamily : typefaceFontFamily;

    // Load Google font stylesheet if needed
    if (match?.googleFontUrl) {
      const linkId = `google-font-${match.id}`;
      if (!document.getElementById(linkId)) {
        const link = document.createElement("link");
        link.id = linkId;
        link.rel = "stylesheet";
        link.href = match.googleFontUrl;
        document.head.appendChild(link);
      }
    }

    // Set CSS variable and data-font-override flag
    root.style.setProperty("--site-font", effectiveFamily);
    root.style.setProperty("--font-sans", effectiveFamily);
    root.style.setProperty("--font-display", effectiveFamily);
    root.setAttribute("data-font-override", "true");
  };

  const applyAppearance = (appearance?: Partial<AppearanceConfig>) => {
    if (typeof document === "undefined") return;
    const app = { ...defaultAppearance, ...(appearance || {}) };
    const root = document.documentElement;
    root.style.setProperty("--color-red", app.primaryColor);
    root.style.setProperty("--color-red-dark", app.accentColor);
    root.style.setProperty("--color-black", app.secondaryColor);
    root.style.setProperty("--color-white", app.backgroundColor);
    root.style.setProperty("--color-white-pure", app.surfaceColor);
    root.style.setProperty("--cms-text-color", app.textColor);
    root.style.setProperty("--cms-muted-text-color", app.mutedTextColor);
    root.style.setProperty("--cms-btn-bg", app.buttonBgColor);
    root.style.setProperty("--cms-btn-text", app.buttonTextColor);
    root.style.setProperty("--cms-border-color", app.borderColor);
    root.style.setProperty("--cms-base-font-size", app.baseFontSize);
    root.style.setProperty("--cms-heading-weight", app.headingWeight);
    root.style.setProperty("--cms-body-line-height", app.bodyLineHeight);
    root.style.setProperty("--cms-btn-radius", app.buttonRadius);
    root.style.setProperty("--cms-card-radius", app.cardRadius);
  };

  const refreshSettings = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/site-settings", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setSettings(data);
        if (data.typography?.typeface) {
          applyTypeface(data.typography.typeface);
        }
        applyAppearance(data.appearance);
      }
    } catch (err) {
      console.warn("[SiteSettingsProvider] Error fetching settings:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshSettings();
  }, []);

  useEffect(() => {
    if (settings.typography?.typeface) {
      applyTypeface(settings.typography.typeface);
    }
    applyAppearance(settings.appearance);
  }, [settings.typography?.typeface, settings.appearance]);

  const updateLocalSettings = (newSettings: Partial<SiteSettings>) => {
    setSettings((prev) => mergeSiteSettings(prev, newSettings));
  };

  return (
    <SiteSettingsContext.Provider
      value={{
        settings,
        updateLocalSettings,
        refreshSettings,
        loading,
      }}
    >
      {children}
    </SiteSettingsContext.Provider>
  );
}

export function useSiteSettings() {
  return useContext(SiteSettingsContext);
}
