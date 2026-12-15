"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { projects as legacyProjects } from "@/lib/projects";
import AdminShell from "./AdminShell";
import { useAdmin } from "./AdminContext";
import { api, triggerSiteRevalidate } from "./adminApi";
import { normalizeListResponse } from "@/lib/admin-data";
import type { AdminProject } from "./AdminDashboard";
import SeedSyncPanel from "./SeedSyncPanel";
import styles from "./AdminCms.module.css";

export default function ProjectsListClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { authenticated, csrfToken, notify, requestConfirm } = useAdmin();

  const [projects, setProjects] = useState<AdminProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [projectLoadError, setProjectLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showSync, setShowSync] = useState(searchParams.get("sync") === "1");

  const [query, setQuery] = useState(searchParams.get("q") || "");
  const [clientFilter, setClientFilter] = useState(searchParams.get("client") || "");
  const [yearFilter, setYearFilter] = useState(searchParams.get("year") || "all");
  const [statusFilter, setStatusFilter] = useState(searchParams.get("status") || "all");
  const [sortOrder, setSortOrder] = useState("year-desc");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  // Sync filters to URL so browser Back/Forward preserves them
  useEffect(() => {
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (clientFilter) params.set("client", clientFilter);
    if (yearFilter !== "all") params.set("year", yearFilter);
    if (statusFilter !== "all") params.set("status", statusFilter);
    if (showSync) params.set("sync", "1");
    const qs = params.toString();
    const target = qs ? `/admin/projects?${qs}` : "/admin/projects";
    window.history.replaceState(null, "", target);
  }, [query, clientFilter, yearFilter, statusFilter, showSync]);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api("admin/projects");
      setProjects(normalizeListResponse<AdminProject>(data, "projects"));
      setProjectLoadError(null);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Gagal memuat daftar proyek.";
      setProjects([]);
      setProjectLoadError(message);
      notify.error(message);
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    if (authenticated) void loadProjects();
  }, [authenticated, loadProjects]);

  const years = useMemo(
    () => Array.from(new Set(projects.map((p) => String(p.year)))).sort((a, b) => Number(b) - Number(a)),
    [projects],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const c = clientFilter.trim().toLowerCase();
    const matches = projects.filter((p) => {
      if (q && !p.title.toLowerCase().includes(q) && !(p.routeSlug || "").toLowerCase().includes(q)) return false;
      if (c && !p.client.toLowerCase().includes(c)) return false;
      if (yearFilter !== "all" && String(p.year) !== yearFilter) return false;
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      return true;
    });
    return matches.sort((a, b) => {
      if (sortOrder === "year-asc") return Number(a.year) - Number(b.year);
      if (sortOrder === "title") return a.title.localeCompare(b.title);
      return Number(b.year) - Number(a.year);
    });
  }, [projects, query, clientFilter, yearFilter, statusFilter, sortOrder]);

  async function handleImportMissing() {
    setBusy(true);
    try {
      const result = await api(
        "admin/projects/import",
        { method: "POST", body: JSON.stringify({ projects: legacyProjects }) },
        csrfToken,
      );
      await loadProjects();
      await triggerSiteRevalidate(["/", "/work"]);
      notify.success(`Import selesai: ${result?.imported ?? 0} proyek ditambahkan.`);
    } catch (err) {
      notify.error(err instanceof Error ? err.message : "Gagal mengimpor proyek.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDuplicate(project: AdminProject) {
    if (!project.id) return;
    setBusy(true);
    try {
      const full = await api(`admin/projects/${project.id}`);
      const suffix = `copy-${Date.now().toString().slice(-4)}`;
      const payload = {
        ...full,
        id: undefined,
        title: `${full.title} (Copy)`,
        slug: `${full.slug}-${suffix}`,
        routeSlug: `${full.routeSlug}-${suffix}`,
        status: "draft",
        featured: false,
      };
      const created = await api("admin/projects", { method: "POST", body: JSON.stringify(payload) }, csrfToken);
      notify.success(`Proyek "${project.title}" diduplikasi sebagai draft.`);
      if (created?.id) {
        router.push(`/admin/projects/${created.id}`);
      } else {
        await loadProjects();
      }
    } catch (err) {
      notify.error(err instanceof Error ? err.message : "Gagal menduplikasi proyek.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(project: AdminProject) {
    if (!project.id) return;
    const ok = await requestConfirm({
      title: `Hapus "${project.title}"?`,
      message: "Proyek akan diarsipkan dari database dan tidak lagi tampil di website publik.",
      confirmLabel: "Hapus Proyek",
      destructive: true,
    });
    if (!ok) return;
    setBusy(true);
    try {
      await api(`admin/projects/${project.id}`, { method: "DELETE" }, csrfToken);
      setProjects((prev) => prev.filter((p) => p.id !== project.id));
      await triggerSiteRevalidate(["/", "/work"]);
      notify.success(`Proyek "${project.title}" berhasil dihapus.`);
    } catch (err) {
      notify.error(err instanceof Error ? err.message : "Gagal menghapus proyek.");
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleStatus(project: AdminProject) {
    if (!project.id) return;
    const nextStatus = project.status === "published" ? "draft" : "published";
    if (nextStatus === "published" && !project.coverImage?.trim()) {
      notify.error("Cover wajib ditambahkan sebelum proyek dipublikasikan. Buka Edit, unggah media bertipe Cover, lalu terbitkan.");
      return;
    }
    setBusy(true);
    try {
      const full = await api(`admin/projects/${project.id}`);
      await api(
        `admin/projects/${project.id}`,
        { method: "PUT", body: JSON.stringify({ ...full, status: nextStatus }) },
        csrfToken,
      );
      setProjects((current) => current.map((item) => item.id === project.id ? { ...item, status: nextStatus } : item));
      await triggerSiteRevalidate(["/", "/work"]);
      notify.success(nextStatus === "published" ? "Proyek berhasil dipublikasikan." : "Proyek dipindahkan ke draft.");
    } catch (err) {
      notify.error(err instanceof Error ? err.message : "Gagal mengubah status publikasi proyek.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminShell
      title="Work / Portofolio"
      subtitle="Kelola seluruh studi kasus portofolio, media galeri, deck presentasi PDF, dan status publikasi."
      breadcrumbs={[{ label: "Work / Portofolio" }]}
      actions={
        <>
          <button type="button" className={styles.btnSecondary} onClick={() => setShowSync((v) => !v)}>
            {showSync ? "Tutup Seed Sync" : "Seed Sync"}
          </button>
          <button type="button" className={styles.btnSecondary} onClick={handleImportMissing} disabled={busy}>
            Import Missing Works
          </button>
          <Link href="/admin/projects/new" className={styles.btnPrimary}>
            + Proyek Baru
          </Link>
        </>
      }
    >
      {showSync && (
        <div className={styles.card}>
          <SeedSyncPanel
            projects={projects as any}
            csrfToken={csrfToken}
            api={api}
            requestConfirm={(opts) => {
              void requestConfirm({
                title: opts.title,
                message: opts.message,
                confirmLabel: opts.confirmLabel,
                destructive: opts.isDanger,
              }).then((ok) => {
                if (ok) opts.onConfirm();
              });
            }}
            onApplied={async () => {
              await loadProjects();
              await triggerSiteRevalidate(["/", "/work"]);
            }}
            onNotice={(msg) => notify.success(msg)}
            onError={(msg) => notify.error(msg)}
          />
        </div>
      )}

      <div className={styles.card}>
        <div className={styles.cardHeader}>
          <div>
            <h2 className={styles.cardTitle}>Daftar Proyek</h2>
            <p className={styles.cardDesc}>{filtered.length} dari {projects.length} proyek · Pilih kartu untuk mengelola detail.</p>
          </div>
          <div className={styles.viewToggle} aria-label="Tampilan proyek">
            <button type="button" className={viewMode === "grid" ? styles.viewToggleActive : ""} aria-pressed={viewMode === "grid"} onClick={() => setViewMode("grid")}>Grid</button>
            <button type="button" className={viewMode === "list" ? styles.viewToggleActive : ""} aria-pressed={viewMode === "list"} onClick={() => setViewMode("list")}>Daftar</button>
          </div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 12 }}>
          <input className={styles.input} placeholder="Cari proyek atau slug…" aria-label="Cari proyek atau slug" value={query} onChange={(e) => setQuery(e.target.value)} />
          <input className={styles.input} placeholder="Nama klien…" aria-label="Filter nama klien" value={clientFilter} onChange={(e) => setClientFilter(e.target.value)} />
          <select className={styles.select} aria-label="Filter tahun" value={yearFilter} onChange={(e) => setYearFilter(e.target.value)}>
            <option value="all">Semua Tahun</option>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          <select className={styles.select} aria-label="Filter status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">Semua Status</option>
            <option value="published">Tayang</option>
            <option value="draft">Draft</option>
            <option value="archived">Diarsipkan</option>
          </select>
          <select className={styles.select} aria-label="Urutkan proyek" value={sortOrder} onChange={(e) => setSortOrder(e.target.value)}>
            <option value="year-desc">Tahun terbaru</option>
            <option value="year-asc">Tahun terlama</option>
            <option value="title">Nama A–Z</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className={styles.emptyState}>Memuat daftar proyek…</div>
      ) : projectLoadError ? (
        <div className={styles.emptyState} role="alert">
          <h2 className={styles.emptyStateTitle}>Daftar proyek gagal dimuat</h2>
          <p>{projectLoadError}</p>
          <button type="button" className={styles.btnSecondary} onClick={() => void loadProjects()}>Coba lagi</button>
        </div>
      ) : filtered.length === 0 ? (
        <div className={styles.emptyState}>
          <h2 className={styles.emptyStateTitle}>{projects.length ? "Tidak ada proyek yang cocok" : "Belum ada proyek"}</h2>
          <p>{projects.length ? "Coba ubah kata pencarian atau filter." : "Tambahkan proyek agar karya Utero tampil di portofolio."}</p>
          {!projects.length && <Link href="/admin/projects/new" className={styles.btnPrimary}>Tambah Proyek Pertama</Link>}
        </div>
      ) : (
        <div className={viewMode === "grid" ? styles.projectGrid : styles.projectList}>
          {filtered.map((p) => (
            <article key={p.id || p.routeSlug} className={styles.projectCard}>
              <Link href={`/admin/projects/${p.id}`} className={styles.projectCoverLink} aria-label={`Kelola proyek ${p.title}`}>
                {p.coverImage ? <img className={styles.projectCover} src={p.coverImage} alt={p.title} loading="lazy" /> : <span className={`${styles.projectCover} ${styles.projectCoverPlaceholder}`}>Cover belum ditambahkan</span>}
              </Link>
              <div className={styles.projectCardBody}>
                <Link href={`/admin/projects/${p.id}`} className={styles.projectTitle}>{p.title}</Link>
                <div className={styles.projectMeta}>{p.client} · {p.year}</div>
                <p className={styles.projectCategory}>{p.category || "Kategori belum diatur"}</p>
              </div>
              <div className={styles.projectCardFooter}>
                <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
                  <span className={`${styles.badge} ${p.status === "published" ? styles.badgePublished : p.status === "draft" ? styles.badgeDraft : styles.badgeArchived}`}>
                    {p.status === "published" ? "Tayang" : p.status === "draft" ? "Draft" : "Diarsipkan"}
                  </span>
                  {p.featured && <span className={styles.badge} style={{ background: "#fef2f2", color: "#c91a1f" }}>Pilihan</span>}
                </div>
                <div className={styles.cardActions}>
                  <Link href={`/admin/projects/${p.id}`} className={`${styles.btnSecondary} ${styles.btnSm}`}>Edit</Link>
                  <button type="button" className={`${styles.btnSecondary} ${styles.btnSm}`} onClick={() => void handleToggleStatus(p)} disabled={busy}>
                    {p.status === "published" ? "Jadikan draft" : "Terbitkan"}
                  </button>
                  <Link href={`/admin/preview/${p.id}`} target="_blank" className={`${styles.btnSecondary} ${styles.btnSm}`}>Pratinjau</Link>
                  <button type="button" className={`${styles.btnSecondary} ${styles.btnSm}`} onClick={() => void handleDuplicate(p)} disabled={busy}>Duplikat</button>
                  <button type="button" className={`${styles.btnDanger} ${styles.btnSm}`} onClick={() => void handleDelete(p)} disabled={busy}>Hapus</button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </AdminShell>
  );
}
