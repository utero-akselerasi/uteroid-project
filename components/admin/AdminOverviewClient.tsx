"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import AdminShell from "./AdminShell";
import { useAdmin } from "./AdminContext";
import { api } from "./adminApi";
import { normalizeListResponse } from "@/lib/admin-data";
import type { Insight } from "@/lib/types";
import styles from "./AdminCms.module.css";

interface AdminProjectSummary {
  id: number;
  title: string;
  client: string;
  status: string;
  featured: boolean;
  year: number | string;
  coverImage?: string;
  category?: string;
  mediaCount?: number;
  routeSlug?: string;
}

interface AuditEntry {
  id?: number;
  action?: string;
  targetType?: string;
  targetId?: string;
  createdAt?: string;
  actor?: string;
}

interface AdminOverviewClientProps {
  insightsCount: number;
  insightsOrigin: "cms" | "local";
  publicArticles: Insight[];
}

const LEGACY_TAB_ROUTES: Record<string, string> = {
  projects: "/admin/projects",
  typography: "/admin/settings?section=appearance",
  banners: "/admin/pages/home",
  media: "/admin/services",
  studio: "/admin/pages/studio",
  insights: "/admin/insights",
  contacts: "/admin/pages/studio?section=contact",
  campaign: "/admin/pages/home?section=campaign",
  content: "/admin/translations",
  security: "/admin/security",
};

export default function AdminOverviewClient({ insightsCount, insightsOrigin, publicArticles }: AdminOverviewClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { settings, authenticated, notify } = useAdmin();

  const [projects, setProjects] = useState<AdminProjectSummary[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [projectLoadError, setProjectLoadError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState("");

  // Legacy ?tab=... compatibility redirect
  useEffect(() => {
    const tab = searchParams.get("tab");
    const project = searchParams.get("project");
    if (project) {
      router.replace(`/admin/projects/${encodeURIComponent(project)}`);
      return;
    }
    if (tab && LEGACY_TAB_ROUTES[tab]) {
      router.replace(LEGACY_TAB_ROUTES[tab]);
    }
  }, [searchParams, router]);

  useEffect(() => {
    if (!authenticated) return;
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const [projectResult, auditResult] = await Promise.allSettled([
          api("admin/projects"),
          api("admin/audit"),
        ]);
        if (!active) return;

        let projectError: string | null = null;
        if (projectResult.status === "fulfilled") {
          try {
            setProjects(normalizeListResponse<AdminProjectSummary>(projectResult.value, "projects"));
          } catch (error) {
            setProjects([]);
            projectError = error instanceof Error ? error.message : "Format respons proyek tidak valid.";
          }
        } else {
          setProjects([]);
          projectError = projectResult.reason instanceof Error ? projectResult.reason.message : "Gagal memuat proyek.";
        }
        setProjectLoadError(projectError);
        if (projectError) notify.error(projectError);

        const auditData = auditResult.status === "fulfilled" ? auditResult.value : null;
        setLoadError(auditResult.status === "rejected" ? "Aktivitas audit gagal dimuat." : "");
        const logs = Array.isArray(auditData?.logs)
          ? auditData.logs
          : Array.isArray(auditData)
            ? auditData
            : [];
        setAuditLogs(logs.slice(0, 8));
      } catch (err) {
        if (!active) return;
        const message = err instanceof Error ? err.message : "Gagal memuat ringkasan dashboard.";
        setLoadError(message);
        notify.error(message);
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [authenticated, notify]);

  const publishedProjects = projects.filter((p) => p.status === "published").length;
  const draftProjects = projects.filter((p) => p.status === "draft").length;
  const featuredProjects = projects.filter((p) => p.featured).length;
  const totalMediaCount = projects.reduce((sum, p) => sum + (p.mediaCount || 0), 0);

  return (
    <AdminShell
      title="Ringkasan Studio"
      subtitle="Lihat status konten dan temukan bagian website yang ingin Anda perbarui."
      breadcrumbs={[{ label: "Overview" }]}
      actions={
        <>
          <Link href="/admin/projects/new" className={styles.btnPrimary}>
            + Proyek Baru
          </Link>
          <Link href="/admin/insights" className={styles.btnSecondary}>
            Kelola Artikel
          </Link>
        </>
      }
    >
      {loadError && <div className={styles.emptyState} role="alert">{loadError} Muat ulang halaman untuk mencoba lagi.</div>}

      <div className={styles.statsGrid}>
        <div className={styles.statCard}>
          <div className={styles.statLabel}>Proyek Tayang</div>
          <div className={styles.statValue}>{loading ? "…" : projectLoadError ? "—" : publishedProjects}</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statLabel}>Proyek Draft</div>
          <div className={styles.statValue}>{loading ? "…" : projectLoadError ? "—" : draftProjects}</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statLabel}>Karya Pilihan</div>
          <div className={styles.statValue}>{loading ? "…" : projectLoadError ? "—" : featuredProjects}</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statLabel}>Artikel Tayang · {insightsOrigin === "cms" ? "CMS API" : "Fallback Lokal"}</div>
          <div className={styles.statValue}>{insightsCount}</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statLabel}>Media Proyek</div>
          <div className={styles.statValue}>{loading ? "…" : projectLoadError ? "—" : totalMediaCount}</div>
        </div>
      </div>
      {projectLoadError && (
        <div className={styles.card} role="alert" style={{ marginTop: 16, color: "#a11" }}>
          Data proyek gagal dimuat: {projectLoadError}. Statistik proyek ditandai “—” agar tidak terlihat seperti data kosong.
        </div>
      )}

      <div className={styles.grid2}>
        {/* Quick Actions */}
        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <div>
              <h2 className={styles.cardTitle}>Kelola Website</h2>
              <p className={styles.cardDesc}>Pilih bagian website yang ingin Anda perbarui.</p>
            </div>
          </div>
          <div className={styles.quickActionGrid}>
            {[
              { href: "/admin/projects", title: "Work / Portofolio", description: "Kelola studi kasus dan proyek." },
              { href: "/admin/insights", title: "Artikel & Insights", description: "Tulis dan publikasikan artikel." },
              { href: "/admin/media", title: "Perpustakaan Media", description: "Cari gambar, video, dan dokumen." },
              { href: "/admin/pages/home", title: "Beranda", description: "Perbarui konten halaman utama." },
              { href: "/admin/services", title: "Layanan", description: "Atur layanan yang ditawarkan." },
              { href: "/admin/settings", title: "Brand & Pengaturan", description: "Kelola tampilan dan informasi studio." },
            ].map((item, index) => (
              <Link key={item.href} href={item.href} className={styles.quickAction}>
                <span className={styles.quickActionIndex}>0{index + 1}</span>
                <span className={styles.quickActionTitle}>{item.title}</span>
                <span className={styles.quickActionDesc}>{item.description}</span>
                <span className={styles.quickActionArrow} aria-hidden="true">↗</span>
              </Link>
            ))}
          </div>
        </div>

        {/* System & Sync Status */}
        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <div>
              <h2 className={styles.cardTitle}>Status Konfigurasi Aktif</h2>
              <p className={styles.cardDesc}>Ringkasan pengaturan yang sedang aktif di website publik.</p>
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10, fontSize: 13 }}>
            <div style={{ display: "flex", justifyContent: "space-between", paddingBottom: 8, borderBottom: "1px solid #f4f4f5" }}>
              <span style={{ color: "#71717a" }}>Jenis huruf</span>
              <span style={{ fontWeight: 600 }}>{settings.typography?.typeface || "Default"}</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", paddingBottom: 8, borderBottom: "1px solid #f4f4f5" }}>
              <span style={{ color: "#71717a" }}>Warna utama</span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontWeight: 600 }}>
                <span
                  style={{
                    width: 14,
                    height: 14,
                    borderRadius: 3,
                    background: settings.appearance?.primaryColor || "#e31e24",
                    border: "1px solid rgba(0,0,0,0.15)",
                  }}
                />
                {settings.appearance?.primaryColor || "#e31e24"}
              </span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", paddingBottom: 8, borderBottom: "1px solid #f4f4f5" }}>
              <span style={{ color: "#71717a" }}>Tampilan beranda</span>
              <span style={{ fontWeight: 600, textTransform: "capitalize" }}>{settings.homepage?.mode || "random"}</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "#71717a" }}>Kontak WhatsApp</span>
              <span style={{ fontWeight: 600 }}>{settings.contacts?.whatsappAdmins?.length || 5} Aktif</span>
            </div>
          </div>
        </div>
      </div>

      {/* Recent content and activity */}
      <div className={styles.grid2}>
                <div className={styles.card}>
          <div className={styles.cardHeader}>
            <div>
              <h2 className={styles.cardTitle}>Insights Terbaru</h2>
              <p className={styles.cardDesc}>{insightsCount} artikel publik dari {insightsOrigin === "cms" ? "CMS Artikel API" : "fallback lokal"}.</p>
            </div>
            <Link href="/admin/insights" className={`${styles.btnSecondary} ${styles.btnSm}`}>Kelola Artikel</Link>
          </div>
          {publicArticles.length === 0 ? (
            <p style={{ fontSize: 13, color: "#71717a" }}>Belum ada artikel publik.</p>
          ) : (
            <div className={styles.recentProjectList}>
              {publicArticles.map((article) => (
                <Link key={article.slug} href={`/insights/${encodeURIComponent(article.slug)}`} className={styles.recentProject}>
                  {article.coverImage ? <img src={article.coverImage} alt="" loading="lazy" /> : <span className={styles.recentProjectPlaceholder} aria-hidden="true">A</span>}
                  <span className={styles.recentProjectInfo}>
                    <span className={styles.recentProjectTitle}>{article.title}</span>
                    <span className={styles.recentProjectMeta}>{article.category} · {article.date}</span>
                    <span className={styles.recentProjectMeta}>{article.excerpt || "Ringkasan belum ditambahkan."}</span>
                  </span>
                  <span className={`${styles.badge} ${styles.badgePublished}`}>Tayang</span>
                </Link>
              ))}
            </div>
          )}
        </div>

<div className={styles.card}>
          <div className={styles.cardHeader}>
            <div>
              <h2 className={styles.cardTitle}>Proyek Terbaru</h2>
              <p className={styles.cardDesc}>Pilih karya untuk mengedit gambar, detail, dan publikasi.</p>
            </div>
            <Link href="/admin/projects" className={`${styles.btnSecondary} ${styles.btnSm}`}>
              Lihat Semua
            </Link>
          </div>
          {loading ? (
            <p style={{ fontSize: 13, color: "#71717a" }}>Memuat proyek…</p>
          ) : projectLoadError ? (
            <p role="alert" style={{ fontSize: 13, color: "#a11" }}>Daftar proyek tidak tersedia karena gagal dimuat.</p>
          ) : projects.length === 0 ? (
            <p style={{ fontSize: 13, color: "#71717a" }}>Belum ada proyek di database.</p>
          ) : (
            <div className={styles.recentProjectList}>
              {projects.slice(0, 6).map((p) => (
                <Link key={p.id} href={`/admin/projects/${p.id}`} className={styles.recentProject}>
                  {p.coverImage ? <img src={p.coverImage} alt="" loading="lazy" /> : <span className={styles.recentProjectPlaceholder} aria-hidden="true">U</span>}
                  <span className={styles.recentProjectInfo}>
                    <span className={styles.recentProjectTitle}>{p.title}</span>
                    <span className={styles.recentProjectMeta}>{p.client} · {p.year}</span>
                    <span className={styles.recentProjectMeta}>{p.category || "Kategori belum diatur"}</span>
                  </span>
                  <span
                    className={`${styles.badge} ${
                      p.status === "published"
                        ? styles.badgePublished
                        : p.status === "draft"
                          ? styles.badgeDraft
                          : styles.badgeArchived
                    }`}
                  >
                    {p.status}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <div>
              <h2 className={styles.cardTitle}>Aktivitas Terbaru</h2>
              <p className={styles.cardDesc}>Log perubahan terakhir di sistem backend.</p>
            </div>
            <Link href="/admin/security" className={`${styles.btnSecondary} ${styles.btnSm}`}>
              Audit Lengkap
            </Link>
          </div>
          {auditLogs.length === 0 ? (
            <p style={{ fontSize: 13, color: "#71717a" }}>Belum ada catatan aktivitas.</p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {auditLogs.map((log, i) => (
                <div
                  key={log.id || i}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 10,
                    fontSize: 12,
                    paddingBottom: 8,
                    borderBottom: "1px solid #f4f4f5",
                  }}
                >
                  <div>
                    <span style={{ fontWeight: 600 }}>{log.action || "update"}</span>{" "}
                    <span style={{ color: "#71717a" }}>
                      {log.targetType} {log.targetId ? `#${log.targetId}` : ""}
                    </span>
                  </div>
                  <span style={{ color: "#8a8a93", fontSize: 11, whiteSpace: "nowrap" }}>
                    {log.createdAt ? new Date(log.createdAt).toLocaleDateString() : ""}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AdminShell>
  );
}
