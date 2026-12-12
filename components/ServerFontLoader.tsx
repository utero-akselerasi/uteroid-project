import { getFontConfig } from "@/lib/font-loader";
import { defaultAppearance } from "@/lib/siteSettings";
import { getResolvedSiteSettings } from "@/lib/siteSettingsServer";

/**
 * Server-side font & appearance token loader that reads the authoritative
 * resolved SiteSettings (Go backend + local fallback) and injects CSS
 * variables on :root to prevent FOUT and color flashes.
 */
export default async function ServerFontLoader() {
  const settings = await getResolvedSiteSettings();
  const typeface = settings.typography?.typeface;
  const config = getFontConfig(typeface);
  const app = { ...defaultAppearance, ...(settings.appearance || {}) };

  return (
    <>
      {config.googleFontUrl && (
        <link
          rel="stylesheet"
          href={config.googleFontUrl}
          precedence="high"
        />
      )}
      <style
        dangerouslySetInnerHTML={{
          __html: `
            :root {
              --site-font: ${config.fontFamily};
              --font-sans: ${config.fontFamily};
              --font-display: ${config.fontFamily};
              --color-red: ${app.primaryColor};
              --color-red-dark: ${app.accentColor};
              --color-black: ${app.secondaryColor};
              --color-white: ${app.backgroundColor};
              --color-white-pure: ${app.surfaceColor};
              --cms-text-color: ${app.textColor};
              --cms-muted-text-color: ${app.mutedTextColor};
              --cms-btn-bg: ${app.buttonBgColor};
              --cms-btn-text: ${app.buttonTextColor};
              --cms-border-color: ${app.borderColor};
              --cms-base-font-size: ${app.baseFontSize};
              --cms-heading-weight: ${app.headingWeight};
              --cms-body-line-height: ${app.bodyLineHeight};
              --cms-btn-radius: ${app.buttonRadius};
              --cms-card-radius: ${app.cardRadius};
            }
          `,
        }}
      />
    </>
  );
}
