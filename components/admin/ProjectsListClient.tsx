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
    return projects.filter((p) => {
      if (q && !p.title.toLowerCase().includes(q) && !p.routeSlug.toLowerCase().includes(q)) return false;
      if (c && !p.client.toLowerCase().includes(c)) return false;
      if (yearFilter !== "all" && String(p.year) !== yearFilter) return false;
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      return true;
    });
  }, [projects, query, clientFilter, yearFilter, statusFilter]);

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

  return (
    <AdminShell
      title="Work / Portfolio"
      subtitle="Kelola seluruh studi kasus portofolio, media galeri, deck presentasi PDF, dan status publikasi."
      breadcrumbs={[{ label: "Work / Portfolio" }]}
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

      {/* Filter Bar */}
      <div className={styles.card}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 12 }}>
          <input
            className={styles.input}
            placeholder="Cari judul atau slug…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <input
            className={styles.input}
            placeholder="Filter klien…"
            value={clientFilter}
            onChange={(e) => setClientFilter(e.target.value)}
          />
          <select className={styles.select} value={yearFilter} onChange={(e) => setYearFilter(e.target.value)}>
            <option value="all">Semua Tahun</option>
            {years.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
          <select className={styles.select} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">Semua Status</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
            <option value="archived">Archived</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Proyek</th>
              <th>Klien</th>
              <th>Tahun</th>
              <th>Status</th>
              <th>Prioritas</th>
              <th style={{ textAlign: "right" }}>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} style={{ textAlign: "center", padding: 32, color: "#71717a" }}>
                  Memuat daftar proyek…
                </td>
              </tr>
            ) : projectLoadError ? (
              <tr>
                <td colSpan={6} style={{ textAlign: "center", padding: 32, color: "#a11" }}>
                  <div role="alert">Daftar proyek gagal dimuat: {projectLoadError}</div>
                  <button type="button" className={`${styles.btnSecondary} ${styles.btnSm}`} onClick={() => void loadProjects()} style={{ marginTop: 12 }}>
                    Coba lagi
                  </button>
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ textAlign: "center", padding: 32, color: "#71717a" }}>
                  Tidak ada proyek yang cocok dengan filter.
                </td>
              </tr>
            ) : (
              filtered.map((p) => (
                <tr key={p.id || p.routeSlug}>
                  <td>
                    <div style={{ fontWeight: 600 }}>{p.title}</div>
                    <div style={{ fontSize: 11, color: "#71717a" }}>/work/{p.routeSlug}</div>
                  </td>
                  <td>{p.client}</td>
                  <td>{p.year}</td>
                  <td>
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
                    {p.featured && (
                      <span className={styles.badge} style={{ marginLeft: 6, background: "#fef2f2", color: "#c91a1f" }}>
                        Featured
                      </span>
                    )}
                  </td>
                  <td>{p.priority ?? 0}</td>
                  <td style={{ textAlign: "right" }}>
                    <div style={{ display: "inline-flex", gap: 6, flexWrap: "wrap", justifyContent: "flex-end" }}>
                      <Link href={`/admin/projects/${p.id}`} className={`${styles.btnSecondary} ${styles.btnSm}`}>
                        Edit
                      </Link>
                      <button
                        type="button"
                        className={`${styles.btnSecondary} ${styles.btnSm}`}
                        onClick={() => void handleDuplicate(p)}
                        disabled={busy}
                      >
                        Duplikat
                      </button>
                      <Link
                        href={`/admin/preview/${p.id}`}
                        target="_blank"
                        className={`${styles.btnSecondary} ${styles.btnSm}`}
                      >
                        Preview ↗
                      </Link>
                      <button
                        type="button"
                        className={`${styles.btnDanger} ${styles.btnSm}`}
                        onClick={() => void handleDelete(p)}
                        disabled={busy}
                      >
                        Hapus
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
