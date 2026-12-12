"use client";

import React, { useEffect, useState } from "react";
import AdminShell from "./AdminShell";
import { useAdmin } from "./AdminContext";
import MediaField from "./MediaField";
import BlockBuilderEditor from "./BlockBuilderEditor";
import CampaignManager from "./CampaignManager";
import {
  defaultHomepageSections,
  type BannerSlide,
  type HomepageSectionItem,
  type StatementBannerConfig,
} from "@/lib/siteSettings";
import styles from "./AdminCms.module.css";
import legacyStyles from "./AdminDashboard.module.css";

export default function HomepageManagerClient() {
  const { settings, settingsLoading, savingSettings, saveSettings, setIsDirty, csrfToken, notify, requestConfirm } = useAdmin();
  const [tab, setTab] = useState<"sections" | "hero" | "campaign">("sections");

  const [homepageMode, setHomepageMode] = useState<"random" | "fixed">(settings.homepage?.mode || "random");
  const [sections, setSections] = useState<HomepageSectionItem[]>(
    settings.homepage?.sections?.length ? settings.homepage.sections : defaultHomepageSections,
  );
  const [editingSectionIdx, setEditingSectionIdx] = useState<number | null>(null);

  const [heroSlides, setHeroSlides] = useState<BannerSlide[]>(settings.banners.heroSlides);
  const [statementBanner, setStatementBanner] = useState<StatementBannerConfig>(settings.banners.statementBanner);

  useEffect(() => {
    if (settingsLoading) return;
    setHomepageMode(settings.homepage?.mode || "random");
    setSections(settings.homepage?.sections?.length ? settings.homepage.sections : defaultHomepageSections);
    setHeroSlides(settings.banners.heroSlides);
    setStatementBanner(settings.banners.statementBanner);
    setIsDirty(false);
  }, [settings, settingsLoading, setIsDirty]);

  const markDirty = () => setIsDirty(true);

  const handleSave = async () => {
    await saveSettings(
      {
        homepage: {
          mode: homepageMode,
          sections: sections.map((s, idx) => ({ ...s, order: idx + 1 })),
        },
        banners: {
          ...settings.banners,
          heroSlides,
          statementBanner,
        },
      },
      "Homepage layout & banners saved.",
    );
  };

  const editingSection = editingSectionIdx !== null ? sections[editingSectionIdx] : null;

  return (
    <AdminShell
      title="Homepage & Page Builder"
      subtitle="Atur urutan, visibilitas, hero slider, statement banner, dan tambahkan section blok konten fleksibel."
      breadcrumbs={[{ label: "Homepage & Builder" }]}
      actions={
        <button type="button" className={styles.btnPrimary} onClick={handleSave} disabled={savingSettings}>
          {savingSettings ? "Menyimpan…" : "Simpan & Publikasikan"}
        </button>
      }
    >
      <div className={styles.subTabs}>
        <button type="button" className={`${styles.subTab} ${tab === "sections" ? styles.subTabActive : ""}`} onClick={() => setTab("sections")}>
          Sections &amp; Page Builder
        </button>
        <button type="button" className={`${styles.subTab} ${tab === "hero" ? styles.subTabActive : ""}`} onClick={() => setTab("hero")}>
          Hero Slides &amp; Statement Banner
        </button>
        <button type="button" className={`${styles.subTab} ${tab === "campaign" ? styles.subTabActive : ""}`} onClick={() => setTab("campaign")}>
          Transition Campaign
        </button>
      </div>

      {tab === "sections" && (
        <>
          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <div>
                <h2 className={styles.cardTitle}>Selected Work Display Mode</h2>
                <p className={styles.cardDesc}>Pilih apakah proyek di Homepage tampil acak atau mengikuti urutan prioritas.</p>
              </div>
              <select
                className={styles.select}
                style={{ width: 240 }}
                value={homepageMode}
                onChange={(e) => {
                  setHomepageMode(e.target.value as "random" | "fixed");
                  markDirty();
                }}
              >
                <option value="random">Random (Acak setiap refresh)</option>
                <option value="fixed">Fixed (Sesuai Prioritas)</option>
              </select>
            </div>
          </div>

          {editingSection ? (
            <div className={styles.card}>
              <div className={styles.cardHeader}>
                <div>
                  <h2 className={styles.cardTitle}>Edit Section: {editingSection.title}</h2>
                  <p className={styles.cardDesc}>Tambahkan heading, paragraf, gambar, video, tombol, kartu, atau layout kolom.</p>
                </div>
                <button type="button" className={styles.btnSecondary} onClick={() => setEditingSectionIdx(null)}>
                  ← Kembali ke Daftar Section
                </button>
              </div>

              <div className={styles.grid3}>
                <div className={styles.field}>
                  <label className={styles.fieldLabel}>Nama Section (Internal)</label>
                  <input
                    className={styles.input}
                    value={editingSection.title}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSections((prev) => prev.map((s, i) => (i === editingSectionIdx ? { ...s, title: val } : s)));
                      markDirty();
                    }}
                  />
                </div>
                <div className={styles.field}>
                  <label className={styles.fieldLabel}>Warna Latar Section</label>
                  <input
                    className={styles.input}
                    value={editingSection.backgroundColor || "#ffffff"}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSections((prev) => prev.map((s, i) => (i === editingSectionIdx ? { ...s, backgroundColor: val } : s)));
                      markDirty();
                    }}
                  />
                </div>
                <div className={styles.field}>
                  <label className={styles.fieldLabel}>Warna Teks Section</label>
                  <input
                    className={styles.input}
                    value={editingSection.textColor || "#0a0a0a"}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSections((prev) => prev.map((s, i) => (i === editingSectionIdx ? { ...s, textColor: val } : s)));
                      markDirty();
                    }}
                  />
                </div>
              </div>

              <BlockBuilderEditor
                blocks={editingSection.blocks || []}
                onChange={(nextBlocks) => {
                  setSections((prev) =>
                    prev.map((s, i) => (i === editingSectionIdx ? { ...s, blocks: nextBlocks } : s)),
                  );
                  markDirty();
                }}
              />
            </div>
          ) : (
            <div className={styles.card}>
              <div className={styles.cardHeader}>
                <div>
                  <h2 className={styles.cardTitle}>Struktur Section Homepage</h2>
                  <p className={styles.cardDesc}>Atur urutan, sembunyikan/tampilkan section bawaan, atau tambahkan section blok kustom.</p>
                </div>
                <button
                  type="button"
                  className={styles.btnPrimary}
                  onClick={() => {
                    const next: HomepageSectionItem = {
                      id: `custom-${Date.now()}`,
                      kind: "custom",
                      title: "Custom Content Section",
                      visible: true,
                      order: sections.length + 1,
                      backgroundColor: "#ffffff",
                      textColor: "#0a0a0a",
                      blocks: [
                        {
                          id: `blk-${Date.now()}`,
                          type: "heading",
                          visible: true,
                          order: 1,
                          heading: "Judul Section Baru",
                          headingLevel: "h2",
                          align: "left",
                          width: "standard",
                        },
                        {
                          id: `blk-${Date.now() + 1}`,
                          type: "paragraph",
                          visible: true,
                          order: 2,
                          text: "Tambahkan paragraf, gambar, atau tombol melalui editor blok di bawah ini.",
                          align: "left",
                          width: "standard",
                        },
                      ],
                    };
                    setSections((prev) => [...prev, next]);
                    setEditingSectionIdx(sections.length);
                    markDirty();
                  }}
                >
                  + Tambah Custom Section
                </button>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {sections.map((section, idx) => (
                  <div
                    key={section.id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 12,
                      padding: "12px 14px",
                      border: "1px solid #e4e4e7",
                      borderRadius: 8,
                      background: section.visible === false ? "#fafafa" : "#ffffff",
                      flexWrap: "wrap",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <span style={{ fontSize: 12, fontWeight: 700, color: "#71717a", width: 22 }}>
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 14 }}>{section.title}</div>
                        <div style={{ fontSize: 11, color: "#71717a" }}>
                          {section.kind === "custom"
                            ? `Custom Section · ${(section.blocks || []).length} blok`
                            : `Builtin Section (${section.builtinKey})`}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                      <label style={{ fontSize: 12, display: "inline-flex", alignItems: "center", gap: 5, marginRight: 6 }}>
                        <input
                          type="checkbox"
                          checked={section.visible !== false}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setSections((prev) => prev.map((s, i) => (i === idx ? { ...s, visible: checked } : s)));
                            markDirty();
                          }}
                        />
                        Tampil
                      </label>
                      <button
                        type="button"
                        className={`${styles.btnSecondary} ${styles.btnSm}`}
                        disabled={idx === 0}
                        onClick={() => {
                          setSections((prev) => {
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
                        disabled={idx === sections.length - 1}
                        onClick={() => {
                          setSections((prev) => {
                            const next = [...prev];
                            [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                            return next;
                          });
                          markDirty();
                        }}
                      >
                        ↓
                      </button>
                      {section.kind === "custom" && (
                        <>
                          <button
                            type="button"
                            className={`${styles.btnSecondary} ${styles.btnSm}`}
                            onClick={() => setEditingSectionIdx(idx)}
                          >
                            Edit Blok
                          </button>
                          <button
                            type="button"
                            className={`${styles.btnSecondary} ${styles.btnSm}`}
                            onClick={() => {
                              const copy: HomepageSectionItem = {
                                ...section,
                                id: `custom-${Date.now()}`,
                                title: `${section.title} (Copy)`,
                              };
                              setSections((prev) => [...prev, copy]);
                              markDirty();
                            }}
                          >
                            Duplikat
                          </button>
                          <button
                            type="button"
                            className={`${styles.btnDanger} ${styles.btnSm}`}
                            onClick={() => {
                              void requestConfirm({
                                title: `Hapus "${section.title}"?`,
                                message: "Section kustom ini beserta semua bloknya akan dihapus.",
                                confirmLabel: "Hapus",
                                destructive: true,
                              }).then((ok) => {
                                if (ok) {
                                  setSections((prev) => prev.filter((_, i) => i !== idx));
                                  markDirty();
                                }
                              });
                            }}
                          >
                            Hapus
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {tab === "hero" && (
        <>
          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <div>
                <h2 className={styles.cardTitle}>Hero Slider ({heroSlides.length} Slide)</h2>
                <p className={styles.cardDesc}>Kelola gambar latar, judul, dan subjudul pada Hero Homepage.</p>
              </div>
              <button
                type="button"
                className={styles.btnPrimary}
                onClick={() => {
                  setHeroSlides((prev) => [
                    ...prev,
                    {
                      id: Date.now(),
                      image: "/img/Creative Print Studio in Action.png",
                      alt: "Hero Slide",
                      title: "NEW HEADLINE",
                      subtitle: "UTERO STUDIO",
                    },
                  ]);
                  markDirty();
                }}
              >
                + Tambah Slide
              </button>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {heroSlides.map((slide, idx) => (
                <div key={slide.id} style={{ border: "1px solid #e4e4e7", borderRadius: 8, padding: 14 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                    <strong>Slide 0{idx + 1}</strong>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button
                        type="button"
                        className={`${styles.btnDanger} ${styles.btnSm}`}
                        disabled={heroSlides.length <= 1}
                        onClick={() => {
                          setHeroSlides((prev) => prev.filter((_, i) => i !== idx));
                          markDirty();
                        }}
                      >
                        Hapus
                      </button>
                    </div>
                  </div>
                  <MediaField
                    label="Gambar Slide"
                    value={slide.image}
                    onChange={(url) => {
                      setHeroSlides((prev) => prev.map((s, i) => (i === idx ? { ...s, image: url } : s)));
                      markDirty();
                    }}
                    folder="banners"
                  />
                  <div className={styles.grid3}>
                    <div className={styles.field}>
                      <label className={styles.fieldLabel}>Alt Text</label>
                      <input
                        className={styles.input}
                        value={slide.alt}
                        onChange={(e) => {
                          const val = e.target.value;
                          setHeroSlides((prev) => prev.map((s, i) => (i === idx ? { ...s, alt: val } : s)));
                          markDirty();
                        }}
                      />
                    </div>
                    <div className={styles.field}>
                      <label className={styles.fieldLabel}>Judul Slide</label>
                      <input
                        className={styles.input}
                        value={slide.title || ""}
                        onChange={(e) => {
                          const val = e.target.value;
                          setHeroSlides((prev) => prev.map((s, i) => (i === idx ? { ...s, title: val } : s)));
                          markDirty();
                        }}
                      />
                    </div>
                    <div className={styles.field}>
                      <label className={styles.fieldLabel}>Subjudul Slide</label>
                      <input
                        className={styles.input}
                        value={slide.subtitle || ""}
                        onChange={(e) => {
                          const val = e.target.value;
                          setHeroSlides((prev) => prev.map((s, i) => (i === idx ? { ...s, subtitle: val } : s)));
                          markDirty();
                        }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <h2 className={styles.cardTitle}>Statement Banner</h2>
            </div>
            <MediaField
              label="Background Image"
              value={statementBanner.image}
              onChange={(url) => {
                setStatementBanner((p) => ({ ...p, image: url }));
                markDirty();
              }}
              folder="banners"
            />
            <div className={styles.grid2}>
              <div className={styles.field}>
                <label className={styles.fieldLabel}>Tag</label>
                <input className={styles.input} value={statementBanner.tag} onChange={(e) => { setStatementBanner((p) => ({ ...p, tag: e.target.value })); markDirty(); }} />
              </div>
              <div className={styles.field}>
                <label className={styles.fieldLabel}>Teks Tombol CTA</label>
                <input className={styles.input} value={statementBanner.ctaText} onChange={(e) => { setStatementBanner((p) => ({ ...p, ctaText: e.target.value })); markDirty(); }} />
              </div>
            </div>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Kutipan Statement</label>
              <textarea className={styles.textarea} value={statementBanner.quote} onChange={(e) => { setStatementBanner((p) => ({ ...p, quote: e.target.value })); markDirty(); }} />
            </div>
          </div>
        </>
      )}

      {tab === "campaign" && (
        <div className={styles.card}>
          <div className={legacyStyles.root} style={{ minHeight: "auto", background: "transparent", padding: 0 }}>
            <CampaignManager
              settings={settings}
              busy={savingSettings}
              onSave={async (payload, message) => {
                await saveSettings(payload, message);
              }}
            />
          </div>
        </div>
      )}

      {tab !== "campaign" && (
        <div className={styles.stickyBar}>
          <span style={{ fontSize: 13 }}>Simpan perubahan struktur Homepage &amp; Banner.</span>
          <button type="button" className={styles.btnPrimary} onClick={handleSave} disabled={savingSettings}>
            {savingSettings ? "Menyimpan…" : "Simpan & Publikasikan"}
          </button>
        </div>
      )}
    </AdminShell>
  );
}
