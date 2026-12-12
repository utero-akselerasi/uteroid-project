"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import AdminShell from "./AdminShell";
import { useAdmin } from "./AdminContext";
import { api } from "./adminApi";
import { normalizeListResponse } from "@/lib/admin-data";
import styles from "./AdminCms.module.css";

interface AdminProjectSummary {
  id: number;
  title: string;
  client: string;
  status: string;
  featured: boolean;
  year: number;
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

export default function AdminOverviewClient({ insightsCount, insightsOrigin }: AdminOverviewClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { settings, authenticated, settingsLoading } = useAdmin();

  const [projects, setProjects] = useState<AdminProjectSummary[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [projectLoadError, setProjectLoadError] = useState<string | null>(null);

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
        if (projectResult.status === "fulfilled") {
          try {
            setProjects(normalizeListResponse<AdminProjectSummary>(projectResult.value, "projects"));
            setProjectLoadError(null);
          } catch (error) {
            setProjects([]);
            setProjectLoadError(error instanceof Error ? error.message : "Format respons proyek tidak valid.");
          }
        } else {
          setProjects([]);
          setProjectLoadError(projectResult.reason instanceof Error ? projectResult.reason.message : "Gagal memuat proyek.");
        }
        const auditData = auditResult.status === "fulfilled" ? auditResult.value : null;
        const logs = Array.isArray(auditData?.logs)
          ? auditData.logs
          : Array.isArray(auditData)
            ? auditData
            : [];
        setAuditLogs(logs.slice(0, 8));
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [authenticated]);

  const publishedProjects = projects.filter((p) => p.status === "published").length;
  const draftProjects = projects.filter((p) => p.status === "draft").length;
  const featuredProjects = projects.filter((p) => p.featured).length;
  const totalMediaCount = projects.reduce((sum, p) => sum + (p.mediaCount || 0), 0);

  return (
    <AdminShell
      title="Studio Overview"
      subtitle="Pusat kendali konten, desain global, portofolio, dan publikasi website Utero Indonesia."
      breadcrumbs={[{ label: "Overview" }]}
      actions={
        <>
          <Link href="/admin/projects/new" className={styles.btnPrimary}>
            + Proyek Baru
          </Link>
          <Link href="/admin/insights" className={styles.btnSecondary}>
            Kelola Insights
          </Link>
        </>
      }
    >
      {/* Stats Row */}
      <div className={styles.statsGrid}>
        <div className={styles.statCard}>
          <div className={styles.statLabel}>Published Projects</div>
          <div className={styles.statValue}>{loading ? "…" : projectLoadError ? "—" : publishedProjects}</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statLabel}>Draft Projects</div>
          <div className={styles.statValue}>{loading ? "…" : projectLoadError ? "—" : draftProjects}</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statLabel}>Featured Work</div>
          <div className={styles.statValue}>{loading ? "…" : projectLoadError ? "—" : featuredProjects}</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statLabel}>Insights Articles · {insightsOrigin === "cms" ? "CMS API" : "Fallback Lokal"}</div>
          <div className={styles.statValue}>{settingsLoading ? "…" : insightsCount}</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statLabel}>Project Media Assets</div>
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
              <h2 className={styles.cardTitle}>Quick Actions</h2>
              <p className={styles.cardDesc}>Akses cepat ke area pengelolaan konten utama.</p>
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 10 }}>
            <Link href="/admin/pages/home" className={styles.btnSecondary}>
              Homepage &amp; Builder
            </Link>
            <Link href="/admin/settings" className={styles.btnSecondary}>
              Branding &amp; Warna
            </Link>
            <Link href="/admin/media" className={styles.btnSecondary}>
              Media Library
            </Link>
            <Link href="/admin/services" className={styles.btnSecondary}>
              Kelola Services
            </Link>
            <Link href="/admin/pages/studio" className={styles.btnSecondary}>
              Studio &amp; Kontak
            </Link>
            <Link href="/admin/translations" className={styles.btnSecondary}>
              Translations &amp; SEO
            </Link>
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
              <span style={{ color: "#71717a" }}>Typeface Aktif</span>
              <span style={{ fontWeight: 600 }}>{settings.typography?.typeface || "Default"}</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", paddingBottom: 8, borderBottom: "1px solid #f4f4f5" }}>
              <span style={{ color: "#71717a" }}>Primary Brand Color</span>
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
              <span style={{ color: "#71717a" }}>Homepage Mode</span>
              <span style={{ fontWeight: 600, textTransform: "capitalize" }}>{settings.homepage?.mode || "random"}</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "#71717a" }}>WhatsApp Admins</span>
              <span style={{ fontWeight: 600 }}>{settings.contacts?.whatsappAdmins?.length || 5} Aktif</span>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Projects & Audit Logs */}
      <div className={styles.grid2}>
        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <div>
              <h2 className={styles.cardTitle}>Proyek Terbaru</h2>
              <p className={styles.cardDesc}>Klik untuk mengedit detail, media, atau status publikasi.</p>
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
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {projects.slice(0, 6).map((p) => (
                <Link
                  key={p.id}
                  href={`/admin/projects/${p.id}`}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "10px 12px",
                    border: "1px solid #ececef",
                    borderRadius: 6,
                    textDecoration: "none",
                    color: "inherit",
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 13 }}>{p.title}</div>
                    <div style={{ fontSize: 11, color: "#71717a" }}>
                      {p.client} · {p.year}
                    </div>
                  </div>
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
