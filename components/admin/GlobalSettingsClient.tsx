"use client";

import React, { useEffect, useState } from "react";
import AdminShell from "./AdminShell";
import { useAdmin } from "./AdminContext";
import MediaField from "./MediaField";
import {
  AVAILABLE_TYPEFACES,
  defaultAppearance,
  defaultGeneralInfo,
  defaultSocialLinks,
  type AppearanceConfig,
  type ExternalLinkItem,
  type GeneralInfoConfig,
  type LinkLocation,
  type SocialLinkItem,
} from "@/lib/siteSettings";
import styles from "./AdminCms.module.css";

const SOCIAL_ICONS = [
  "instagram",
  "facebook",
  "youtube",
  "linkedin",
  "behance",
  "tiktok",
  "x",
  "threads",
  "dribbble",
  "globe",
];

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
}) {
  return (
    <div className={styles.field}>
      <label className={styles.fieldLabel}>{label}</label>
      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <input
          type="color"
          value={/^#[0-9a-fA-F]{6}$/.test(value) ? value : "#e31e24"}
          onChange={(e) => onChange(e.target.value)}
          style={{ width: 38, height: 36, padding: 2, border: "1px solid #d4d4d8", borderRadius: 6, background: "#fff", cursor: "pointer" }}
        />
        <input
          className={styles.input}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="#e31e24"
        />
      </div>
    </div>
  );
}

export default function GlobalSettingsClient() {
  const { settings, settingsLoading, savingSettings, saveSettings, setIsDirty } = useAdmin();
  const [activeTab, setActiveTab] = useState<"appearance" | "social" | "general">("appearance");

  const [typeface, setTypeface] = useState(settings.typography?.typeface || AVAILABLE_TYPEFACES[0].fontFamily);
  const [appearance, setAppearance] = useState<AppearanceConfig>({
    ...defaultAppearance,
    ...(settings.appearance || {}),
  });
  const [general, setGeneral] = useState<GeneralInfoConfig>({
    ...defaultGeneralInfo,
    ...(settings.general || {}),
  });
  const [socialLinks, setSocialLinks] = useState<SocialLinkItem[]>(
    settings.socialLinks?.length ? settings.socialLinks : defaultSocialLinks,
  );
  const [externalLinks, setExternalLinks] = useState<ExternalLinkItem[]>(settings.externalLinks || []);

  useEffect(() => {
    if (settingsLoading) return;
    setTypeface(settings.typography?.typeface || AVAILABLE_TYPEFACES[0].fontFamily);
    setAppearance({ ...defaultAppearance, ...(settings.appearance || {}) });
    setGeneral({ ...defaultGeneralInfo, ...(settings.general || {}) });
    setSocialLinks(settings.socialLinks?.length ? settings.socialLinks : defaultSocialLinks);
    setExternalLinks(settings.externalLinks || []);
    setIsDirty(false);
  }, [settings, settingsLoading, setIsDirty]);

  const markDirty = () => setIsDirty(true);

  const updateAppearance = <K extends keyof AppearanceConfig>(key: K, val: AppearanceConfig[K]) => {
    setAppearance((prev) => ({ ...prev, [key]: val }));
    markDirty();
  };

  const updateGeneral = <K extends keyof GeneralInfoConfig>(key: K, val: GeneralInfoConfig[K]) => {
    setGeneral((prev) => ({ ...prev, [key]: val }));
    markDirty();
  };

  const toggleLocation = (locations: LinkLocation[], loc: LinkLocation): LinkLocation[] =>
    locations.includes(loc) ? locations.filter((l) => l !== loc) : [...locations, loc];

  const handleSaveAll = async () => {
    await saveSettings(
      {
        typography: { ...settings.typography, typeface },
        appearance,
        general,
        socialLinks: socialLinks.map((s, idx) => ({ ...s, order: idx + 1 })),
        externalLinks: externalLinks.map((l, idx) => ({ ...l, order: idx + 1 })),
      },
      "Global settings saved & published.",
    );
  };

  return (
    <AdminShell
      title="Global Website Settings"
      subtitle="Atur warna brand, tipografi, gaya tombol, media sosial, tautan eksternal, dan informasi perusahaan."
      breadcrumbs={[{ label: "Global Settings" }]}
      actions={
        <button type="button" className={styles.btnPrimary} onClick={handleSaveAll} disabled={savingSettings}>
          {savingSettings ? "Menyimpan…" : "Simpan Semua Pengaturan"}
        </button>
      }
    >
      <div className={styles.subTabs}>
        <button
          type="button"
          className={`${styles.subTab} ${activeTab === "appearance" ? styles.subTabActive : ""}`}
          onClick={() => setActiveTab("appearance")}
        >
          Branding &amp; Appearance
        </button>
        <button
          type="button"
          className={`${styles.subTab} ${activeTab === "social" ? styles.subTabActive : ""}`}
          onClick={() => setActiveTab("social")}
        >
          Social Media &amp; External Links
        </button>
        <button
          type="button"
          className={`${styles.subTab} ${activeTab === "general" ? styles.subTabActive : ""}`}
          onClick={() => setActiveTab("general")}
        >
          General Info &amp; SEO Defaults
        </button>
      </div>

      {activeTab === "appearance" && (
        <>
          <div className={styles.grid2}>
            <div className={styles.card}>
              <div className={styles.cardHeader}>
                <div>
                  <h2 className={styles.cardTitle}>Palet Warna Brand</h2>
                  <p className={styles.cardDesc}>Gunakan color picker atau kode Hex untuk memperbarui token warna global.</p>
                </div>
                <button
                  type="button"
                  className={`${styles.btnSecondary} ${styles.btnSm}`}
                  onClick={() => {
                    setAppearance(defaultAppearance);
                    markDirty();
                  }}
                >
                  Reset Default
                </button>
              </div>
              <div className={styles.grid2}>
                <ColorField label="Primary Brand Color" value={appearance.primaryColor} onChange={(v) => updateAppearance("primaryColor", v)} />
                <ColorField label="Secondary / Dark Color" value={appearance.secondaryColor} onChange={(v) => updateAppearance("secondaryColor", v)} />
                <ColorField label="Accent / Hover Red" value={appearance.accentColor} onChange={(v) => updateAppearance("accentColor", v)} />
                <ColorField label="Background Color" value={appearance.backgroundColor} onChange={(v) => updateAppearance("backgroundColor", v)} />
                <ColorField label="Surface / Card Color" value={appearance.surfaceColor} onChange={(v) => updateAppearance("surfaceColor", v)} />
                <ColorField label="Main Text Color" value={appearance.textColor} onChange={(v) => updateAppearance("textColor", v)} />
                <ColorField label="Button Background" value={appearance.buttonBgColor} onChange={(v) => updateAppearance("buttonBgColor", v)} />
                <ColorField label="Button Text Color" value={appearance.buttonTextColor} onChange={(v) => updateAppearance("buttonTextColor", v)} />
                <ColorField label="Border Color" value={appearance.borderColor} onChange={(v) => updateAppearance("borderColor", v)} />
              </div>
            </div>

            <div className={styles.card}>
              <div className={styles.cardHeader}>
                <div>
                  <h2 className={styles.cardTitle}>Live Preview</h2>
                  <p className={styles.cardDesc}>Pratinjau langsung sebelum dipublikasikan ke website.</p>
                </div>
              </div>
              <div
                style={{
                  background: appearance.backgroundColor,
                  color: appearance.textColor,
                  border: `1px solid ${appearance.borderColor}`,
                  borderRadius: appearance.cardRadius,
                  padding: 24,
                  fontFamily: typeface,
                  fontSize: appearance.baseFontSize,
                  lineHeight: appearance.bodyLineHeight,
                }}
              >
                <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", color: appearance.primaryColor, marginBottom: 8 }}>
                  UTERO STUDIO // PREVIEW
                </div>
                <h3 style={{ margin: "0 0 10px", fontWeight: Number(appearance.headingWeight), fontSize: 24, lineHeight: 1.15 }}>
                  Design As A Solution
                </h3>
                <p style={{ margin: "0 0 18px", color: appearance.mutedTextColor }}>
                  Strategi identitas visual, desain kemasan, dan arsitektur ruang yang terukur untuk pertumbuhan brand.
                </p>
                <button
                  type="button"
                  style={{
                    background: appearance.buttonBgColor,
                    color: appearance.buttonTextColor,
                    border: "none",
                    borderRadius: appearance.buttonRadius,
                    padding: "10px 18px",
                    fontWeight: 700,
                    fontSize: 12,
                    letterSpacing: "0.08em",
                    textTransform: "uppercase",
                  }}
                >
                  Lihat Karya Kami →
                </button>
              </div>
            </div>
          </div>

          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <div>
                <h2 className={styles.cardTitle}>Tipografi &amp; Skala Gaya</h2>
                <p className={styles.cardDesc}>Pilih jenis huruf utama dan proporsi tata letak tanpa menulis CSS.</p>
              </div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 12, marginBottom: 18 }}>
              {AVAILABLE_TYPEFACES.map((tf) => {
                const selected = typeface === tf.fontFamily;
                return (
                  <button
                    key={tf.id}
                    type="button"
                    onClick={() => {
                      setTypeface(tf.fontFamily);
                      markDirty();
                    }}
                    style={{
                      textAlign: "left",
                      padding: 14,
                      borderRadius: 8,
                      border: selected ? "2px solid #c91a1f" : "1px solid #e4e4e7",
                      background: selected ? "#fef2f2" : "#fff",
                      cursor: "pointer",
                    }}
                  >
                    <div style={{ fontSize: 10, fontWeight: 700, textTransform: "uppercase", color: "#c91a1f", marginBottom: 4 }}>
                      {tf.badge}
                    </div>
                    <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 4 }}>{tf.name}</div>
                    <div style={{ fontSize: 11, color: "#71717a" }}>{tf.description}</div>
                  </button>
                );
              })}
            </div>
            <div className={styles.grid3}>
              <div className={styles.field}>
                <label className={styles.fieldLabel}>Ukuran Teks Dasar</label>
                <select className={styles.select} value={appearance.baseFontSize} onChange={(e) => updateAppearance("baseFontSize", e.target.value as any)}>
                  <option value="14px">Compact (14px)</option>
                  <option value="16px">Standard (16px)</option>
                  <option value="18px">Large Editorial (18px)</option>
                </select>
              </div>
              <div className={styles.field}>
                <label className={styles.fieldLabel}>Ketebalan Heading</label>
                <select className={styles.select} value={appearance.headingWeight} onChange={(e) => updateAppearance("headingWeight", e.target.value as any)}>
                  <option value="700">Bold (700)</option>
                  <option value="800">Extra Bold (800)</option>
                  <option value="900">Black Editorial (900)</option>
                </select>
              </div>
              <div className={styles.field}>
                <label className={styles.fieldLabel}>Jarak Baris Paragraf</label>
                <select className={styles.select} value={appearance.bodyLineHeight} onChange={(e) => updateAppearance("bodyLineHeight", e.target.value as any)}>
                  <option value="1.5">Rapat (1.5)</option>
                  <option value="1.65">Normal (1.65)</option>
                  <option value="1.8">Lega (1.8)</option>
                </select>
              </div>
              <div className={styles.field}>
                <label className={styles.fieldLabel}>Kelengkungan Tombol</label>
                <select className={styles.select} value={appearance.buttonRadius} onChange={(e) => updateAppearance("buttonRadius", e.target.value as any)}>
                  <option value="0px">Tajam / Brutalist (0px)</option>
                  <option value="4px">Sedikit Halus (4px)</option>
                  <option value="8px">Modern Rounded (8px)</option>
                  <option value="9999px">Pill Full (9999px)</option>
                </select>
              </div>
              <div className={styles.field}>
                <label className={styles.fieldLabel}>Kelengkungan Kartu</label>
                <select className={styles.select} value={appearance.cardRadius} onChange={(e) => updateAppearance("cardRadius", e.target.value as any)}>
                  <option value="0px">Tajam (0px)</option>
                  <option value="4px">Halus (4px)</option>
                  <option value="8px">Rounded (8px)</option>
                  <option value="16px">Soft Large (16px)</option>
                </select>
              </div>
            </div>
          </div>
        </>
      )}

      {activeTab === "social" && (
        <>
          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <div>
                <h2 className={styles.cardTitle}>Platform Media Sosial</h2>
                <p className={styles.cardDesc}>Tambah, edit, urutkan, atau nonaktifkan akun media sosial tanpa batas platform.</p>
              </div>
              <button
                type="button"
                className={styles.btnPrimary}
                onClick={() => {
                  setSocialLinks((prev) => [
                    ...prev,
                    {
                      id: `social-${Date.now()}`,
                      platform: "Platform Baru",
                      label: "Platform Baru",
                      handle: "@uteroindonesia",
                      url: "https://",
                      icon: "globe",
                      enabled: true,
                      order: prev.length + 1,
                      locations: ["footer", "contact"],
                    },
                  ]);
                  markDirty();
                }}
              >
                + Tambah Platform
              </button>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {socialLinks.map((item, idx) => (
                <div key={item.id} style={{ border: "1px solid #e4e4e7", borderRadius: 8, padding: 14 }}>
                  <div className={styles.grid3}>
                    <div className={styles.field}>
                      <label className={styles.fieldLabel}>Nama Platform / Label</label>
                      <input
                        className={styles.input}
                        value={item.label}
                        onChange={(e) => {
                          const val = e.target.value;
                          setSocialLinks((prev) => prev.map((s, i) => (i === idx ? { ...s, label: val, platform: val } : s)));
                          markDirty();
                        }}
                      />
                    </div>
                    <div className={styles.field}>
                      <label className={styles.fieldLabel}>Handle / Teks Tampilan</label>
                      <input
                        className={styles.input}
                        value={item.handle || ""}
                        onChange={(e) => {
                          const val = e.target.value;
                          setSocialLinks((prev) => prev.map((s, i) => (i === idx ? { ...s, handle: val } : s)));
                          markDirty();
                        }}
                      />
                    </div>
                    <div className={styles.field}>
                      <label className={styles.fieldLabel}>Ikon</label>
                      <select
                        className={styles.select}
                        value={item.icon}
                        onChange={(e) => {
                          const val = e.target.value;
                          setSocialLinks((prev) => prev.map((s, i) => (i === idx ? { ...s, icon: val } : s)));
                          markDirty();
                        }}
                      >
                        {SOCIAL_ICONS.map((ic) => (
                          <option key={ic} value={ic}>{ic}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className={styles.field}>
                    <label className={styles.fieldLabel}>URL Tujuan</label>
                    <input
                      className={styles.input}
                      value={item.url}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSocialLinks((prev) => prev.map((s, i) => (i === idx ? { ...s, url: val } : s)));
                        markDirty();
                      }}
                    />
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
                    <div style={{ display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap", fontSize: 12 }}>
                      <label style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                        <input
                          type="checkbox"
                          checked={item.enabled}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setSocialLinks((prev) => prev.map((s, i) => (i === idx ? { ...s, enabled: checked } : s)));
                            markDirty();
                          }}
                        />
                        Aktif
                      </label>
                      {(["footer", "contact"] as LinkLocation[]).map((loc) => (
                        <label key={loc} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                          <input
                            type="checkbox"
                            checked={item.locations.includes(loc)}
                            onChange={() => {
                              setSocialLinks((prev) =>
                                prev.map((s, i) => (i === idx ? { ...s, locations: toggleLocation(s.locations, loc) } : s)),
                              );
                              markDirty();
                            }}
                          />
                          Tampilkan di {loc}
                        </label>
                      ))}
                    </div>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button
                        type="button"
                        className={`${styles.btnSecondary} ${styles.btnSm}`}
                        disabled={idx === 0}
                        onClick={() => {
                          setSocialLinks((prev) => {
                            const next = [...prev];
                            [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                            return next;
                          });
                          markDirty();
                        }}
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        className={`${styles.btnSecondary} ${styles.btnSm}`}
                        disabled={idx === socialLinks.length - 1}
                        onClick={() => {
                          setSocialLinks((prev) => {
                            const next = [...prev];
                            [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                            return next;
                          });
                          markDirty();
                        }}
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        className={`${styles.btnDanger} ${styles.btnSm}`}
                        onClick={() => {
                          setSocialLinks((prev) => prev.filter((_, i) => i !== idx));
                          markDirty();
                        }}
                      >
                        Hapus
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <div>
                <h2 className={styles.cardTitle}>Tautan Eksternal Kustom</h2>
                <p className={styles.cardDesc}>Tambahkan tautan eksternal khusus (misal: Company Profile PDF, Linktree, Tokopedia, dll).</p>
              </div>
              <button
                type="button"
                className={styles.btnPrimary}
                onClick={() => {
                  setExternalLinks((prev) => [
                    ...prev,
                    {
                      id: `ext-${Date.now()}`,
                      label: "Tautan Baru",
                      description: "",
                      url: "https://",
                      enabled: true,
                      order: prev.length + 1,
                      openInNewTab: true,
                      locations: ["footer"],
                    },
                  ]);
                  markDirty();
                }}
              >
                + Tambah Tautan
              </button>
            </div>
            {externalLinks.length === 0 ? (
              <p style={{ fontSize: 13, color: "#71717a" }}>Belum ada tautan eksternal kustom.</p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {externalLinks.map((link, idx) => (
                  <div key={link.id} style={{ border: "1px solid #e4e4e7", borderRadius: 8, padding: 14 }}>
                    <div className={styles.grid3}>
                      <div className={styles.field}>
                        <label className={styles.fieldLabel}>Label</label>
                        <input
                          className={styles.input}
                          value={link.label}
                          onChange={(e) => {
                            const val = e.target.value;
                            setExternalLinks((prev) => prev.map((l, i) => (i === idx ? { ...l, label: val } : l)));
                            markDirty();
                          }}
                        />
                      </div>
                      <div className={styles.field}>
                        <label className={styles.fieldLabel}>Deskripsi Singkat</label>
                        <input
                          className={styles.input}
                          value={link.description || ""}
                          onChange={(e) => {
                            const val = e.target.value;
                            setExternalLinks((prev) => prev.map((l, i) => (i === idx ? { ...l, description: val } : l)));
                            markDirty();
                          }}
                        />
                      </div>
                      <div className={styles.field}>
                        <label className={styles.fieldLabel}>URL</label>
                        <input
                          className={styles.input}
                          value={link.url}
                          onChange={(e) => {
                            const val = e.target.value;
                            setExternalLinks((prev) => prev.map((l, i) => (i === idx ? { ...l, url: val } : l)));
                            markDirty();
                          }}
                        />
                      </div>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
                      <div style={{ display: "flex", gap: 14, fontSize: 12 }}>
                        <label style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                          <input
                            type="checkbox"
                            checked={link.enabled}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setExternalLinks((prev) => prev.map((l, i) => (i === idx ? { ...l, enabled: checked } : l)));
                              markDirty();
                            }}
                          />
                          Aktif
                        </label>
                        {(["footer", "contact"] as LinkLocation[]).map((loc) => (
                          <label key={loc} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                            <input
                              type="checkbox"
                              checked={link.locations.includes(loc)}
                              onChange={() => {
                                setExternalLinks((prev) =>
                                  prev.map((l, i) => (i === idx ? { ...l, locations: toggleLocation(l.locations, loc) } : l)),
                                );
                                markDirty();
                              }}
                            />
                            Tampilkan di {loc}
                          </label>
                        ))}
                      </div>
                      <button
                        type="button"
                        className={`${styles.btnDanger} ${styles.btnSm}`}
                        onClick={() => {
                          setExternalLinks((prev) => prev.filter((_, i) => i !== idx));
                          markDirty();
                        }}
                      >
                        Hapus
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {activeTab === "general" && (
        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <div>
              <h2 className={styles.cardTitle}>Informasi Umum &amp; Identitas Website</h2>
              <p className={styles.cardDesc}>Nama perusahaan, logo, favicon, jam operasional, hak cipta, dan default SEO.</p>
            </div>
          </div>
          <div className={styles.grid2}>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Nama Brand / Website</label>
              <input className={styles.input} value={general.companyName} onChange={(e) => updateGeneral("companyName", e.target.value)} />
            </div>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Nama Badan Hukum</label>
              <input className={styles.input} value={general.legalName} onChange={(e) => updateGeneral("legalName", e.target.value)} />
            </div>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Tagline</label>
              <input className={styles.input} value={general.tagline} onChange={(e) => updateGeneral("tagline", e.target.value)} />
            </div>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Jam Operasional</label>
              <input className={styles.input} value={general.businessHours} onChange={(e) => updateGeneral("businessHours", e.target.value)} />
            </div>
          </div>
          <div className={styles.grid2}>
            <MediaField label="Logo Utama" value={general.logoUrl} onChange={(v) => updateGeneral("logoUrl", v)} folder="site" acceptType="image" />
            <MediaField label="Logo Alternatif (Dark/Light)" value={general.altLogoUrl} onChange={(v) => updateGeneral("altLogoUrl", v)} folder="site" acceptType="image" />
          </div>
          <MediaField label="Favicon" value={general.faviconUrl} onChange={(v) => updateGeneral("faviconUrl", v)} folder="site" acceptType="image" />
          <div className={styles.field}>
            <label className={styles.fieldLabel}>Teks Hak Cipta (Copyright)</label>
            <input className={styles.input} value={general.copyrightText} onChange={(e) => updateGeneral("copyrightText", e.target.value)} />
          </div>
          <div className={styles.field}>
            <label className={styles.fieldLabel}>SEO Default Title</label>
            <input className={styles.input} value={general.seoDefaultTitle} onChange={(e) => updateGeneral("seoDefaultTitle", e.target.value)} />
          </div>
          <div className={styles.field}>
            <label className={styles.fieldLabel}>SEO Default Description</label>
            <textarea className={styles.textarea} value={general.seoDefaultDescription} onChange={(e) => updateGeneral("seoDefaultDescription", e.target.value)} />
          </div>
        </div>
      )}

      <div className={styles.stickyBar}>
        <span style={{ fontSize: 13 }}>Simpan perubahan Global Settings untuk memperbarui website publik.</span>
        <button type="button" className={styles.btnPrimary} onClick={handleSaveAll} disabled={savingSettings}>
          {savingSettings ? "Menyimpan…" : "Simpan & Publikasikan"}
        </button>
      </div>
    </AdminShell>
  );
}
