import "server-only";
import fs from "fs";
import path from "path";
import { defaultSiteSettings, mergeSiteSettings, type SiteSettings } from "./siteSettings";
import { getPublicSettingsMap } from "./portfolioApi";

const SETTINGS_FILE = path.join(process.cwd(), "data", "site-settings.json");

export function readLocalSiteSettings(): SiteSettings {
  try {
    if (fs.existsSync(SETTINGS_FILE)) {
      const raw = fs.readFileSync(SETTINGS_FILE, "utf-8");
      const parsed = JSON.parse(raw);
      return mergeSiteSettings(defaultSiteSettings, parsed);
    }
  } catch (err) {
    console.error("[siteSettingsServer] Failed to read local site-settings.json:", err);
  }
  return defaultSiteSettings;
}

export function writeLocalSiteSettings(settings: SiteSettings): void {
  try {
    const dir = path.dirname(SETTINGS_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(SETTINGS_FILE, JSON.stringify(settings, null, 2), "utf-8");
  } catch (err) {
    console.error("[siteSettingsServer] Failed to write local site-settings.json:", err);
  }
}

/**
 * Resolves the authoritative SiteSettings by merging:
 *   defaultSiteSettings <- data/site-settings.json <- Go backend /settings
 */
export async function getResolvedSiteSettings(): Promise<SiteSettings> {
  const local = readLocalSiteSettings();
  try {
    const data = await getPublicSettingsMap();
    if (!data || typeof data !== "object" || Object.keys(data).length === 0) {
      return local;
    }
    const unwrapped =
      data?.site_settings && typeof data.site_settings === "object"
        ? { ...data.site_settings, ...data }
        : { ...data };
    delete (unwrapped as Record<string, unknown>).site_settings;
    return mergeSiteSettings(local, unwrapped);
  } catch {
    return local;
  }
}
