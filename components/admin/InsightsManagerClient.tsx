"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import AdminShell from "./AdminShell";
import { useAdmin } from "./AdminContext";
import MediaField from "./MediaField";
import RichTextEditor from "./RichTextEditor";
import type { InsightArticleConfig } from "@/lib/siteSettings";
import type { Insight } from "@/lib/types";
import styles from "./AdminCms.module.css";

function slugify(text: string): string {
  return (text || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 90);
}

const emptyArticle = (order: number): InsightArticleConfig => ({
  slug: `artikel-baru-${Date.now().toString().slice(-4)}`,
  title: "Artikel Baru",
  category: "Design Strategy",
  date: new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" }),
  readTime: "4 min read",
  excerpt: "",
  coverImage: "",
  content: "",
  contentHtml: "<p>Tulis isi artikel di sini…</p>",
  status: "draft",
  featured: false,
  order,
  tags: [],
  seoTitle: "",
  seoDescription: "",
});

interface InsightsManagerClientProps {
  publicArticles: Insight[];
  articleSource: "cms" | "local";
}

export default function InsightsManagerClient({ publicArticles, articleSource }: InsightsManagerClientProps) {
  const { settings, settingsLoading, savingSettings, saveSettings, setIsDirty, requestConfirm } = useAdmin();

  const [headerTitle, setHeaderTitle] = useState(settings.insights?.headerTitle || "Insights");
  const [headerDescription, setHeaderDescription] = useState(settings.insights?.headerDescription || "");
  const [headerTag, setHeaderTag] = useState(settings.insights?.headerTag || "04 / PUBLICATIONS & PERSPECTIVES");
  const [articles, setArticles] = useState<InsightArticleConfig[]>(settings.insights?.articles || []);
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [previewArticle, setPreviewArticle] = useState<InsightArticleConfig | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  useEffect(() => {
    if (settingsLoading) return;
    setHeaderTitle(settings.insights?.headerTitle || "Insights");
    setHeaderDescription(settings.insights?.headerDescription || "");
    setHeaderTag(settings.insights?.headerTag || "04 / PUBLICATIONS & PERSPECTIVES");
    setArticles(settings.insights?.articles || []);
    setIsDirty(false);
  }, [settings, settingsLoading, setIsDirty]);

  const markDirty = () => setIsDirty(true);

  const handleSaveAll = async () => {
    const cleaned = articles.map((a, idx) => ({
      ...a,
      order: idx + 1,
      content: a.content || (a.contentHtml ? a.contentHtml.replace(/<[^>]+>/g, " ").trim() : ""),
    }));
    await saveSettings(
      {
        insights: {
          headerTitle,
          headerDescription,
          headerTag,
          articles: cleaned,
        },
      },
      "Pengaturan dan fallback Insights tersimpan.",
    );
  };

  const editing = editingIdx !== null ? articles[editingIdx] : null;
  const filteredArticles = useMemo(() => {
    const search = query.trim().toLowerCase();
    return articles
      .map((article, index) => ({ article, index }))
      .filter(({ article }) => {
        const status = article.status || "published";
        const matchesSearch = !search || [article.title, article.excerpt, article.category].some((value) => value.toLowerCase().includes(search));
        return matchesSearch && (statusFilter === "all" || status === statusFilter);
      });
  }, [articles, query, statusFilter]);

  const updateEditing = (patch: Partial<InsightArticleConfig>) => {
    if (editingIdx === null) return;
    setArticles((prev) => prev.map((a, i) => (i === editingIdx ? { ...a, ...patch } : a)));
    markDirty();
  };

  return (
    <AdminShell
      title="Artikel & Insights"
      subtitle="Tulis, rapikan, dan publikasikan artikel untuk website Utero."
      breadcrumbs={[{ label: "Insights" }]}
      actions={
        <>
          <button
            type="button"
            className={styles.btnPrimary}
            onClick={() => {
              const next = emptyArticle(articles.length + 1);
              setArticles((prev) => [next, ...prev]);
              setEditingIdx(0);
              markDirty();
            }}
          >
            + Artikel Fallback
          </button>
          <button type="button" className={styles.btnPrimary} onClick={handleSaveAll} disabled={savingSettings}>
            {savingSettings ? "Menyimpan…" : "Simpan Pengaturan & Fallback"}
          </button>
        </>
      }
    >
      <section className={styles.card}>
        <div className={styles.cardHeader}>
          <div>
            <h2 className={styles.cardTitle}>Artikel yang Tayang di Website</h2>
            <p className={styles.cardDesc}>
              {publicArticles.length} artikel terbaca dari {articleSource === "cms" ? "CMS Artikel API" : "fallback lokal"}.
              {articleSource === "cms"
                ? " Artikel live bersumber dari CMS dan read-only di panel ini; editor fallback di bawah tidak mengubah artikel CMS."
                : " Website sedang memakai fallback lokal, yang dapat dikelola pada editor di bawah."}
            </p>
          </div>
          <Link href="/insights" target="_blank" rel="noreferrer" className={`${styles.btnSecondary} ${styles.btnSm}`}>
            Buka Halaman ↗
          </Link>
        </div>
        <details>
          <summary style={{ cursor: "pointer", fontSize: 13, fontWeight: 700 }}>
            Lihat daftar artikel ({publicArticles.length})
          </summary>
          <div className={styles.tableWrap} style={{ marginTop: 12 }}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Judul</th>
                  <th>Kategori</th>
                  <th>Tanggal</th>
                  <th style={{ textAlign: "right" }}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {publicArticles.length === 0 ? (
                  <tr><td colSpan={4} style={{ textAlign: "center", padding: 24 }}>Belum ada artikel publik.</td></tr>
                ) : publicArticles.map((article) => (
                  <tr key={article.slug}>
                    <td>{article.title}</td>
                    <td>{article.category}</td>
                    <td>{article.date || "—"}</td>
                    <td style={{ textAlign: "right" }}>
                      <Link href={`/insights/${encodeURIComponent(article.slug)}`} target="_blank" rel="noreferrer" className={`${styles.btnSecondary} ${styles.btnSm}`}>
                        Lihat ↗
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>

      {/* Header Copy */}
      <div className={styles.card}>
        <div className={styles.cardHeader}>
          <div>
            <h2 className={styles.cardTitle}>Header Halaman Insights</h2>
            <p className={styles.cardDesc}>Teks pembuka yang tampil di bagian atas halaman /insights.</p>
          </div>
        </div>
        <div className={styles.grid2}>
          <div className={styles.field}>
            <label className={styles.fieldLabel}>Judul Halaman</label>
            <input
              className={styles.input}
              value={headerTitle}
              onChange={(e) => {
                setHeaderTitle(e.target.value);
                markDirty();
              }}
            />
          </div>
          <div className={styles.field}>
            <label className={styles.fieldLabel}>Tag / Eyebrow</label>
            <input
              className={styles.input}
              value={headerTag}
              onChange={(e) => {
                setHeaderTag(e.target.value);
                markDirty();
              }}
            />
          </div>
        </div>
        <div className={styles.field}>
          <label className={styles.fieldLabel}>Deskripsi Halaman</label>
          <textarea
            className={styles.textarea}
            value={headerDescription}
            onChange={(e) => {
              setHeaderDescription(e.target.value);
              markDirty();
            }}
          />
        </div>
      </div>

      <section className={styles.card}>
        <h2 className={styles.cardTitle}>Fallback Artikel Lokal</h2>
        <p className={styles.cardDesc}>
          Konten cadangan saat CMS Artikel API tidak tersedia. Menyimpan di sini tidak menimpa artikel live dari CMS.
        </p>
      </section>

      {/* Article Editor or List */}
      {editing ? (
        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <div>
              <h2 className={styles.cardTitle}>Edit Artikel: {editing.title}</h2>
              <p className={styles.cardDesc}>/insights/{editing.slug}</p>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button type="button" className={styles.btnSecondary} onClick={() => setPreviewArticle(editing)}>
                Preview
              </button>
              <button type="button" className={styles.btnSecondary} onClick={() => setEditingIdx(null)}>
                ← Kembali ke Daftar
              </button>
            </div>
          </div>

          <div className={styles.grid2}>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Judul Artikel</label>
              <input
                className={styles.input}
                value={editing.title}
                onChange={(e) => {
                  const title = e.target.value;
                  const patch: Partial<InsightArticleConfig> = { title };
                  if (!editing.slug || editing.slug.startsWith("artikel-baru-")) {
                    patch.slug = slugify(title) || editing.slug;
                  }
                  updateEditing(patch);
                }}
              />
            </div>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Slug URL</label>
              <input className={styles.input} value={editing.slug} onChange={(e) => updateEditing({ slug: slugify(e.target.value) })} />
            </div>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Kategori</label>
              <input className={styles.input} value={editing.category} onChange={(e) => updateEditing({ category: e.target.value })} />
            </div>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Status Publikasi</label>
              <select
                className={styles.select}
                value={editing.status || "published"}
                onChange={(e) => updateEditing({ status: e.target.value as any })}
              >
                <option value="published">Published (Tayang)</option>
                <option value="draft">Draft (Disembunyikan)</option>
                <option value="scheduled">Scheduled (Terjadwal)</option>
              </select>
            </div>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Tanggal Tampil</label>
              <input className={styles.input} value={editing.date} onChange={(e) => updateEditing({ date: e.target.value })} placeholder="March 2026" />
            </div>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Estimasi Baca</label>
              <input className={styles.input} value={editing.readTime} onChange={(e) => updateEditing({ readTime: e.target.value })} placeholder="4 min read" />
            </div>
          </div>

          {editing.status === "scheduled" && (
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Jadwal Tayang (Tanggal &amp; Jam)</label>
              <input
                type="datetime-local"
                className={styles.input}
                value={editing.publishedAt || ""}
                onChange={(e) => updateEditing({ publishedAt: e.target.value })}
              />
            </div>
          )}

          <div style={{ display: "flex", gap: 18, marginBottom: 14, fontSize: 13 }}>
            <label style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <input
                type="checkbox"
                checked={Boolean(editing.featured)}
                onChange={(e) => updateEditing({ featured: e.target.checked })}
              />
              Tandai sebagai Featured Article
            </label>
          </div>

          <MediaField
            label="Cover Image"
            value={editing.coverImage}
            onChange={(url) => updateEditing({ coverImage: url })}
            folder="site"
            acceptType="image"
          />

          <div className={styles.field}>
            <label className={styles.fieldLabel}>Ringkasan (Excerpt)</label>
            <textarea className={styles.textarea} value={editing.excerpt} onChange={(e) => updateEditing({ excerpt: e.target.value })} />
          </div>

          <div className={styles.field}>
            <label className={styles.fieldLabel}>Isi Artikel (Rich Text Editor)</label>
            <RichTextEditor
              value={editing.contentHtml || (editing.content ? `<p>${editing.content}</p>` : "")}
              onChange={(html) => updateEditing({ contentHtml: html })}
            />
          </div>

          <div className={styles.grid2}>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>SEO Title (Opsional)</label>
              <input className={styles.input} value={editing.seoTitle || ""} onChange={(e) => updateEditing({ seoTitle: e.target.value })} />
            </div>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Tags (pisahkan dengan koma)</label>
              <input
                className={styles.input}
                value={(editing.tags || []).join(", ")}
                onChange={(e) => updateEditing({ tags: e.target.value.split(",").map((t) => t.trim()).filter(Boolean) })}
              />
            </div>
          </div>
          <div className={styles.field}>
            <label className={styles.fieldLabel}>SEO Description (Opsional)</label>
            <textarea className={styles.textarea} value={editing.seoDescription || ""} onChange={(e) => updateEditing({ seoDescription: e.target.value })} />
          </div>
        </div>
      ) : (
        <div>
          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <div>
                <h2 className={styles.cardTitle}>Daftar Artikel</h2>
                <p className={styles.cardDesc}>{filteredArticles.length} dari {articles.length} artikel · Pilih artikel untuk mengedit.</p>
              </div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "minmax(220px, 1fr) minmax(160px, 220px)", gap: 12 }}>
              <input className={styles.input} placeholder="Cari judul, ringkasan, atau kategori…" aria-label="Cari artikel" value={query} onChange={(e) => setQuery(e.target.value)} />
              <select className={styles.select} aria-label="Filter status artikel" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="all">Semua status</option>
                <option value="published">Tayang</option>
                <option value="draft">Draft</option>
                <option value="scheduled">Terjadwal</option>
              </select>
            </div>
          </div>
          {filteredArticles.length === 0 ? (
            <div className={styles.emptyState}>
              <h2 className={styles.emptyStateTitle}>{articles.length ? "Artikel tidak ditemukan" : "Belum ada artikel"}</h2>
              <p>{articles.length ? "Coba kata kunci atau status lain." : "Buat artikel pertama untuk mulai berbagi cerita dan wawasan Utero."}</p>
            </div>
          ) : (
            <div className={styles.articleGrid}>
              {filteredArticles.map(({ article, index }) => (
                <article key={`${article.slug}-${index}`} className={styles.articleCard}>
                  <button type="button" className={styles.articleCoverLink} onClick={() => setEditingIdx(index)} aria-label={`Edit artikel ${article.title}`}>
                    {article.coverImage ? <img className={styles.articleCover} src={article.coverImage} alt={article.title} loading="lazy" /> : <div className={styles.articleCover} />}
                  </button>
                  <div className={styles.articleCardBody}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" }}>
                      <span className={styles.badge} style={{ background: "#f1f1ef", color: "#505057" }}>{article.category || "Tanpa kategori"}</span>
                      <span className={`${styles.badge} ${article.status === "draft" || article.status === "scheduled" ? styles.badgeDraft : styles.badgePublished}`}>
                        {article.status === "draft" ? "Draft" : article.status === "scheduled" ? "Terjadwal" : "Tayang"}
                      </span>
                    </div>
                    <button type="button" className={styles.articleTitle} style={{ border: 0, background: "transparent", padding: 0, textAlign: "left", cursor: "pointer", marginTop: 10 }} onClick={() => setEditingIdx(index)}>
                      {article.title}
                    </button>
                    <p className={styles.articleExcerpt}>{article.excerpt || "Belum ada ringkasan. Tambahkan deskripsi singkat agar pembaca tahu isi artikel."}</p>
                    <div className={styles.articleMeta}>{article.date} · {article.readTime}</div>
                  </div>
                  <div className={styles.articleCardFooter}>
                    <div style={{ display: "flex", gap: 5 }}>
                      <button type="button" className={`${styles.btnSecondary} ${styles.btnSm}`} disabled={index === 0} aria-label="Pindahkan artikel ke atas" onClick={() => {
                        setArticles((prev) => {
                          const next = [...prev];
                          [next[index - 1], next[index]] = [next[index], next[index - 1]];
                          return next;
                        });
                        markDirty();
                      }}>↑</button>
                      <button type="button" className={`${styles.btnSecondary} ${styles.btnSm}`} disabled={index === articles.length - 1} aria-label="Pindahkan artikel ke bawah" onClick={() => {
                        setArticles((prev) => {
                          const next = [...prev];
                          [next[index + 1], next[index]] = [next[index], next[index + 1]];
                          return next;
                        });
                        markDirty();
                      }}>↓</button>
                    </div>
                    <div className={styles.cardActions}>
                      <button type="button" className={`${styles.btnSecondary} ${styles.btnSm}`} onClick={() => setEditingIdx(index)}>Edit</button>
                      <button type="button" className={`${styles.btnSecondary} ${styles.btnSm}`} onClick={() => setPreviewArticle(article)}>Pratinjau</button>
                      <button type="button" className={`${styles.btnDanger} ${styles.btnSm}`} onClick={() => {
                        void requestConfirm({
                          title: `Hapus "${article.title}"?`,
                          message: "Artikel akan dihapus dari daftar Insights.",
                          confirmLabel: "Hapus",
                          destructive: true,
                        }).then((ok) => {
                          if (ok) {
                            setArticles((prev) => prev.filter((_, i) => i !== index));
                            markDirty();
                          }
                        });
                      }}>Hapus</button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {previewArticle && (
        <div className={styles.modalBackdrop} onClick={() => setPreviewArticle(null)}>
          <div className={`${styles.modalCard} ${styles.modalCardWide}`} onClick={(e) => e.stopPropagation()}>
            <div className={styles.cardHeader}>
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: "#c91a1f", textTransform: "uppercase" }}>
                  {previewArticle.category} · {previewArticle.date}
                </div>
                <h2 style={{ margin: "4px 0 0", fontSize: 22, fontWeight: 800 }}>{previewArticle.title}</h2>
              </div>
              <button type="button" className={styles.btnSecondary} onClick={() => setPreviewArticle(null)}>
                Tutup
              </button>
            </div>
            {previewArticle.coverImage && (
              <img
                src={previewArticle.coverImage}
                alt={previewArticle.title}
                style={{ width: "100%", maxHeight: 300, objectFit: "cover", borderRadius: 8, marginBottom: 16 }}
              />
            )}
            <p style={{ fontSize: 15, fontWeight: 500, color: "#3f3f46", marginBottom: 16 }}>{previewArticle.excerpt}</p>
            <div
              style={{ fontSize: 14, lineHeight: 1.75 }}
              dangerouslySetInnerHTML={{
                __html: previewArticle.contentHtml || `<p>${previewArticle.content}</p>`,
              }}
            />
          </div>
        </div>
      )}
    </AdminShell>
  );
}
