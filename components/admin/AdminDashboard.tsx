"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { projects as legacyProjects } from "@/lib/projects";
import type { Project } from "@/lib/types";
import {
  defaultSiteSettings,
  AVAILABLE_TYPEFACES,
  type SiteSettings,
  type BannerSlide,
  type InsightArticleConfig,
  type StudioConfig,
  type InsightsConfig,
} from "@/lib/siteSettings";
import CampaignManager from "./CampaignManager";
import ContentOverridesPanel from "./ContentOverridesPanel";
import { api, uploadMediaFile } from "./adminApi";
import SeedSyncPanel from "./SeedSyncPanel";
import styles from "./AdminDashboard.module.css";

type Status = "draft" | "published" | "archived";
export type AdminProject = Project & { id?: number; status: Status; publishedAt?: string; createdAt?: string; updatedAt?: string };
type SessionResponse = { authenticated: boolean; csrfToken: string };
export type MediaItem = { id: number; mediaType: string; url: string; filename: string; altText?: string; width?: number; height?: number; sortOrder: number };
type AdminTab = "projects" | "typography" | "banners" | "media" | "studio" | "insights" | "contacts" | "campaign" | "content" | "security";

const ADMIN_TABS: AdminTab[] = ["projects", "typography", "banners", "media", "studio", "insights", "contacts", "campaign", "content", "security"];

interface AdminNavState {
  tab: AdminTab;
  project: string | null; // "new" | project id | null
  sync: boolean;
}

function parseAdminUrl(): AdminNavState {
  if (typeof window === "undefined") return { tab: "projects", project: null, sync: false };
  const params = new URLSearchParams(window.location.search);
  const tabParam = params.get("tab") as AdminTab | null;
  const tab = tabParam && ADMIN_TABS.includes(tabParam) ? tabParam : "projects";
  const project = params.get("project");
  return { tab, project, sync: params.get("sync") === "1" };
}

function buildAdminUrl(state: AdminNavState): string {
  const params = new URLSearchParams();
  if (state.tab !== "projects") params.set("tab", state.tab);
  if (state.project) params.set("project", state.project);
  if (state.sync) params.set("sync", "1");
  const query = params.toString();
  return query ? `/admin?${query}` : "/admin";
}

const disciplines = ["identity", "packaging", "signage", "campaign", "print", "digital", "exhibition", "indoor", "outdoor"] as const;
const industries = ["fnb", "corporate", "government", "education", "property", "retail", "arts", "event", "services", "products"] as const;

function slugify(text: string): string {
  return (text || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);
}

export const emptyProject = (): AdminProject => ({
  slug: "",
  routeSlug: "",
  title: "",
  client: "",
  year: new Date().getFullYear().toString(),
  category: "",
  industry: "services",
  disciplines: ["identity"],
  shortDescription: "",
  description: "",
  coverImage: "",
  featured: false,
  homepageVisible: true,
  priority: 0,
  tags: [],
  galleryImages: [],
  video: { type: "youtube", src: "", poster: "" },
  details: { scope: [], challenge: "", solution: "" },
  status: "draft",
});

export default function AdminDashboard() {
  const [session, setSession] = useState<SessionResponse | null>(null);
  const [checking, setChecking] = useState(true);
  const [activeTab, setActiveTab] = useState<AdminTab>("projects");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const dashboardRef = useRef<HTMLDivElement>(null);
  const [projects, setProjects] = useState<AdminProject[]>([]);
  const [editing, setEditing] = useState<AdminProject | null>(null);
  const [projectQuery, setProjectQuery] = useState("");
  const [clientQuery, setClientQuery] = useState("");
  const [yearFilter, setYearFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [seedSyncOpen, setSeedSyncOpen] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [urlReady, setUrlReady] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    confirmLabel?: string;
    cancelLabel?: string;
    isDanger?: boolean;
    onConfirm: () => void;
    onCancel?: () => void;
  } | null>(null);

  const requestConfirm = (options: {
    title: string;
    message: string;
    confirmLabel?: string;
    cancelLabel?: string;
    isDanger?: boolean;
    onConfirm: () => void;
    onCancel?: () => void;
  }) => {
    setConfirmDialog({
      isOpen: true,
      ...options,
    });
  };

  const closeConfirm = () => {
    setConfirmDialog(null);
  };

  // Site Settings State
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(defaultSiteSettings);
  const [selectedTypeface, setSelectedTypeface] = useState<string>("'Helvetica Neue', Arial, sans-serif");

  async function loadProjects() {
    try {
      const data = await api("admin/projects");
      setProjects(data);
    } catch {
      // Projects optional if backend offline
    }
  }

  async function loadSiteSettings() {
    try {
      const data = await api("admin/settings");
      if (data && typeof data === "object") {
        // Go stores each top-level settings key as a row; tolerate a legacy
        // nested "site_settings" row by flattening it underneath.
        const flat = { ...(data.site_settings && typeof data.site_settings === "object" ? data.site_settings : {}), ...data } as Record<string, any>;
        delete flat.site_settings;
        const merged: SiteSettings = { ...defaultSiteSettings, ...flat } as SiteSettings;
        setSiteSettings(merged);
        if (merged.typography?.typeface) {
          setSelectedTypeface(merged.typography.typeface);
        }
      }
    } catch (err) {
      console.warn("Could not load site settings:", err);
    }
  }

  useEffect(() => {
    api("admin/auth/session")
      .then((data) => {
        setSession(data);
        loadSiteSettings();
        return loadProjects();
      })
      .catch(() => setSession(null))
      .finally(() => setChecking(false));
  }, []);

  useEffect(() => {
    if (session && editing?.id) {
      api(`admin/projects/${editing.id}/media`)
        .then(setMedia)
        .catch(() => setMedia([]));
    } else {
      setMedia([]);
    }
  }, [session, editing?.id]);

  // ─── URL-driven navigation state ────────────────────────────────
  // The admin is a single page; tab / open project / sync panel live in
  // the query string so refresh, pasted links and Back/Forward all work.
  const editingKey = editing ? (editing.id ? String(editing.id) : "new") : null;
  const navRef = useRef({ tab: activeTab, project: editingKey, sync: seedSyncOpen });
  navRef.current = { tab: activeTab, project: editingKey, sync: seedSyncOpen };

  function openProjectByKey(projectKey: string | null) {
    setDirty(false);
    if (!projectKey) {
      setEditing(null);
      return;
    }
    if (projectKey === "new") {
      setEditing(emptyProject());
      return;
    }
    const id = Number(projectKey);
    if (!Number.isFinite(id)) {
      setEditing(null);
      return;
    }
    api(`admin/projects/${id}`)
      .then((project) => setEditing(project))
      .catch(() => setEditing(null));
  }

  function applyNavState(state: AdminNavState, mode: "push" | "replace" | "none") {
    const url = buildAdminUrl(state);
    if (mode === "push") history.pushState({}, "", url);
    else if (mode === "replace") history.replaceState({}, "", url);
    setActiveTab(state.tab);
    setSeedSyncOpen(state.sync);
    openProjectByKey(state.project);
  }

  function requestNav(state: AdminNavState) {
    const go = () => applyNavState(state, "push");
    if (dirty) {
      requestConfirm({
        title: "Perubahan Belum Disimpan",
        message: "Editor proyek memiliki perubahan yang belum disimpan. Tinggalkan tanpa menyimpan?",
        confirmLabel: "Ya, Tinggalkan",
        cancelLabel: "Kembali",
        isDanger: true,
        onConfirm: () => {
          closeConfirm();
          setDirty(false);
          go();
        },
      });
    } else {
      go();
    }
  }

  function goTab(tab: AdminTab) {
    requestNav({ tab, project: null, sync: seedSyncOpen });
  }

  function goNewProject() {
    requestNav({ tab: "projects", project: "new", sync: seedSyncOpen });
  }

  function goProject(project: AdminProject) {
    requestNav({ tab: "projects", project: project.id ? String(project.id) : "new", sync: seedSyncOpen });
  }

  function closeEditor() {
    requestNav({ tab: "projects", project: null, sync: seedSyncOpen });
  }

  // Restore view from URL once the session is known (refresh / pasted link)
  useEffect(() => {
    if (!session || urlReady) return;
    applyNavState(parseAdminUrl(), "none");
    setUrlReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);

  // Keep the URL in sync with state (e.g. new project gains an id after save)
  useEffect(() => {
    if (!session || !urlReady) return;
    const url = buildAdminUrl({ tab: activeTab, project: editingKey, sync: seedSyncOpen });
    if (url !== window.location.pathname + window.location.search) {
      history.replaceState({}, "", url);
    }
  }, [session, urlReady, activeTab, editingKey, seedSyncOpen]);

  // Back/Forward within the admin
  useEffect(() => {
    const onPopState = () => {
      const target = parseAdminUrl();
      const apply = () => {
        setActiveTab(target.tab);
        setSeedSyncOpen(target.sync);
        openProjectByKey(target.project);
      };
      if (dirty) {
        const current = navRef.current;
        requestConfirm({
          title: "Perubahan Belum Disimpan",
          message: "Editor proyek memiliki perubahan yang belum disimpan. Tinggalkan tanpa menyimpan?",
          confirmLabel: "Ya, Tinggalkan",
          cancelLabel: "Kembali",
          isDanger: true,
          onConfirm: () => {
            closeConfirm();
            setDirty(false);
            apply();
          },
          onCancel: () => {
            // Stay on the editor: re-push the entry we were on so the
            // address bar matches the state that was never left.
            history.pushState({}, "", buildAdminUrl({ tab: current.tab, project: current.project, sync: current.sync }));
          },
        });
      } else {
        apply();
      }
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dirty]);

  // Warn on tab close / reload while the project editor is dirty
  useEffect(() => {
    if (!dirty) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  const years = useMemo(
    () => [...new Set(projects.map((project) => project.year).filter(Boolean))].sort((a, b) => b.localeCompare(a)),
    [projects]
  );

  const filtered = useMemo(
    () =>
      projects.filter((project) => {
        const projectText = `${project.title} ${project.routeSlug}`.toLowerCase();
        const clientText = project.client.toLowerCase();
        return (
          projectText.includes(projectQuery.toLowerCase()) &&
          clientText.includes(clientQuery.toLowerCase()) &&
          (yearFilter === "all" || project.year === yearFilter) &&
          (statusFilter === "all" || project.status === statusFilter)
        );
      }),
    [projects, projectQuery, clientQuery, yearFilter, statusFilter]
  );

  const stats = useMemo(
    () => ({
      total: projects.length,
      published: projects.filter((item) => item.status === "published").length,
      draft: projects.filter((item) => item.status === "draft").length,
      archived: projects.filter((item) => item.status === "archived").length,
      featured: projects.filter((item) => item.featured).length,
    }),
    [projects]
  );

  const legacyMissing = useMemo(() => {
    const known = new Set<string>();
    projects.forEach((project) => {
      known.add(project.slug);
      known.add(project.routeSlug);
    });
    return legacyProjects.filter((project) => !known.has(project.slug) && !known.has(project.routeSlug));
  }, [projects]);

  async function login(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      const data = await api("admin/auth/login", {
        method: "POST",
        body: JSON.stringify({
          username: form.get("username"),
          password: form.get("password"),
          totpCode: form.get("totpCode"),
        }),
      });
      setSession(data);
      resetNav();
      await loadProjects();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Login gagal");
    } finally {
      setBusy(false);
    }
  }

  function resetNav() {
    setActiveTab("projects");
    setEditing(null);
    setDirty(false);
    setSeedSyncOpen(false);
    setUrlReady(false);
    history.replaceState({}, "", "/admin");
  }

  async function logout() {
    if (!session) return;
    await api("admin/auth/logout", { method: "POST" }, session.csrfToken);
    setSession(null);
    setProjects([]);
    resetNav();
  }

  async function changePassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) return;
    const form = new FormData(event.currentTarget);
    const next = String(form.get("newPassword") || "");
    if (next !== form.get("confirmation")) {
      setError("Konfirmasi password tidak sama.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api(
        "admin/auth/change-password",
        {
          method: "POST",
          body: JSON.stringify({
            currentPassword: form.get("currentPassword"),
            newPassword: next,
          }),
        },
        session.csrfToken
      );
      setSession(null);
      setNotice("");
      resetNav();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Password gagal diubah");
    } finally {
      setBusy(false);
    }
  }

  async function importLegacy() {
    if (!session || legacyMissing.length === 0) return;
    const count = legacyMissing.length;
    requestConfirm({
      title: "Import Missing Works",
      message: `Import ${count} portofolio bawaan Utero yang belum ada di database studio?`,
      confirmLabel: `Import ${count} Works`,
      isDanger: false,
      onConfirm: async () => {
        closeConfirm();
        setBusy(true);
        setError("");
        try {
          const payload = legacyMissing.map((project) => ({ ...project, status: "published" }));
          const result = await api("admin/projects/import", { method: "POST", body: JSON.stringify(payload) }, session.csrfToken);
          setNotice(`${result.imported} proyek berhasil diimpor.`);
          await loadProjects();
        } catch (caught) {
          setError(caught instanceof Error ? caught.message : "Impor gagal");
        } finally {
          setBusy(false);
        }
      },
    });
  }

  async function saveProject(project: AdminProject) {
    if (!session) return;
    const title = (project.title || "").trim();
    const client = (project.client || "").trim();
    if (!title) {
      setError("Judul proyek wajib diisi.");
      return;
    }
    if (!client) {
      setError("Nama client wajib diisi.");
      return;
    }
    const autoSlug = slugify(title) || "proyek-" + Date.now();
    const cleanSlug = slugify(project.slug) || autoSlug;
    const cleanRouteSlug = slugify(project.routeSlug) || cleanSlug;

    // Auto-assign priority only when a new project leaves it unset
    let priority = project.priority || 0;
    if (!project.id && priority <= 0) {
      const maxPriority = projects.reduce((max, p) => Math.max(max, p.priority || 0), 0);
      priority = maxPriority + 1;
    }

    const cleanProject: AdminProject = {
      ...project,
      title,
      client,
      slug: cleanSlug,
      routeSlug: cleanRouteSlug,
      priority,
    };

    setBusy(true);
    setError("");
    setNotice("");
    try {
      const path = cleanProject.id ? `admin/projects/${cleanProject.id}` : "admin/projects";
      const result = await api(path, { method: cleanProject.id ? "PUT" : "POST", body: JSON.stringify(cleanProject) }, session.csrfToken);
      setNotice("Proyek tersimpan.");
      const saved: AdminProject =
        result && typeof result === "object" && !Array.isArray(result) && result.id
          ? {
              ...emptyProject(),
              ...result,
              disciplines: Array.isArray(result.disciplines) && result.disciplines.length > 0 ? result.disciplines : cleanProject.disciplines || ["identity"],
            }
          : {
              ...cleanProject,
              id: cleanProject.id || (result && typeof result === "object" && !Array.isArray(result) && result.id ? result.id : Date.now()),
              disciplines: Array.isArray(cleanProject.disciplines) && cleanProject.disciplines.length > 0 ? cleanProject.disciplines : ["identity"],
            };
      setEditing(saved);
      setDirty(false);
      await loadProjects();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Penyimpanan gagal");
    } finally {
      setBusy(false);
    }
  }

  async function removeProject(project: AdminProject) {
    if (!session || !project.id) return;
    const label = project.title ? `"${project.title}"` : "draft proyek tanpa judul ini";
    requestConfirm({
      title: "Hapus Proyek",
      message: `Apakah Anda yakin ingin menghapus proyek ${label} dari dashboard? Data proyek dan tautannya akan dihapus secara permanen.`,
      confirmLabel: "Hapus Proyek",
      isDanger: true,
      onConfirm: async () => {
        closeConfirm();
        try {
          await api(`admin/projects/${project.id}`, { method: "DELETE" }, session.csrfToken);
          setEditing(null);
          setDirty(false);
          await loadProjects();
          setNotice(`Proyek ${label} berhasil dihapus.`);
        } catch (caught) {
          setError(caught instanceof Error ? caught.message : "Gagal menghapus proyek");
        }
      },
    });
  }

  async function upload(project: AdminProject, mediaType: string, files: File[]) {
    if (!session || !project.id || files.length === 0) return;
    setBusy(true);
    setError("");
    setNotice("");
    let uploaded = 0;
    try {
      for (const file of files) {
        const form = new FormData();
        form.set("file", file);
        form.set("mediaType", mediaType);
        form.set("altText", project.title);
        try {
          const result = await api(`admin/projects/${project.id}/media`, { method: "POST", body: form }, session.csrfToken);
          if (!result?.id || !result?.url) throw new Error("Server tidak mengembalikan URL media.");
          uploaded++;
          setMedia((current) => {
            const sameType = current.filter((item) => item.mediaType === mediaType);
            const sortOrder = sameType.reduce((highest, item) => Math.max(highest, item.sortOrder), 0) + 1;
            return [...current, {
              id: result.id,
              mediaType,
              url: result.url,
              filename: file.name,
              altText: project.title,
              width: result.width,
              height: result.height,
              sortOrder,
            }];
          });
          if (mediaType === "cover") {
            setEditing((current) => {
              if (!current || current.id !== project.id) return current;
              return { ...current, coverImage: result.url, heroImage: result.url };
            });
          }
        } catch (caught) {
          const reason = caught instanceof Error ? caught.message : "Upload gagal";
          setError(`${file.name}: ${reason}. ${uploaded} dari ${files.length} file berhasil diunggah.`);
          break;
        }
      }
      if (uploaded > 0) {
        const [updatedProject, updatedMedia] = await Promise.all([
          api(`admin/projects/${project.id}`),
          api(`admin/projects/${project.id}/media`),
        ]);
        setEditing(updatedProject);
        setMedia(updatedMedia);
        await loadProjects();
        if (uploaded === files.length) setNotice(`${uploaded} media berhasil diunggah.`);
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Daftar media gagal diperbarui");
    } finally {
      setBusy(false);
    }
  }

  async function deleteMedia(project: AdminProject, item: MediaItem) {
    if (!session || !project.id) return;
    if (project.status === "published" && item.mediaType === "cover" && item.url === project.coverImage) {
      setError("Cover aktif proyek tayang tidak bisa dihapus. Unggah cover pengganti dulu, lalu hapus cover lama.");
      return;
    }
    requestConfirm({
      title: "Hapus File Media",
      message: `Apakah Anda yakin ingin menghapus file "${item.filename}" (${item.mediaType})? Tindakan ini tidak dapat dibatalkan.`,
      confirmLabel: "Hapus File",
      isDanger: true,
      onConfirm: async () => {
        closeConfirm();
        try {
          await api(`admin/projects/${project.id}/media/${item.id}`, { method: "DELETE" }, session.csrfToken);
          setMedia(await api(`admin/projects/${project.id}/media`));
          setEditing(await api(`admin/projects/${project.id}`));
          await loadProjects();
          setNotice(`File "${item.filename}" berhasil dihapus.`);
        } catch (caught) {
          try {
            setMedia(await api(`admin/projects/${project.id}/media`));
            await loadProjects();
          } catch {
            // Keep the original delete error visible when refresh also fails.
          }
          setError(caught instanceof Error ? caught.message : "Gagal menghapus media");
        }
      },
    });
  }

  async function reorderMedia(project: AdminProject, item: MediaItem, targetIndex: number) {
    if (!session || !project.id || busy) return;
    const same = media.filter((value) => value.mediaType === item.mediaType).sort((first, second) => first.sortOrder - second.sortOrder);
    const sourceIndex = same.findIndex((value) => value.id === item.id);
    if (sourceIndex < 0 || targetIndex < 0 || targetIndex >= same.length || targetIndex === sourceIndex) return;
    const [moved] = same.splice(sourceIndex, 1);
    same.splice(targetIndex, 0, moved);
    const saveOrder = (items: MediaItem[]) => api(`admin/projects/${project.id}/media/order`, { method: "PUT", body: JSON.stringify({ ids: items.map((value) => value.id) }) }, session.csrfToken);
    setBusy(true);
    setError("");
    try {
      try {
        await saveOrder(same);
      } catch (caught) {
        if (!(caught instanceof Error) || (caught as Error & { status?: number }).status !== 409) throw caught;
        const latest: MediaItem[] = await api(`admin/projects/${project.id}/media`);
        const fresh = latest.filter((value) => value.mediaType === item.mediaType).sort((first, second) => first.sortOrder - second.sortOrder);
        const freshSourceIndex = fresh.findIndex((value) => value.id === item.id);
        if (freshSourceIndex < 0) throw caught;
        const [freshMoved] = fresh.splice(freshSourceIndex, 1);
        fresh.splice(Math.min(targetIndex, fresh.length), 0, freshMoved);
        if (fresh.length > 1) await saveOrder(fresh);
      }
      setMedia(await api(`admin/projects/${project.id}/media`));
      setNotice("Urutan media diperbarui.");
    } catch (caught) {
      try {
        setMedia(await api(`admin/projects/${project.id}/media`));
      } catch {
        // Keep the original reorder error visible when refresh also fails.
      }
      setError(caught instanceof Error ? caught.message : "Gagal mengubah urutan media");
    } finally {
      setBusy(false);
    }
  }

  async function migrateMedia(project: AdminProject) {
    if (!session || !project.id || !confirm(`Pindahkan media ${project.title} ke storage S3?`)) return;
    setBusy(true);
    setError("");
    try {
      const result = await api(`admin/projects/${project.id}/migrate-media`, { method: "POST" }, session.csrfToken);
      setEditing(await api(`admin/projects/${project.id}`));
      setMedia(await api(`admin/projects/${project.id}/media`));
      await loadProjects();
      setNotice(`${result.migrated} file media dipindahkan ke S3.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Migrasi media gagal");
    } finally {
      setBusy(false);
    }
  }

  async function replaceMediaFile(project: AdminProject, item: MediaItem, file: File) {
    if (!session || !project.id) return;
    setBusy(true);
    setError("");
    try {
      const form = new FormData();
      form.set("file", file);
      form.set("altText", item.altText || project.title);
      const result = await api(`admin/projects/${project.id}/media/${item.id}`, { method: "PUT", body: form }, session.csrfToken);
      setMedia((current) => current.map((mediaItem) => mediaItem.id === item.id
        ? { ...mediaItem, url: result.url, filename: file.name, width: result.width, height: result.height }
        : mediaItem));
      if (item.mediaType === "cover") {
        setEditing((current) => {
          if (!current || current.id !== project.id) return current;
          return { ...current, coverImage: result.url, heroImage: result.url };
        });
      }
      const [updatedMedia, updatedProject] = await Promise.all([
        api(`admin/projects/${project.id}/media`),
        api(`admin/projects/${project.id}`),
      ]);
      setMedia(updatedMedia);
      setEditing(updatedProject);
      await loadProjects();
      setNotice(`File "${item.filename}" diganti.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Gagal mengganti media");
    } finally {
      setBusy(false);
    }
  }

  async function saveMediaAlt(project: AdminProject, item: MediaItem, altText: string) {
    if (!session || !project.id) return;
    try {
      await api(`admin/projects/${project.id}/media/${item.id}`, { method: "PATCH", body: JSON.stringify({ altText }) }, session.csrfToken);
      setMedia((prev) => prev.map((value) => (value.id === item.id ? { ...value, altText } : value)));
      setNotice("Alt text disimpan.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Gagal menyimpan alt text");
    }
  }

  async function replaceDeck(project: AdminProject, files: File[]) {
    if (!session || !project.id || files.length === 0) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const form = new FormData();
      files.forEach((file) => form.append("files", file));
      const result = await api(`admin/projects/${project.id}/deck`, { method: "POST", body: form }, session.csrfToken);
      setMedia(await api(`admin/projects/${project.id}/media`));
      await loadProjects();
      setNotice(`Deck diganti: ${result.count} halaman tersimpan.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Gagal mengganti deck");
    } finally {
      setBusy(false);
    }
  }

  async function uploadDeckPdf(project: AdminProject, file: File) {
    if (!session || !project.id) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const { renderPdfPages } = await import("@/lib/pdfPages");
      const pages = await renderPdfPages(file, (done, total) => {
        setNotice(`Merender halaman PDF… ${done}/${total}`);
      });
      setNotice("");
      await replaceDeck(project, pages);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Gagal membaca PDF");
      setBusy(false);
    }
  }

  // Save Site Settings Handler
  async function saveSiteSettingsData(updated: Partial<SiteSettings>, successMsg = "Pengaturan berhasil disimpan.") {
    if (!session) {
      setError("Sesi berakhir. Silakan login ulang.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const merged: SiteSettings = {
        ...siteSettings,
        ...updated,
        typography: { ...siteSettings.typography, ...(updated.typography || {}) },
        banners: {
          ...siteSettings.banners,
          ...(updated.banners || {}),
          heroSlides: updated.banners?.heroSlides || siteSettings.banners.heroSlides,
          statementBanner: { ...siteSettings.banners.statementBanner, ...(updated.banners?.statementBanner || {}) },
          pageBanners: { ...siteSettings.banners.pageBanners, ...(updated.banners?.pageBanners || {}) },
        },
        serviceImages: { ...siteSettings.serviceImages, ...(updated.serviceImages || {}) },
        contacts: { ...siteSettings.contacts, ...(updated.contacts || {}) },
        studio: { ...siteSettings.studio, ...(updated.studio || {}) },
        insights: { ...siteSettings.insights, ...(updated.insights || {}) },
      };

      // Go backend is the single write path (session + CSRF enforced there).
      await api("admin/settings", { method: "PUT", body: JSON.stringify(merged) }, session.csrfToken);
      setSiteSettings(merged);
      setNotice(successMsg);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan pengaturan.");
    } finally {
      setBusy(false);
    }
  }

  if (checking)
    return (
      <div className={styles.root}>
        <div className={styles.loading}>Memeriksa sesi…</div>
      </div>
    );

  if (!session)
    return (
      <div className={styles.root}>
        <div className={styles.login}>
          <form className={styles.loginCard} onSubmit={login}>
            <div className={styles.eyebrow}>Utero Studio System</div>
            <h1>Admin Login</h1>
            <p className={styles.muted}>Kelola portofolio, banner, tipografi, studio, dan publikasi insights website dari satu kontrol pusat.</p>
            <div className={styles.formStack}>
              {error && <div className={styles.error}>{error}</div>}
              <Field label="Username">
                <input name="username" autoComplete="username" required defaultValue="admin" />
              </Field>
              <Field label="Password">
                <input name="password" type="password" autoComplete="current-password" required />
              </Field>
              <Field label="Kode TOTP">
                <input name="totpCode" inputMode="numeric" autoComplete="one-time-code" placeholder="Opsional jika belum diaktifkan" />
              </Field>
              <button className={styles.primary} disabled={busy}>
                {busy ? "Memeriksa…" : "Masuk Dashboard"}
              </button>
            </div>
          </form>
        </div>
      </div>
    );

  return (
    <div className={styles.root} ref={dashboardRef}>
      <div className={styles.shell}>
        {/* ─── SIDEBAR NAVIGATION ─── */}
        <aside className={styles.sidebar}>
          <div className={styles.sidebarHeader}>
            <div>
              <div className={styles.brand}>
                UTERO.ID<span> •</span>
              </div>
              <div className={styles.sideMeta}>STUDIO SYSTEM ADMIN</div>
            </div>
            <button
              type="button"
              className={styles.mobileMenuToggle}
              aria-controls="admin-navigation"
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((open) => !open)}
            >
              {mobileMenuOpen ? "Tutup" : "Menu"}
            </button>
          </div>
          <div id="admin-navigation" className={`${styles.sidebarContent} ${mobileMenuOpen ? styles.sidebarContentOpen : ""}`}>
          <nav
            className={styles.nav}
            aria-label="Navigasi admin"
            onClick={(event) => {
              if ((event.target as Element).closest("button")) {
                setMobileMenuOpen(false);
                dashboardRef.current?.scrollTo({ top: 0 });
              }
            }}
          >
            <div className={styles.navSection}>
              <div className={styles.navGroupTitle}>Portofolio</div>
              <button
                className={activeTab === "projects" && !editing ? styles.active : ""}
                onClick={() => goTab("projects")}
              >
                Daftar Proyek
              </button>
              <button
                className={activeTab === "projects" && editing && !editing.id ? styles.active : ""}
                onClick={goNewProject}
              >
                + Tambah Proyek
              </button>
            </div>

            <div className={styles.navSection}>
              <div className={styles.navGroupTitle}>Tampilan & Website</div>
              <button
                className={activeTab === "typography" ? styles.active : ""}
                onClick={() => goTab("typography")}
              >
                Tipografi & Font
              </button>
              <button
                className={activeTab === "banners" ? styles.active : ""}
                onClick={() => goTab("banners")}
              >
                Banner & Hero
              </button>
              <button
                className={activeTab === "media" ? styles.active : ""}
                onClick={() => goTab("media")}
              >
                Gambar Menu (Services)
              </button>
              <button
                className={activeTab === "studio" ? styles.active : ""}
                onClick={() => goTab("studio")}
              >
                Menu Studio & Ruang
              </button>
              <button
                className={activeTab === "campaign" ? styles.active : ""}
                onClick={() => goTab("campaign")}
              >
                Kampanye & Homepage
              </button>
              <button
                className={activeTab === "content" ? styles.active : ""}
                onClick={() => goTab("content")}
              >
                Konten (EN/ID)
              </button>
              <button
                className={activeTab === "contacts" ? styles.active : ""}
                onClick={() => goTab("contacts")}
              >
                Kontak & Sosmed
              </button>
            </div>

            <div className={styles.navSection}>
              <div className={styles.navGroupTitle}>Sistem</div>
              <button
                className={activeTab === "security" ? styles.active : ""}
                onClick={() => goTab("security")}
              >
                Keamanan
              </button>
            </div>
          </nav>

          <div className={styles.sideBottom}>
            <button className={styles.ghost} onClick={() => window.open("/", "_blank")}>
              Lihat Website
            </button>
            <button className={styles.danger} onClick={logout}>
              Keluar
            </button>
          </div>
          </div>
        </aside>

        {/* ─── MAIN CONTENT ─── */}
        <main className={styles.main}>
          {error && <div className={styles.error}>{error}</div>}
          {notice && <div className={styles.success}>{notice}</div>}

          {/* TAB 1: PROJECTS */}
          {activeTab === "projects" &&
            (editing ? (
              <ProjectEditor
                project={editing}
                media={media}
                busy={busy}
                onChange={(next) => {
                  setEditing(next);
                  setDirty(true);
                }}
                onSave={saveProject}
                onDelete={removeProject}
                onDeleteMedia={deleteMedia}
                onReorderMedia={reorderMedia}
                onUpload={upload}
                onMigrate={migrateMedia}
                onReplaceMedia={replaceMediaFile}
                onSaveAlt={saveMediaAlt}
                onReplaceDeck={replaceDeck}
                onUploadDeckPdf={uploadDeckPdf}
                onBack={closeEditor}
              />
            ) : (
              <>
                <header className={styles.topbar}>
                  <div>
                    <div className={styles.eyebrow}>Archive Management</div>
                    <h1>Work</h1>
                    <p className={styles.muted}>Kelola portofolio publik, status publikasi, dan media S3.</p>
                  </div>
                  <div className={styles.actions}>
                    <button
                      className={styles.secondary}
                      disabled={busy || legacyMissing.length === 0}
                      onClick={importLegacy}
                    >
                      Import missing works ({legacyMissing.length})
                    </button>
                    <button
                      className={styles.ghost}
                      onClick={() => {
                        const next = !seedSyncOpen;
                        setSeedSyncOpen(next);
                        history.replaceState({}, "", buildAdminUrl({ tab: activeTab, project: editingKey, sync: next }));
                      }}
                    >
                      {seedSyncOpen ? "Tutup sinkronisasi" : "Sinkronisasi seed"}
                    </button>
                    <button className={styles.primary} onClick={goNewProject}>
                      + Proyek baru
                    </button>
                  </div>
                </header>
                <div className={styles.stats}>
                  <Stat label="Total" value={stats.total} />
                  <Stat label="Published" value={stats.published} />
                  <Stat label="Draft" value={stats.draft} />
                  <Stat label="Archived" value={stats.archived} />
                  <Stat label="Featured" value={stats.featured} />
                </div>
                {seedSyncOpen && session && (
                  <SeedSyncPanel
                    projects={projects}
                    csrfToken={session.csrfToken}
                    api={api}
                    requestConfirm={requestConfirm}
                    onApplied={loadProjects}
                    onNotice={setNotice}
                    onError={setError}
                  />
                )}
                <div className={styles.toolbar}>
                  <input
                    aria-label="Filter nama proyek"
                    placeholder="Nama proyek…"
                    value={projectQuery}
                    onChange={(event) => setProjectQuery(event.target.value)}
                  />
                  <input
                    aria-label="Filter nama client"
                    placeholder="Nama client…"
                    value={clientQuery}
                    onChange={(event) => setClientQuery(event.target.value)}
                  />
                  <select aria-label="Filter tahun" value={yearFilter} onChange={(event) => setYearFilter(event.target.value)}>
                    <option value="all">Semua tahun</option>
                    {years.map((year) => (
                      <option key={year} value={year}>
                        {year}
                      </option>
                    ))}
                  </select>
                  <select aria-label="Filter status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                    <option value="all">Semua status</option>
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
                <div className={styles.tableWrap}>
                  <table className={`${styles.table} ${styles.projectsTable}`}>
                    <thead>
                      <tr>
                        <th>Proyek</th>
                        <th>Client</th>
                        <th>Tahun</th>
                        <th>Status</th>
                        <th>Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map((project) => (
                        <tr key={project.id}>
                          <td data-label="Proyek">
                            <div className={styles.projectCell}>
                              {project.coverImage ? (
                                <img className={styles.thumb} src={project.coverImage} alt="" />
                              ) : (
                                <div className={styles.thumb} />
                              )}
                              <div>
                                <div className={styles.title}>
                                  {project.title || <span style={{ fontStyle: "italic", opacity: 0.6 }}>(Tanpa Judul)</span>}
                                </div>
                                <div className={styles.slug}>/work/{project.routeSlug || "..."}</div>
                              </div>
                            </div>
                          </td>
                          <td data-label="Client">{project.client || <span style={{ fontStyle: "italic", opacity: 0.5 }}>-</span>}</td>
                          <td data-label="Tahun">{project.year}</td>
                          <td data-label="Status">
                            <span className={`${styles.status} ${styles[project.status]}`}>{project.status}</span>
                          </td>
                          <td data-label="Aksi">
                            <div className={styles.rowActions}>
                              <button onClick={() => goProject(project)}>Edit</button>
                              <button onClick={() => window.open(`/admin/preview/${project.id}`, "_blank")}>Preview</button>
                              <button style={{ color: "#a01015", borderColor: "#f1c0c2" }} onClick={() => removeProject(project)}>Hapus</button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ))}

          {/* TAB 2: TYPOGRAPHY / TYPEFACE */}
          {activeTab === "typography" && (
            <TypographyManager
              currentFont={selectedTypeface}
              busy={busy}
              onSelectFont={(font) => setSelectedTypeface(font)}
              onSave={async (font) => {
                await saveSiteSettingsData(
                  { typography: { typeface: font } },
                  `Typeface "${font}" berhasil diterapkan ke seluruh website!`
                );
              }}
            />
          )}

          {/* TAB 3: BANNERS & HERO */}
          {activeTab === "banners" && (
            <BannerManager
              settings={siteSettings}
              busy={busy}
              onSave={async (banners) => {
                await saveSiteSettingsData({ banners }, "Banner website berhasil diperbarui!");
              }}
            />
          )}

          {/* TAB 4: SERVICES MEDIA */}
          {activeTab === "media" && (
            <ServiceMediaManager
              settings={siteSettings}
              busy={busy}
              onSave={async (serviceImages) => {
                await saveSiteSettingsData({ serviceImages }, "Gambar menu disiplin desain berhasil diperbarui!");
              }}
            />
          )}

          {/* TAB 5: STUDIO & RUANG */}
          {activeTab === "studio" && (
            <StudioManager
              studio={siteSettings.studio}
              busy={busy}
              onSave={async (studio) => {
                await saveSiteSettingsData({ studio }, "Konten halaman Studio & filosofi berhasil diperbarui!");
              }}
            />
          )}

          {/* TAB 6: CONTACTS & SOCIALS */}
          {activeTab === "contacts" && (
            <ContactManager
              contacts={siteSettings.contacts}
              busy={busy}
              onSave={async (contacts) => {
                await saveSiteSettingsData({ contacts }, "Informasi kontak dan media sosial berhasil diperbarui!");
              }}
            />
          )}

          {/* TAB: CAMPAIGN & HOMEPAGE */}
          {activeTab === "campaign" && (
            <CampaignManager
              settings={siteSettings}
              busy={busy}
              onSave={async (payload, message) => {
                await saveSiteSettingsData(payload, message);
              }}
            />
          )}

          {/* TAB: CONTENT OVERRIDES */}
          {activeTab === "content" && session && (
            <ContentOverridesPanel csrfToken={session.csrfToken} />
          )}

          {/* TAB 7: SECURITY */}
          {activeTab === "security" && (
            <div style={{ display: "grid", gap: 24 }}>
            <form className={styles.editor} onSubmit={changePassword}>
              <div className={styles.editorHead}>
                <div>
                  <div className={styles.eyebrow}>Account Security</div>
                  <h2>Ganti Password Admin</h2>
                </div>
              </div>
              <div className={styles.formStack}>
                <Field label="Password sekarang">
                  <input name="currentPassword" type="password" autoComplete="current-password" required />
                </Field>
                <Field label="Password baru">
                  <input name="newPassword" type="password" autoComplete="new-password" minLength={16} required />
                </Field>
                <Field label="Konfirmasi password">
                  <input name="confirmation" type="password" autoComplete="new-password" minLength={16} required />
                </Field>
                <p className={styles.muted}>Minimal 16 karakter. Semua sesi login akan dicabut setelah password berubah.</p>
                <button className={styles.primary} disabled={busy}>
                  {busy ? "Memproses…" : "Ganti Password"}
                </button>
              </div>
            </form>
            <section className={styles.editor}>
              <div className={styles.editorHead}>
                <div>
                  <div className={styles.eyebrow}>Backup & Audit</div>
                  <h2>Ekspor Data & Log Audit</h2>
                  <p className={styles.muted}>Unduh seluruh konten yang dikelola admin (proyek, media metadata, pengaturan, override) sebagai JSON, atau 200 entri audit terakhir.</p>
                </div>
              </div>
              <div className={styles.checkGrid}>
                <button
                  className={styles.secondary}
                  type="button"
                  onClick={async () => {
                    try {
                      const data = await api("admin/export");
                      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = `utero-backup-${new Date().toISOString().slice(0, 10)}.json`;
                      a.click();
                      URL.revokeObjectURL(url);
                      setNotice("Backup berhasil diunduh.");
                    } catch (err) {
                      setError(err instanceof Error ? err.message : "Ekspor gagal.");
                    }
                  }}
                >
                  Unduh Backup JSON
                </button>
                <button
                  className={styles.ghost}
                  type="button"
                  onClick={async () => {
                    try {
                      const data = await api("admin/audit");
                      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = `utero-audit-${new Date().toISOString().slice(0, 10)}.json`;
                      a.click();
                      URL.revokeObjectURL(url);
                    } catch (err) {
                      setError(err instanceof Error ? err.message : "Gagal memuat audit.");
                    }
                  }}
                >
                  Unduh Audit Log
                </button>
              </div>
            </section>
            </div>
          )}
        </main>
      </div>

      {/* Confirmation Modal Popup */}
      {confirmDialog?.isOpen && (
        <div className={styles.modalOverlay} onClick={() => { confirmDialog.onCancel?.(); closeConfirm(); }}>
          <div className={styles.modalBox} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <div className={styles.modalHead}>
              <div className={styles.modalEyebrow}>Konfirmasi Tindakan</div>
              <button type="button" className={styles.modalClose} onClick={closeConfirm} aria-label="Tutup">
                ×
              </button>
            </div>
            <h3 className={styles.modalTitle}>{confirmDialog.title}</h3>
            <p className={styles.modalMessage}>{confirmDialog.message}</p>
            <div className={styles.modalActions}>
              <button type="button" className={styles.ghost} onClick={() => { confirmDialog.onCancel?.(); closeConfirm(); }}>
                {confirmDialog.cancelLabel || "Batal"}
              </button>
              <button
                type="button"
                className={confirmDialog.isDanger ? styles.danger : styles.primary}
                onClick={confirmDialog.onConfirm}
              >
                {confirmDialog.confirmLabel || "Konfirmasi"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────
// SUB-MANAGERS & COMPONENTS
// ─────────────────────────────────────────────

function TypographyManager({
  currentFont,
  busy,
  onSelectFont,
  onSave,
}: {
  currentFont: string;
  busy: boolean;
  onSelectFont: (font: string) => void;
  onSave: (font: string) => void;
}) {
  const [activeFont, setActiveFont] = useState(currentFont);
  const [customInput, setCustomInput] = useState("");

  const selectedOption = AVAILABLE_TYPEFACES.find(
    (t) => t.fontFamily === activeFont || t.name === activeFont
  );

  // Load Google Font dynamically for preview
  useEffect(() => {
    if (selectedOption?.googleFontUrl) {
      const linkId = `google-font-preview-${selectedOption.id}`;
      if (!document.getElementById(linkId)) {
        const link = document.createElement("link");
        link.id = linkId;
        link.rel = "stylesheet";
        link.href = selectedOption.googleFontUrl;
        document.head.appendChild(link);
      }
    }
  }, [selectedOption]);

  const handleSelect = (fontFamily: string) => {
    setActiveFont(fontFamily);
    onSelectFont(fontFamily);
  };

  return (
    <div className={styles.editor}>
      <div className={styles.editorHead}>
        <div>
          <div className={styles.eyebrow}>Brand Typography System</div>
          <h2>Ganti Typeface Website</h2>
          <p className={styles.muted}>
            Pilih font tipografi utama website Utero.id. Perubahan akan langsung diaplikasikan ke judul besar, subjudul, menu navigasi, dan teks isi.
          </p>
        </div>
        <button
          className={styles.primary}
          disabled={busy}
          onClick={() => onSave(activeFont)}
        >
          {busy ? "Menerapkan…" : "Terapkan Font Ini"}
        </button>
      </div>

      {/* Live Specimen Preview Box */}
      <div className={styles.specimenBox} style={{ fontFamily: activeFont }}>
        <div className={styles.specimenHeader}>Live Specimen Preview &mdash; {selectedOption ? selectedOption.name : activeFont}</div>
        <h1 className={styles.specimenHeading}>DESIGN AS A SOLUTION</h1>
        <p className={styles.specimenBody}>
          Utero adalah studio konsultan desain multidisiplin di Malang sejak 1998. Kami membangun identitas visual otoritatif, sistem kemasan produk, arsitektur wayfinding spasial, dan pengalaman digital bernilai tinggi.
        </p>
        <div style={{ marginTop: 16, display: "flex", gap: 14, fontSize: 13, letterSpacing: "0.1em", textTransform: "uppercase" }}>
          <span>01 IDENTITY</span>
          <span>&bull;</span>
          <span>02 PACKAGING</span>
          <span>&bull;</span>
          <span>03 SPATIAL</span>
          <span>&bull;</span>
          <span>04 DIGITAL</span>
        </div>
      </div>

      {/* Typeface Selection Grid */}
      <h3 style={{ fontSize: 12, letterSpacing: "0.14em", textTransform: "uppercase", margin: "24px 0 12px" }}>
        Pilihan Typeface Terkurasi
      </h3>

      <div className={styles.typefaceGrid}>
        {AVAILABLE_TYPEFACES.map((t) => {
          const isSelected = activeFont === t.fontFamily || (t.id === "helvetica" && activeFont.includes("Helvetica Neue"));
          return (
            <div
              key={t.id}
              className={`${styles.typefaceCard} ${isSelected ? styles.typefaceActive : ""}`}
              onClick={() => handleSelect(t.fontFamily)}
            >
              <div>
                <div className={styles.typefaceHeader}>
                  <div className={styles.typefaceName}>{t.name}</div>
                  <span className={styles.typefaceBadge}>{t.badge}</span>
                </div>
                <div className={styles.typefaceSpecimen} style={{ fontFamily: t.fontFamily }}>
                  Aa Gg 1998
                </div>
                <p className={styles.typefaceDesc}>{t.description}</p>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: 11, fontWeight: 800, color: isSelected ? "#e31e24" : "#888" }}>
                  {isSelected ? "TERPILIH" : "KLIK UNTUK MEMILIH"}
                </span>
                <input
                  type="radio"
                  name="typefaceSelection"
                  checked={isSelected}
                  onChange={() => handleSelect(t.fontFamily)}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Custom Font Input */}
      <div className={styles.section}>
        <h3>Atau Gunakan Custom Font Family</h3>
        <div style={{ display: "flex", gap: 12, maxWidth: 540 }}>
          <input
            placeholder="Contoh: 'Futura', sans-serif"
            value={customInput}
            onChange={(e) => setCustomInput(e.target.value)}
            style={{ flex: 1, padding: "10px 12px", border: "1px solid #d4d0c9" }}
          />
          <button
            className={styles.secondary}
            onClick={() => {
              if (customInput.trim()) {
                handleSelect(customInput.trim());
              }
            }}
          >
            Pilih Custom
          </button>
        </div>
      </div>

      <div className={styles.footerActions}>
        <div />
        <button
          className={styles.primary}
          disabled={busy}
          onClick={() => onSave(activeFont)}
        >
          {busy ? "Menerapkan…" : "Terapkan Font Ini ke Seluruh Website"}
        </button>
      </div>
    </div>
  );
}

function BannerManager({
  settings,
  busy,
  onSave,
}: {
  settings: SiteSettings;
  busy: boolean;
  onSave: (banners: SiteSettings["banners"]) => void;
}) {
  const [heroSlides, setHeroSlides] = useState<BannerSlide[]>(settings.banners.heroSlides || []);
  const [statementBanner, setStatementBanner] = useState(settings.banners.statementBanner);
  const [pageBanners, setPageBanners] = useState(settings.banners.pageBanners);
  const [uploadingIdx, setUploadingIdx] = useState<number | null>(null);
  const [uploadingTarget, setUploadingTarget] = useState<string | null>(null);

  const handleSlideChange = (idx: number, field: keyof BannerSlide, val: string) => {
    setHeroSlides((prev) => {
      const copy = [...prev];
      copy[idx] = { ...copy[idx], [field]: val };
      return copy;
    });
  };

  const handleAddSlide = () => {
    const nextId = heroSlides.length ? Math.max(...heroSlides.map((s) => s.id)) + 1 : 1;
    setHeroSlides((prev) => [
      ...prev,
      {
        id: nextId,
        image: "/img/background1.png",
        alt: `Utero Design Studio Visual ${nextId}`,
        title: "NEW HERO SLIDE",
        subtitle: "EST. 1998 — MALANG, INDONESIA",
      },
    ]);
  };

  const handleDeleteSlide = (idx: number) => {
    if (heroSlides.length <= 1) {
      alert("Harus ada minimal 1 banner slide.");
      return;
    }
    if (confirm("Hapus slide ini?")) {
      setHeroSlides((prev) => prev.filter((_, i) => i !== idx));
    }
  };

  const handleMoveSlide = (idx: number, direction: -1 | 1) => {
    const target = idx + direction;
    if (target < 0 || target >= heroSlides.length) return;
    setHeroSlides((prev) => {
      const copy = [...prev];
      [copy[idx], copy[target]] = [copy[target], copy[idx]];
      return copy;
    });
  };

  const handleUploadSlide = async (idx: number, file: File) => {
    try {
      setUploadingIdx(idx);
      const url = await uploadMediaFile(file, "banners");
      handleSlideChange(idx, "image", url);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Upload gagal.");
    } finally {
      setUploadingIdx(null);
    }
  };

  const handleUploadBannerTarget = async (target: "statement" | "services" | "insights" | "studio" | "contact", file: File) => {
    try {
      setUploadingTarget(target);
      const url = await uploadMediaFile(file, "banners");
      if (target === "statement") {
        setStatementBanner((prev) => ({ ...prev, image: url }));
      } else {
        const key = `${target}HeroImage` as keyof typeof pageBanners;
        setPageBanners((prev) => ({ ...prev, [key]: url }));
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : "Upload gagal.");
    } finally {
      setUploadingTarget(null);
    }
  };

  return (
    <div className={styles.editor}>
      <div className={styles.editorHead}>
        <div>
          <div className={styles.eyebrow}>Visual Assets Management</div>
          <h2>Kelola Banner Website</h2>
          <p className={styles.muted}>
            Kelola slider latar belakang Hero halaman utama, Statement Banner toko/studio, dan backdrop halaman lain.
          </p>
        </div>
        <button
          className={styles.primary}
          disabled={busy}
          onClick={() =>
            onSave({
              heroSlides,
              statementBanner,
              pageBanners,
            })
          }
        >
          {busy ? "Menyimpan…" : "Simpan Semua Banner"}
        </button>
      </div>

      {/* SECTION 1: HERO SLIDER */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 24, marginBottom: 16 }}>
        <h3 style={{ fontSize: 13, letterSpacing: "0.14em", textTransform: "uppercase", margin: 0 }}>
          01 &mdash; Hero Section Sliders ({heroSlides.length} Slide)
        </h3>
        <button className={styles.secondary} onClick={handleAddSlide} type="button">
          + Tambah Slide
        </button>
      </div>

      {heroSlides.map((slide, idx) => (
        <div key={slide.id || idx} className={styles.bannerCard}>
          <div className={styles.bannerCardHeader}>
            <h3>Slide #{idx + 1}</h3>
            <div className={styles.rowActions}>
              <button disabled={idx === 0} onClick={() => handleMoveSlide(idx, -1)} type="button">
                ↑ Naik
              </button>
              <button disabled={idx === heroSlides.length - 1} onClick={() => handleMoveSlide(idx, 1)} type="button">
                ↓ Turun
              </button>
              <button onClick={() => handleDeleteSlide(idx)} type="button" style={{ color: "#80161a" }}>
                Hapus
              </button>
            </div>
          </div>

          <div className={styles.bannerGrid}>
            <div>
              <div className={styles.bannerPreviewWrap}>
                {slide.image ? (
                  <img src={slide.image} alt={slide.alt || ""} className={styles.bannerPreviewImg} />
                ) : (
                  <div className={styles.bannerNoImg}>Belum Ada Gambar</div>
                )}
              </div>
              <label className={styles.secondary} style={{ display: "block", textAlign: "center", marginTop: 8, cursor: "pointer" }}>
                {uploadingIdx === idx ? "Mengunggah…" : "Ganti Gambar File"}
                <input
                  type="file"
                  accept="image/*"
                  style={{ display: "none" }}
                  onChange={(e) => {
                    if (e.target.files?.[0]) handleUploadSlide(idx, e.target.files[0]);
                  }}
                />
              </label>
            </div>

            <div style={{ display: "grid", gap: 12 }}>
              <Field label="URL Gambar">
                <input
                  value={slide.image}
                  onChange={(e) => handleSlideChange(idx, "image", e.target.value)}
                  placeholder="/img/background1.png atau https://..."
                />
              </Field>
              <Field label="Alt Text Gambar">
                <input
                  value={slide.alt}
                  onChange={(e) => handleSlideChange(idx, "alt", e.target.value)}
                  placeholder="Deskripsi gambar untuk aksesibilitas dan SEO"
                />
              </Field>
              <div className={styles.grid2}>
                <Field label="Judul Slide (Headline)">
                  <input
                    value={slide.title || ""}
                    onChange={(e) => handleSlideChange(idx, "title", e.target.value)}
                    placeholder="DESIGN AS A SOLUTION"
                  />
                </Field>
                <Field label="Subjudul / Tagline">
                  <input
                    value={slide.subtitle || ""}
                    onChange={(e) => handleSlideChange(idx, "subtitle", e.target.value)}
                    placeholder="EST. 1998 — MALANG, INDONESIA"
                  />
                </Field>
              </div>
            </div>
          </div>
        </div>
      ))}

      {/* SECTION 2: STATEMENT BANNER */}
      <section className={styles.section}>
        <h3 style={{ fontSize: 13, letterSpacing: "0.14em", textTransform: "uppercase", marginBottom: 16 }}>
          02 &mdash; Statement Banner (Storefront / Studio Quote)
        </h3>
        <div className={styles.bannerCard}>
          <div className={styles.bannerGrid}>
            <div>
              <div className={styles.bannerPreviewWrap}>
                {statementBanner.image ? (
                  <img src={statementBanner.image} alt="Statement Banner" className={styles.bannerPreviewImg} />
                ) : (
                  <div className={styles.bannerNoImg}>Belum Ada Gambar</div>
                )}
              </div>
              <label className={styles.secondary} style={{ display: "block", textAlign: "center", marginTop: 8, cursor: "pointer" }}>
                {uploadingTarget === "statement" ? "Mengunggah…" : "Ganti Gambar Storefront"}
                <input
                  type="file"
                  accept="image/*"
                  style={{ display: "none" }}
                  onChange={(e) => {
                    if (e.target.files?.[0]) handleUploadBannerTarget("statement", e.target.files[0]);
                  }}
                />
              </label>
            </div>

            <div style={{ display: "grid", gap: 12 }}>
              <Field label="URL Gambar Background">
                <input
                  value={statementBanner.image}
                  onChange={(e) => setStatementBanner({ ...statementBanner, image: e.target.value })}
                />
              </Field>
              <Field label="Tag Header">
                <input
                  value={statementBanner.tag}
                  onChange={(e) => setStatementBanner({ ...statementBanner, tag: e.target.value })}
                  placeholder="UTERO CREATIVE STANDARD — EST. 1998"
                />
              </Field>
              <Field label="Pernyataan / Filosofi Studio">
                <textarea
                  value={statementBanner.quote}
                  onChange={(e) => setStatementBanner({ ...statementBanner, quote: e.target.value })}
                  style={{ minHeight: 80 }}
                />
              </Field>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3: OTHER PAGE BANNERS */}
      <section className={styles.section}>
        <h3 style={{ fontSize: 13, letterSpacing: "0.14em", textTransform: "uppercase", marginBottom: 16 }}>
          03 &mdash; Banner Header Halaman Lain
        </h3>
        <div className={styles.grid2}>
          <div className={styles.bannerCard}>
            <div className={styles.bannerCardHeader}>
              <h3>Services Page Backdrop</h3>
            </div>
            <div className={styles.bannerPreviewWrap}>
              <img src={pageBanners.servicesHeroImage} alt="Services Banner" className={styles.bannerPreviewImg} />
            </div>
            <Field label="URL Banner Services">
              <input
                value={pageBanners.servicesHeroImage}
                onChange={(e) => setPageBanners({ ...pageBanners, servicesHeroImage: e.target.value })}
              />
            </Field>
            <label className={styles.secondary} style={{ textAlign: "center", cursor: "pointer" }}>
              Upload Gambar
              <input
                type="file"
                accept="image/*"
                style={{ display: "none" }}
                onChange={(e) => {
                  if (e.target.files?.[0]) handleUploadBannerTarget("services", e.target.files[0]);
                }}
              />
            </label>
          </div>

          <div className={styles.bannerCard}>
            <div className={styles.bannerCardHeader}>
              <h3>Insights & Publications Backdrop</h3>
            </div>
            <div className={styles.bannerPreviewWrap}>
              <img src={pageBanners.insightsHeroImage} alt="Insights Banner" className={styles.bannerPreviewImg} />
            </div>
            <Field label="URL Banner Insights">
              <input
                value={pageBanners.insightsHeroImage}
                onChange={(e) => setPageBanners({ ...pageBanners, insightsHeroImage: e.target.value })}
              />
            </Field>
            <label className={styles.secondary} style={{ textAlign: "center", cursor: "pointer" }}>
              Upload Gambar
              <input
                type="file"
                accept="image/*"
                style={{ display: "none" }}
                onChange={(e) => {
                  if (e.target.files?.[0]) handleUploadBannerTarget("insights", e.target.files[0]);
                }}
              />
            </label>
          </div>
        </div>
      </section>

      <div className={styles.footerActions}>
        <div />
        <button
          className={styles.primary}
          disabled={busy}
          onClick={() =>
            onSave({
              heroSlides,
              statementBanner,
              pageBanners,
            })
          }
        >
          {busy ? "Menyimpan…" : "Simpan Semua Banner"}
        </button>
      </div>
    </div>
  );
}

function ServiceMediaManager({
  settings,
  busy,
  onSave,
}: {
  settings: SiteSettings;
  busy: boolean;
  onSave: (images: Record<string, string>) => void;
}) {
  const [images, setImages] = useState<Record<string, string>>(settings.serviceImages || {});
  const [uploadingSlug, setUploadingSlug] = useState<string | null>(null);

  const coreDisciplines = [
    { slug: "brand", number: "01", name: "Brand Identity & Visual Systems" },
    { slug: "product", number: "02", name: "Product Packaging Design" },
    { slug: "promotion", number: "03", name: "Promotion Campaign & Print Collateral" },
    { slug: "digital", number: "04", name: "Digital Systems & UI/UX Design" },
    { slug: "environmental", number: "05", name: "Environmental Spatial & Wayfinding" },
    { slug: "outdoor", number: "06", name: "Large-Scale Outdoor Advertising" },
  ];

  const handleUpload = async (slug: string, file: File) => {
    try {
      setUploadingSlug(slug);
      const url = await uploadMediaFile(file);
      setImages((prev) => ({ ...prev, [slug]: url }));
    } catch (err) {
      alert(err instanceof Error ? err.message : "Upload gagal.");
    } finally {
      setUploadingSlug(null);
    }
  };

  return (
    <div className={styles.editor}>
      <div className={styles.editorHead}>
        <div>
          <div className={styles.eyebrow}>Capabilities Media</div>
          <h2>Gambar Menu & Disiplin Services</h2>
          <p className={styles.muted}>
            Kelola gambar visual utama untuk 6 disiplin desain Utero yang tampil di halaman Services dan beranda.
          </p>
        </div>
        <button className={styles.primary} disabled={busy} onClick={() => onSave(images)}>
          {busy ? "Menyimpan…" : "Simpan Gambar Menu"}
        </button>
      </div>

      <div className={styles.serviceGrid}>
        {coreDisciplines.map((d) => {
          const currentImg = images[d.slug] || (d.slug === "environmental" ? "/img/Services/environment.png" : `/img/Services/${d.slug}.png`);
          return (
            <div key={d.slug} className={styles.serviceCard}>
              <div className={styles.serviceCardHeader}>
                <strong>
                  {d.number} {d.slug.toUpperCase()}
                </strong>
                <span className={styles.muted} style={{ fontSize: 11 }}>
                  DISIPLIN
                </span>
              </div>
              <div className={styles.serviceCardThumb}>
                <img src={currentImg} alt={d.name} />
              </div>
              <div>
                <strong style={{ fontSize: 13, display: "block", marginBottom: 8 }}>{d.name}</strong>
                <Field label="URL Gambar">
                  <input
                    value={images[d.slug] || ""}
                    placeholder={currentImg}
                    onChange={(e) => setImages({ ...images, [d.slug]: e.target.value })}
                  />
                </Field>
                <label className={styles.secondary} style={{ display: "block", textAlign: "center", marginTop: 8, cursor: "pointer" }}>
                  {uploadingSlug === d.slug ? "Mengunggah…" : "Upload Gambar Baru"}
                  <input
                    type="file"
                    accept="image/*"
                    style={{ display: "none" }}
                    onChange={(e) => {
                      if (e.target.files?.[0]) handleUpload(d.slug, e.target.files[0]);
                    }}
                  />
                </label>
              </div>
            </div>
          );
        })}
      </div>

      <div className={styles.footerActions}>
        <div />
        <button className={styles.primary} disabled={busy} onClick={() => onSave(images)}>
          {busy ? "Menyimpan…" : "Simpan Gambar Menu"}
        </button>
      </div>
    </div>
  );
}

function StudioManager({
  studio,
  busy,
  onSave,
}: {
  studio: StudioConfig;
  busy: boolean;
  onSave: (studio: StudioConfig) => void;
}) {
  const [data, setData] = useState<StudioConfig>(studio || defaultSiteSettings.studio);
  const [uploadingTarget, setUploadingTarget] = useState<string | null>(null);

  const handleUploadImage = async (field: "workspaceImage1" | "workspaceImage2", file: File) => {
    try {
      setUploadingTarget(field);
      const url = await uploadMediaFile(file);
      setData((prev) => ({ ...prev, [field]: url }));
    } catch (err) {
      alert(err instanceof Error ? err.message : "Upload gagal.");
    } finally {
      setUploadingTarget(null);
    }
  };

  const handleMetricChange = (idx: number, key: "num" | "label" | "sub", value: string) => {
    setData((prev) => {
      const copy = [...prev.metrics];
      copy[idx] = { ...copy[idx], [key]: value };
      return { ...prev, metrics: copy };
    });
  };

  return (
    <div className={styles.editor}>
      <div className={styles.editorHead}>
        <div>
          <div className={styles.eyebrow}>About & Studio Identity</div>
          <h2>Kelola Menu Studio & Filosofi</h2>
          <p className={styles.muted}>
            Ubah narasi profil studio, filosofi kerja, foto ruang workshop di Malang, dan 4 metrik pencapaian studio.
          </p>
        </div>
        <button className={styles.primary} disabled={busy} onClick={() => onSave(data)}>
          {busy ? "Menyimpan…" : "Simpan Studio"}
        </button>
      </div>

      {/* SECTION 1: HEADER & DESKRIPSI */}
      <h3 style={{ fontSize: 13, letterSpacing: "0.14em", textTransform: "uppercase", margin: "24px 0 16px" }}>
        01 &mdash; Header Halaman Studio
      </h3>
      <div className={styles.grid2}>
        <Field label="Judul Utama">
          <input value={data.heading} onChange={(e) => setData({ ...data, heading: e.target.value })} />
        </Field>
        <Field label="Tahun Berdiri">
          <input value={data.established} onChange={(e) => setData({ ...data, established: e.target.value })} />
        </Field>
        <Field label="Deskripsi Pengantar Studio" className={styles.wide}>
          <textarea
            value={data.description}
            onChange={(e) => setData({ ...data, description: e.target.value })}
            style={{ minHeight: 70 }}
          />
        </Field>
      </div>

      {/* SECTION 2: WORKSPACE PHOTOS */}
      <section className={styles.section}>
        <h3 style={{ fontSize: 13, letterSpacing: "0.14em", textTransform: "uppercase", marginBottom: 16 }}>
          02 &mdash; Foto Ruang Kerja & Workshop Studio
        </h3>
        <div className={styles.grid2}>
          <div className={styles.bannerCard}>
            <div className={styles.bannerCardHeader}>
              <h3>Foto Studio 1</h3>
            </div>
            <div className={styles.bannerPreviewWrap}>
              <img src={data.workspaceImage1} alt="Foto Studio 1" className={styles.bannerPreviewImg} />
            </div>
            <Field label="URL Foto 1">
              <input
                value={data.workspaceImage1}
                onChange={(e) => setData({ ...data, workspaceImage1: e.target.value })}
              />
            </Field>
            <label className={styles.secondary} style={{ textAlign: "center", cursor: "pointer" }}>
              {uploadingTarget === "workspaceImage1" ? "Mengunggah…" : "Upload Foto Baru"}
              <input
                type="file"
                accept="image/*"
                style={{ display: "none" }}
                onChange={(e) => {
                  if (e.target.files?.[0]) handleUploadImage("workspaceImage1", e.target.files[0]);
                }}
              />
            </label>
          </div>

          <div className={styles.bannerCard}>
            <div className={styles.bannerCardHeader}>
              <h3>Foto Studio 2</h3>
            </div>
            <div className={styles.bannerPreviewWrap}>
              <img src={data.workspaceImage2} alt="Foto Studio 2" className={styles.bannerPreviewImg} />
            </div>
            <Field label="URL Foto 2">
              <input
                value={data.workspaceImage2}
                onChange={(e) => setData({ ...data, workspaceImage2: e.target.value })}
              />
            </Field>
            <label className={styles.secondary} style={{ textAlign: "center", cursor: "pointer" }}>
              {uploadingTarget === "workspaceImage2" ? "Mengunggah…" : "Upload Foto Baru"}
              <input
                type="file"
                accept="image/*"
                style={{ display: "none" }}
                onChange={(e) => {
                  if (e.target.files?.[0]) handleUploadImage("workspaceImage2", e.target.files[0]);
                }}
              />
            </label>
          </div>
        </div>
      </section>

      {/* SECTION 3: PHILOSOPHY */}
      <section className={styles.section}>
        <h3 style={{ fontSize: 13, letterSpacing: "0.14em", textTransform: "uppercase", marginBottom: 16 }}>
          03 &mdash; Narasi Filosofi & Eksekusi
        </h3>
        <div className={styles.grid2}>
          <Field label="Kutipan Filosofi (Quote)" className={styles.wide}>
            <input
              value={data.philosophyQuote}
              onChange={(e) => setData({ ...data, philosophyQuote: e.target.value })}
            />
          </Field>
          <Field label="Teks Penjelasan Filosofi" className={styles.wide}>
            <textarea
              value={data.philosophyText}
              onChange={(e) => setData({ ...data, philosophyText: e.target.value })}
              style={{ minHeight: 80 }}
            />
          </Field>
          <Field label="Paragraf Disiplin Terintegrasi 1">
            <textarea
              value={data.disciplinesText1}
              onChange={(e) => setData({ ...data, disciplinesText1: e.target.value })}
              style={{ minHeight: 80 }}
            />
          </Field>
          <Field label="Paragraf Disiplin Terintegrasi 2">
            <textarea
              value={data.disciplinesText2}
              onChange={(e) => setData({ ...data, disciplinesText2: e.target.value })}
              style={{ minHeight: 80 }}
            />
          </Field>
        </div>
      </section>

      {/* SECTION 4: METRICS */}
      <section className={styles.section}>
        <h3 style={{ fontSize: 13, letterSpacing: "0.14em", textTransform: "uppercase", marginBottom: 16 }}>
          04 &mdash; Metrik & Pencapaian Studio
        </h3>
        <div className={styles.metricGrid}>
          {data.metrics.map((m, idx) => (
            <div key={idx} className={styles.bannerCard}>
              <Field label={`Metrik #${idx + 1} Angka`}>
                <input
                  value={m.num}
                  onChange={(e) => handleMetricChange(idx, "num", e.target.value)}
                />
              </Field>
              <Field label="Label">
                <input
                  value={m.label}
                  onChange={(e) => handleMetricChange(idx, "label", e.target.value)}
                />
              </Field>
              <Field label="Keterangan Singkat">
                <input
                  value={m.sub}
                  onChange={(e) => handleMetricChange(idx, "sub", e.target.value)}
                />
              </Field>
            </div>
          ))}
        </div>
      </section>

      <div className={styles.footerActions}>
        <div />
        <button className={styles.primary} disabled={busy} onClick={() => onSave(data)}>
          {busy ? "Menyimpan…" : "Simpan Studio"}
        </button>
      </div>
    </div>
  );
}

function ContactManager({
  contacts,
  busy,
  onSave,
}: {
  contacts: SiteSettings["contacts"];
  busy: boolean;
  onSave: (contacts: SiteSettings["contacts"]) => void;
}) {
  const [data, setData] = useState(contacts);

  return (
    <div className={styles.editor}>
      <div className={styles.editorHead}>
        <div>
          <div className={styles.eyebrow}>Studio Information</div>
          <h2>Kontak & Media Sosial</h2>
          <p className={styles.muted}>
            Kelola nomor WhatsApp, email permohonan proyek, alamat studio di Malang, dan tautan sosial media resmi Utero.id.
          </p>
        </div>
        <button className={styles.primary} disabled={busy} onClick={() => onSave(data)}>
          {busy ? "Menyimpan…" : "Simpan Kontak"}
        </button>
      </div>

      <div className={styles.grid2} style={{ marginTop: 24 }}>
        <Field label="Nomor Telepon Studio">
          <input value={data.phone} onChange={(e) => setData({ ...data, phone: e.target.value })} />
        </Field>
        <Field label="WhatsApp Inquiries (format internasional tanpa +)">
          <input value={data.whatsapp} onChange={(e) => setData({ ...data, whatsapp: e.target.value })} placeholder="6281999900900" />
        </Field>
        <Field label="Email Utama (Inquiry Proyek)">
          <input value={data.email} type="email" onChange={(e) => setData({ ...data, email: e.target.value })} />
        </Field>
        <Field label="Email Sekunder / Alternatif">
          <input value={data.secondaryEmail || ""} type="email" onChange={(e) => setData({ ...data, secondaryEmail: e.target.value })} />
        </Field>
        <Field label="Alamat Studio Lengkap" className={styles.wide}>
          <textarea value={data.address} onChange={(e) => setData({ ...data, address: e.target.value })} style={{ minHeight: 70 }} />
        </Field>
        <Field label="Link Google Maps" className={styles.wide}>
          <input value={data.googleMapsUrl || ""} onChange={(e) => setData({ ...data, googleMapsUrl: e.target.value })} />
        </Field>
      </div>

      <section className={styles.section}>
        <h3 style={{ fontSize: 13, letterSpacing: "0.14em", textTransform: "uppercase", marginBottom: 16 }}>
          Akun Media Sosial
        </h3>
        <div className={styles.grid2}>
          <Field label="Instagram URL">
            <input value={data.instagram} onChange={(e) => setData({ ...data, instagram: e.target.value })} />
          </Field>
          <Field label="Facebook URL">
            <input value={data.facebook} onChange={(e) => setData({ ...data, facebook: e.target.value })} />
          </Field>
          <Field label="YouTube URL">
            <input value={data.youtube} onChange={(e) => setData({ ...data, youtube: e.target.value })} />
          </Field>
          <Field label="LinkedIn URL">
            <input value={data.linkedin || ""} onChange={(e) => setData({ ...data, linkedin: e.target.value })} />
          </Field>
        </div>
      </section>

      <div className={styles.footerActions}>
        <div />
        <button className={styles.primary} disabled={busy} onClick={() => onSave(data)}>
          {busy ? "Menyimpan…" : "Simpan Kontak"}
        </button>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// PROJECT EDITOR (ORIGINAL CRUD)
// ─────────────────────────────────────────────

function Field({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`${styles.field} ${className}`}>
      <label>{label}</label>
      {children}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className={styles.stat}>
      <strong>{value}</strong>
      <span>{label}</span>
    </div>
  );
}

function split(value: string) {
  return value
    .split("\n")
    .map((item) => item.trim())
    .filter(Boolean);
}

function MediaUpload({ type, busy, onUpload, onReplace }: { type: string; busy: boolean; onUpload: (files: File[]) => void; onReplace?: (file: File) => void }) {
  const [dragging, setDragging] = useState(false);
  const multiple = type === "gallery" || type === "deck";
  const details: Record<string, { title: string; description: string }> = {
    cover: { title: "Cover", description: "Gambar utama pada kartu dan halaman proyek." },
    hover: { title: "Hover image", description: "Gambar alternatif saat pengunjung mengarahkan kursor." },
    gallery: { title: "Galeri proyek", description: "Pilih beberapa gambar untuk melengkapi cerita proyek." },
    deck: { title: "Slide studi kasus", description: "Tambahkan halaman JPG, PNG, atau WebP tanpa mengganti slide lama." },
  };
  const info = details[type] || { title: type, description: "Unggah gambar JPG, PNG, atau WebP." };
  const send = (files: FileList | null) => {
    if (!files?.length) return;
    const selected = Array.from(files).slice(0, multiple ? undefined : 1);
    if (type === "cover" && onReplace) onReplace(selected[0]);
    else onUpload(selected);
  };
  return (
    <label
      className={[styles.upload, dragging ? styles.uploadDragging : "", busy ? styles.uploadBusy : ""].filter(Boolean).join(" ")}
      onDragOver={(event) => { event.preventDefault(); if (!busy) setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => { event.preventDefault(); setDragging(false); if (!busy) send(event.dataTransfer.files); }}
    >
      <span className={styles.uploadIcon} aria-hidden="true">{type === "deck" || type === "gallery" ? "+" : "↑"}</span>
      <strong>{info.title}</strong>
      <span className={styles.uploadDescription}>{info.description}</span>
      <span className={styles.uploadHint}>{multiple ? "Bisa pilih beberapa file" : "Pilih satu file"} · JPG, PNG, WebP · maks. 20 MB</span>
      <span className={styles.uploadAction}>{busy ? "Mengunggah…" : dragging ? "Lepaskan file untuk mulai" : type === "cover" ? onReplace ? "Ganti cover" : "Pilih cover" : "Pilih file"}</span>
      <input
        className={styles.uploadInput}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple={multiple}
        disabled={busy}
        onChange={(event) => { send(event.target.files); event.target.value = ""; }}
      />
    </label>
  );
}
function MediaPreviewStrip({ items, label, limit = 3, grid = false, className }: { items: MediaItem[]; label: string; limit?: number; grid?: boolean; className?: string }) {
  if (!items.length) return null;
  const previews = items.slice(-limit);
  const layoutClass = [grid ? styles.mediaPreviewGrid : styles.mediaPreviewStrip, className || ""].filter(Boolean).join(" ");
  return (
    <div className={layoutClass} role="list" aria-label={label}>
      {previews.map((item) => (
        <div key={item.id} className={styles.mediaPreviewTile} role="listitem">
          <img src={item.url} alt={item.altText || item.filename} width={160} height={100} loading={grid ? "lazy" : "eager"} decoding="async" />
          <span>{label === "Slide studi kasus" ? `Slide ${item.sortOrder + 1}` : item.filename}</span>
        </div>
      ))}
      {items.length > previews.length && <span className={styles.mediaPreviewMore}>+{items.length - previews.length} file lain</span>}
    </div>
  );
}
function MediaAltInput({ item, disabled, onSave }: { item: MediaItem; disabled?: boolean; onSave: (alt: string) => void }) {
  const [value, setValue] = useState(item.altText || "");
  return (
    <input
      value={value}
      disabled={disabled}
      aria-label={"Alt text for " + item.filename}
      placeholder="Alt text…"
      onChange={(event) => setValue(event.target.value)}
      onBlur={() => {
        if (value !== (item.altText || "")) onSave(value);
      }}
      className={styles.mediaAltInput}
    />
  );
}

function parseCoverPosition(value?: string) {
  const parts = (value || "center").trim().toLowerCase().split(/\s+/).filter(Boolean);
  const resolve = (part: string | undefined) => {
    if (!part || part === "center") return 50;
    if (part === "left" || part === "top") return 0;
    if (part === "right" || part === "bottom") return 100;
    const parsed = Number.parseFloat(part);
    return Number.isFinite(parsed) ? Math.max(0, Math.min(100, parsed)) : 50;
  };
  if (parts.length === 1) {
    return parts[0] === "top" || parts[0] === "bottom"
      ? { x: 50, y: resolve(parts[0]) }
      : { x: resolve(parts[0]), y: 50 };
  }
  if (parts[0] === "top" || parts[0] === "bottom") {
    return { x: resolve(parts[1]), y: resolve(parts[0]) };
  }
  return { x: resolve(parts[0]), y: resolve(parts[1]) };
}

function MediaActionMenu({
  label,
  disabled,
  firstDisabled,
  lastDisabled,
  onFirst,
  onLast,
  onDelete,
}: {
  label: string;
  disabled: boolean;
  firstDisabled: boolean;
  lastDisabled: boolean;
  onFirst: () => void;
  onLast: () => void;
  onDelete: () => void;
}) {
  const run = (event: React.MouseEvent<HTMLButtonElement>, action: () => void) => {
    const menu = event.currentTarget.closest("details");
    if (menu instanceof HTMLDetailsElement) menu.open = false;
    action();
  };

  return (
    <details className={styles.mediaActionMenu} data-media-actions>
      <summary aria-label={`Aksi ${label}`}>Aksi</summary>
      <div>
        <button type="button" disabled={disabled || firstDisabled} onClick={(event) => run(event, onFirst)}>Pindah ke awal</button>
        <button type="button" disabled={disabled || lastDisabled} onClick={(event) => run(event, onLast)}>Pindah ke akhir</button>
        <button type="button" className={styles.assetDelete} disabled={disabled} onClick={(event) => run(event, onDelete)}>Hapus</button>
      </div>
    </details>
  );
}

export function ProjectEditor({
  project,
  media,
  busy,
  onChange,
  onSave,
  onDelete,
  onDeleteMedia,
  onReorderMedia,
  onUpload,
  onMigrate,
  onReplaceMedia,
  onSaveAlt,
  onReplaceDeck,
  onUploadDeckPdf,
  onBack,
}: {
  project: AdminProject;
  media: MediaItem[];
  busy: boolean;
  onChange: (p: AdminProject) => void;
  onSave: (p: AdminProject) => void;
  onDelete: (p: AdminProject) => void;
  onDeleteMedia: (p: AdminProject, item: MediaItem) => void;
  onReorderMedia: (p: AdminProject, item: MediaItem, targetIndex: number) => void;
  onUpload: (p: AdminProject, type: string, files: File[]) => void;
  onMigrate: (p: AdminProject) => void;
  onReplaceMedia: (p: AdminProject, item: MediaItem, file: File) => void;
  onSaveAlt: (p: AdminProject, item: MediaItem, altText: string) => void;
  onReplaceDeck: (p: AdminProject, files: File[]) => void;
  onUploadDeckPdf: (p: AdminProject, file: File) => void;
  onBack: () => void;
}) {
  const safeDisciplines = Array.isArray(project.disciplines) ? project.disciplines : [];
  const set = <K extends keyof AdminProject>(key: K, value: AdminProject[K]) =>
    onChange({
      ...project,
      disciplines: Array.isArray(project.disciplines) ? project.disciplines : ["identity"],
      [key]: value,
    });

  const handleTitleChange = (newTitle: string) => {
    const prevAuto = slugify(project.title);
    const shouldSyncSlug = !project.slug || project.slug === prevAuto;
    const shouldSyncRoute = !project.routeSlug || project.routeSlug === prevAuto;
    const auto = slugify(newTitle);
    onChange({
      ...project,
      disciplines: Array.isArray(project.disciplines) ? project.disciplines : ["identity"],
      title: newTitle,
      slug: shouldSyncSlug ? auto : project.slug,
      routeSlug: shouldSyncRoute ? auto : project.routeSlug,
    });
  };

  const details = project.details || {};
  const mediaTypes = Array.from(new Set(media.map((item) => item.mediaType)));
  const coverMedia = media.find((item) => item.mediaType === "cover" && item.url === project.coverImage);
  const coverPreview = coverMedia?.url || project.coverImage;
  const mediaForType = (type: string) => media
    .filter((item) => item.mediaType === type)
    .sort((first, second) => first.sortOrder - second.sortOrder);
  const hoverMedia = mediaForType("hover");
  const galleryMedia = mediaForType("gallery");
  const deckMedia = mediaForType("deck");
  const deckCount = deckMedia.length;
  const coverPosition = parseCoverPosition(project.gridCoverPosition);
  const video = project.video || { type: "youtube", src: "", poster: "" };
  const [activeSection, setActiveSection] = useState("project-info");
  const [draggingMediaId, setDraggingMediaId] = useState<number | null>(null);

  const updateCoverFocus = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!coverPreview || busy) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = Math.round(Math.max(0, Math.min(100, ((event.clientX - bounds.left) / bounds.width) * 100)));
    const y = Math.round(Math.max(0, Math.min(100, ((event.clientY - bounds.top) / bounds.height) * 100)));
    set("gridCoverPosition", `${x}% ${y}%`);
  };

  const openMediaActions = (event: React.MouseEvent<HTMLElement>) => {
    event.preventDefault();
    const menu = event.currentTarget.querySelector<HTMLDetailsElement>("[data-media-actions]");
    if (menu) menu.open = true;
  };

  const startMediaDrag = (event: React.DragEvent<HTMLElement>, item: MediaItem) => {
    if (busy || (event.target as HTMLElement).closest("button,input,label,summary")) {
      event.preventDefault();
      return;
    }
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", String(item.id));
    setDraggingMediaId(item.id);
  };

  const dropMedia = (event: React.DragEvent<HTMLElement>, type: string, targetIndex: number) => {
    event.preventDefault();
    const sourceId = Number(event.dataTransfer.getData("text/plain")) || draggingMediaId;
    const source = media.find((item) => item.id === sourceId && item.mediaType === type);
    if (source) onReorderMedia(project, source, targetIndex);
    setDraggingMediaId(null);
  };

  useEffect(() => {
    const sections = ["project-info", "project-video", "project-settings", "project-case", "project-media"]
      .map((id) => document.getElementById(id))
      .filter((section): section is HTMLElement => Boolean(section));
    if (!sections.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((first, second) => second.intersectionRatio - first.intersectionRatio)[0];
        if (visible) setActiveSection(visible.target.id);
      },
      { rootMargin: "-15% 0px -65% 0px", threshold: [0, 0.15, 0.4] },
    );
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  const setVideo = (updates: Partial<typeof video>) => {
    const next = { ...video, ...updates };
    if (updates.src && next.type === "youtube" && updates.src.includes("/shorts/") && !next.aspectRatio) {
      next.aspectRatio = "9 / 16";
    }
    set("video", next);
  };

  return (
    <div className={styles.editor}>
      <div className={styles.editorHead}>
        <div>
          <div className={styles.eyebrow}>{project.id ? `Project #${project.id}` : "New Project"}</div>
          <h2>{project.title || "Proyek baru"}</h2>
          <p className={styles.editorIntro}>Lengkapi informasi, media, dan konten. Perubahan tampil di website setelah disimpan.</p>
        </div>
        <button type="button" className={styles.ghost} onClick={onBack}>
          ← Kembali
        </button>
      </div>
      <nav className={styles.editorNav} aria-label="Bagian editor proyek">
        <span className={styles.editorNavTitle}>Bagian proyek</span>
        {[
          ["project-info", "Informasi", "Judul, client, status"],
          ["project-video", "Video", "Tautan & tampilan video"],
          ["project-settings", "Tampilan", "Kategori & penempatan"],
          ["project-case", "Studi kasus", "Ringkasan & solusi"],
          ["project-media", "Media", `${media.length} file tersimpan`],
        ].map(([id, label, detail], index) => (
          <a
            key={id}
            href={`#${id}`}
            className={`${styles.editorNavItem} ${activeSection === id ? styles.editorNavItemActive : ""}`}
            aria-current={activeSection === id ? "location" : undefined}
            onClick={() => setActiveSection(id)}
          >
            <span className={styles.editorNavNumber}>{String(index + 1).padStart(2, "0")}</span>
            <span><strong>{label}</strong><small>{detail}</small></span>
          </a>
        ))}
      </nav>
      <section id="project-info" className={styles.editorSection}>
        <header className={styles.editorSectionHead}>
          <span>01 / Identitas</span>
          <h3>Informasi proyek</h3>
          <p>Nama proyek, client, URL portofolio, dan status tayang.</p>
        </header>
      <div className={styles.grid2}>
        <Field label="Judul *">
          <input
            name="title"
            placeholder="Contoh: GaragePlug Indonesia"
            value={project.title}
            onChange={(e) => handleTitleChange(e.target.value)}
            required
          />
        </Field>
        <Field label="Client *">
          <input
            name="client"
            placeholder="Contoh: PT. Era Automotive Revolution"
            value={project.client}
            onChange={(e) => set("client", e.target.value)}
            required
          />
        </Field>
        <Field label="Slug internal *">
          <input
            name="slug"
            placeholder="otomatis dari judul"
            value={project.slug}
            onChange={(e) => set("slug", slugify(e.target.value))}
            required
          />
          <small className={styles.editorHelp}>Dibuat dari judul; bisa diubah jika perlu.</small>
        </Field>
        <Field label="Slug URL *">
          <input
            name="routeSlug"
            placeholder="otomatis dari judul (/work/slug-url)"
            value={project.routeSlug}
            onChange={(e) => set("routeSlug", slugify(e.target.value))}
            required
          />
          <small className={styles.editorHelp}>Alamat publik: /work/{project.routeSlug || "slug-proyek"}</small>
        </Field>
        <Field label="Tahun">
          <input value={project.year} onChange={(e) => set("year", e.target.value)} />
        </Field>
        <Field label="Kategori">
          <input value={project.category} onChange={(e) => set("category", e.target.value)} />
        </Field>
        <Field label="Industri">
          <select value={project.industry} onChange={(e) => set("industry", e.target.value as AdminProject["industry"])}>
            {industries.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </Field>
        <Field label="Status">
          <select value={project.status} onChange={(e) => set("status", e.target.value as Status)}>
            <option value="draft">Draft</option>
            <option value="published">Published</option>
            <option value="archived">Archived</option>
          </select>
          {!project.coverImage?.trim() && (
            <small className={styles.editorWarning}>
              Proyek baru atau draft perlu cover sebelum tayang. Proyek lama yang sudah tayang tanpa cover tetap bisa diedit; unggah cover sebelum menurunkannya ke draft.
            </small>
          )}
        </Field>
      </div>
      </section>
      <section id="project-video" className={`${styles.section} ${styles.editorSection}`}>
        <header className={styles.editorSectionHead}>
          <span>02 / Video</span>
          <h3>Video proyek</h3>
          <p>Opsional. Tambahkan video YouTube, Vimeo, atau file MP4.</p>
        </header>
        <div className={styles.grid2}>
          <Field label="Tipe video">
            <select value={video.type} onChange={(e) => setVideo({ type: e.target.value as "youtube" | "vimeo" | "file" })}>
              <option value="youtube">YouTube</option>
              <option value="vimeo">Vimeo</option>
              <option value="file">File (MP4)</option>
            </select>
          </Field>
          <Field label="Link video (URL, ID, atau /projects/... .mp4)">
            <input
              placeholder={
                video.type === "youtube"
                  ? "https://youtube.com/watch?v=... , /shorts/... , atau ID video"
                  : video.type === "vimeo"
                  ? "https://vimeo.com/... atau ID video"
                  : "/projects/[slug]/video.mp4"
              }
              value={video.src}
              onChange={(e) => setVideo({ src: e.target.value })}
            />
          </Field>
          <Field label="URL poster (opsional)" className={styles.wide}>
            <input
              placeholder="/projects/[slug]/poster.jpg"
              value={video.poster || ""}
              onChange={(e) => setVideo({ poster: e.target.value })}
            />
          </Field>
          <Field label="Aspect ratio video (opsional)">
            <input
              placeholder="9 / 16"
              value={video.aspectRatio || ""}
              onChange={(e) => setVideo({ aspectRatio: e.target.value })}
            />
          </Field>
        </div>
      </section>
      <section id="project-settings" className={`${styles.section} ${styles.editorSection}`}>
        <header className={styles.editorSectionHead}>
          <span>03 / Klasifikasi</span>
          <h3>Kategori & penempatan</h3>
          <p>Pilih layanan terkait dan lokasi proyek di halaman website.</p>
        </header>
        <div className={styles.checkGrid}>
          {disciplines.map((item) => (
            <label className={styles.check} key={item}>
              <input
                type="checkbox"
                checked={safeDisciplines.includes(item)}
                onChange={(e) =>
                  set(
                    "disciplines",
                    e.target.checked ? [...safeDisciplines, item] : safeDisciplines.filter((value) => value !== item)
                  )
                }
              />
              {item}
            </label>
          ))}
          <label className={styles.check}>
            <input type="checkbox" checked={!!project.featured} onChange={(e) => set("featured", e.target.checked)} />
            Featured
          </label>
          <label className={styles.check}>
            <input
              type="checkbox"
              checked={project.homepageVisible !== false}
              onChange={(e) => set("homepageVisible", e.target.checked)}
            />
            Tampilkan di homepage
          </label>
        </div>
        <div className={styles.grid2} style={{ marginTop: 18 }}>
          <Field label="Tags, satu per baris">
            <textarea value={(project.tags || []).join("\n")} onChange={(e) => set("tags", split(e.target.value))} />
          </Field>
          <Field label="Scope, satu per baris">
            <textarea
              value={(details.scope || []).join("\n")}
              onChange={(e) => set("details", { ...details, scope: split(e.target.value) })}
            />
          </Field>
          <Field label="Priority (makin tinggi, makin awal)" className={styles.wide}>
            <input
              type="number"
              value={project.priority || 0}
              onChange={(e) => set("priority", Number(e.target.value) || 0)}
            />
          </Field>
        </div>
      </section>
      <section id="project-case" className={`${styles.section} ${styles.editorSection}`}>
        <header className={styles.editorSectionHead}>
          <span>04 / Cerita</span>
          <h3>Konten studi kasus</h3>
          <p>Ringkasan, konteks tantangan, dan solusi proyek.</p>
        </header>
        <div className={styles.grid2}>
          <Field label="Ringkasan proyek" className={styles.wide}>
            <textarea value={project.shortDescription} onChange={(e) => set("shortDescription", e.target.value)} />
          </Field>
          <Field label="Deskripsi proyek" className={styles.wide}>
            <textarea value={project.description} onChange={(e) => set("description", e.target.value)} />
          </Field>
          <Field label="Tantangan">
            <textarea
              value={details.challenge || ""}
              onChange={(e) => set("details", { ...details, challenge: e.target.value })}
            />
          </Field>
          <Field label="Solusi">
            <textarea
              value={details.solution || ""}
              onChange={(e) => set("details", { ...details, solution: e.target.value })}
            />
          </Field>
        </div>
      </section>
      <section id="project-media" className={styles.section + " " + styles.editorSection + " " + styles.mediaManager}>
        <div className={styles.mediaSectionHead}>
          <div><div className={styles.eyebrow}>05 / Aset</div><h3>Media proyek</h3><p>Atur gambar utama, materi pendukung, dan slide studi kasus di satu tempat.</p></div>
          <span className={styles.mediaCount}>{media.length} aset tersimpan</span>
        </div>
        {!project.id ? <div className={styles.mediaEmpty}>Simpan proyek dahulu sebelum menambahkan gambar.</div> : <>
          <div className={styles.mediaUploadGroup}>
            <div className={styles.mediaGroupHeading}><div><strong>Mulai dari cover</strong><span>Cover tampil sebagai gambar utama pada kartu portofolio dan halaman proyek.</span></div></div>
            <div className={styles.mediaCoverPanel}>
              <div
                className={styles.mediaCoverPreview}
                onPointerDown={(event) => { if (coverPreview && !busy) { event.currentTarget.setPointerCapture(event.pointerId); updateCoverFocus(event); } }}
                onPointerMove={(event) => { if (event.currentTarget.hasPointerCapture(event.pointerId)) updateCoverFocus(event); }}
                aria-label="Pratinjau cover 16:9. Klik atau geser untuk memilih titik fokus."
                role="group"
              >
                {coverPreview ? <img src={coverPreview} alt={coverMedia?.altText || project.title || "Cover proyek"} width={640} height={360} draggable={false} style={{ objectPosition: project.gridCoverPosition || "center" }} /> : <div className={styles.mediaCoverPlaceholder}><strong>Belum ada cover</strong><span>Tambahkan gambar utama agar proyek tampil lengkap.</span></div>}
                {coverPreview && <span className={styles.coverFocusMarker} style={{ left: `${coverPosition.x}%`, top: `${coverPosition.y}%` }} aria-hidden="true" />}
                <span className={styles.mediaCoverBadge}>{coverPreview ? "Pratinjau cover 16:9" : "Belum diatur 16:9"}</span>
              </div>
              <div className={styles.mediaCoverAction}>
                <MediaUpload
                  type="cover"
                  busy={busy}
                  onUpload={(files) => onUpload(project, "cover", files)}
                  onReplace={coverMedia ? (file) => onReplaceMedia(project, coverMedia, file) : undefined}
                />
                <div className={styles.coverFitControls}>
                  <div className={styles.coverFitHeading}><strong>Atur titik fokus</strong><span>Klik atau geser pada pratinjau 16:9 untuk melihat potongan secara langsung.</span></div>
                  {coverMedia?.width && coverMedia.height ? <p>Ukuran file: {coverMedia.width} x {coverMedia.height} px</p> : null}
                  <label>Fokus horizontal <output>{coverPosition.x}%</output><input type="range" min="0" max="100" step="1" value={coverPosition.x} disabled={busy || !coverPreview} onChange={(event) => set("gridCoverPosition", `${event.target.value}% ${coverPosition.y}%`)} /></label>
                  <label>Fokus vertikal <output>{coverPosition.y}%</output><input type="range" min="0" max="100" step="1" value={coverPosition.y} disabled={busy || !coverPreview} onChange={(event) => set("gridCoverPosition", `${coverPosition.x}% ${event.target.value}%`)} /></label>
                  <p>Pratinjau berubah langsung. Simpan proyek untuk menerapkan perubahan.</p>
                </div>
              </div>
            </div>
          </div>
          <div className={styles.mediaUploadGroup}>
            <div className={styles.mediaGroupHeading}><div><strong>Gambar pendukung</strong><span>Hover image untuk efek interaksi; galeri untuk dokumentasi tambahan.</span></div></div>
            <div className={styles.mediaSecondaryGrid}>
              {[
                { type: "hover", items: hoverMedia },
                { type: "gallery", items: galleryMedia },
              ].map(({ type, items }) => (
                <div key={type} className={styles.mediaSupportingCard}>
                  <span className={styles.mediaSupportingCount}>{items.length} file tersimpan</span>
                  <MediaUpload type={type} busy={busy} onUpload={(files) => onUpload(project, type, files)} />
                  <MediaPreviewStrip items={items} label={type === "hover" ? "Hover image" : "Galeri proyek"} />
                </div>
              ))}
            </div>
          </div>
          <details className={styles.deckPanel}>
            <summary className={styles.mediaDisclosureSummary}>
              <span><strong>Slide studi kasus</strong><small>Tambahkan gambar atau buat slide dari PDF.</small></span>
              <MediaPreviewStrip items={deckMedia} label="Slide studi kasus" className={styles.mediaDeckSummaryPreview} />
              <span className={styles.mediaDisclosureCount}>{deckCount} slide</span>
            </summary>
            <div className={styles.deckBody}>
              <p>Seret untuk mengurutkan. Klik kanan atau pilih Aksi untuk memindahkan atau menghapus slide.</p>
              <div className={styles.deckControls}>
                <label className={styles.deckAdd} aria-disabled={busy}>
                  <span>{busy ? "Mengunggah..." : "+ Tambah slide"}</span><small>Tambah satu atau beberapa gambar di akhir urutan.</small>
                  <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={busy} className={styles.uploadInput} onChange={(event) => { const files = Array.from(event.target.files || []); if (files.length) onUpload(project, "deck", files); event.target.value = ""; }} />
                </label>
                <div className={styles.deckActions}>
                  <label className={styles.deckReplace} aria-disabled={busy}>
                    <span>{busy ? "Memproses…" : "Ganti seluruh slide"}</span><small>Menghapus urutan deck lama dan menggantinya dengan file pilihan.</small>
                    <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={busy} className={styles.uploadInput} onChange={(event) => { const files = Array.from(event.target.files || []); if (files.length) onReplaceDeck(project, files); event.target.value = ""; }} />
                  </label>
                  <label className={styles.deckPdf} aria-disabled={busy}>
                    <span>{busy ? "Memproses…" : "Render dari PDF"}</span><small>Mengganti deck lama dengan halaman PDF yang dirender.</small>
                    <input type="file" accept="application/pdf" disabled={busy} className={styles.uploadInput} onChange={(event) => { const file = event.target.files?.[0]; if (file) onUploadDeckPdf(project, file); event.target.value = ""; }} />
                  </label>
                </div>
              </div>
              {!deckMedia.length ? <div className={styles.mediaEmpty}>Belum ada slide. Tambahkan gambar atau render halaman dari PDF.</div> : <div className={styles.deckSlideGrid} role="list" aria-label="Urutan slide studi kasus">
                {deckMedia.map((item, index) => (
                  <article
                    key={item.id}
                    className={[styles.deckSlide, draggingMediaId === item.id ? styles.deckSlideDragging : ""].filter(Boolean).join(" ")}
                    role="listitem"
                    draggable={!busy}
                    onDragStart={(event) => startMediaDrag(event, item)}
                    onDragOver={(event) => { event.preventDefault(); event.dataTransfer.dropEffect = "move"; }}
                    onDrop={(event) => dropMedia(event, "deck", index)}
                    onDragEnd={() => setDraggingMediaId(null)}
                    onContextMenu={openMediaActions}
                  >
                    <img src={item.url} alt={item.altText || `Slide ${index + 1}`} width={240} height={150} loading="lazy" />
                    <div className={styles.deckSlideMeta}><strong>Slide {index + 1}</strong><span title={item.filename}>{item.filename}</span></div>
                    <div className={styles.deckSlideActions}>
                      <MediaActionMenu
                        label={`slide ${index + 1}`}
                        disabled={busy}
                        firstDisabled={index === 0}
                        lastDisabled={index === deckMedia.length - 1}
                        onFirst={() => onReorderMedia(project, item, 0)}
                        onLast={() => onReorderMedia(project, item, deckMedia.length - 1)}
                        onDelete={() => onDeleteMedia(project, item)}
                      />
                    </div>
                  </article>
                ))}
              </div>}
            </div>
          </details>
          <details className={styles.mediaLibrary}>
            <summary className={styles.mediaDisclosureSummary}>
              <span><strong>Kelola semua file</strong><small>Seret kartu untuk urutkan; klik kanan atau pilih Aksi untuk memindahkan atau menghapus aset.</small></span>
              <span className={styles.mediaDisclosureCount}>{media.length} aset</span>
            </summary>
            <div className={styles.mediaLibraryContent}>
              {project.coverImage && typeof project.coverImage === "string" && project.coverImage.startsWith("/projects/") && <button className={styles.secondary} disabled={busy} onClick={() => onMigrate(project)}>Pindahkan media lama ke S3</button>}
              {!media.length ? <div className={styles.mediaEmpty}>Belum ada file tersimpan. Unggah cover atau gambar pendukung terlebih dahulu.</div> : <div className={styles.mediaInventory}>
                {mediaTypes.map((type) => {
                  const group = mediaForType(type);
                  const typeLabel = ({ cover: "Cover", hover: "Hover", gallery: "Galeri", deck: "Slide deck" } as Record<string, string>)[type] || type;
                  return <details key={type} className={styles.mediaGroup}>
                    <summary className={styles.mediaGroupSummary}><strong>{typeLabel}</strong><span>{group.length} file</span></summary>
                    <div className={styles.mediaAssetGrid}>{group.map((item, index) => (
                      <article
                        key={item.id}
                        className={[styles.mediaAsset, draggingMediaId === item.id ? styles.deckSlideDragging : ""].filter(Boolean).join(" ")}
                        draggable={!busy}
                        onDragStart={(event) => startMediaDrag(event, item)}
                        onDragOver={(event) => { event.preventDefault(); event.dataTransfer.dropEffect = "move"; }}
                        onDrop={(event) => dropMedia(event, type, index)}
                        onDragEnd={() => setDraggingMediaId(null)}
                        onContextMenu={openMediaActions}
                      >
                        <a className={styles.mediaPreview} href={item.url} target="_blank" rel="noreferrer" aria-label={"Buka pratinjau " + item.filename}><img src={item.url} alt="" width={64} height={52} loading="lazy" /></a>
                        <div className={styles.mediaAssetDetails}><strong title={item.filename}>{item.filename}</strong><span className={styles.mediaAssetMeta}>Urutan {index + 1}</span><details className={styles.altDetails}><summary>Alt text</summary><MediaAltInput key={item.id} item={item} disabled={busy} onSave={(altText) => onSaveAlt(project, item, altText)} /></details></div>
                        <div className={styles.mediaAssetActions}>
                          <label className={styles.assetReplace} aria-disabled={busy}>Ganti<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} className={styles.uploadInput} onChange={(event) => { const file = event.target.files?.[0]; if (file) onReplaceMedia(project, item, file); event.target.value = ""; }} /></label>
                          <MediaActionMenu
                            label={item.filename}
                            disabled={busy}
                            firstDisabled={index === 0}
                            lastDisabled={index === group.length - 1}
                            onFirst={() => onReorderMedia(project, item, 0)}
                            onLast={() => onReorderMedia(project, item, group.length - 1)}
                            onDelete={() => onDeleteMedia(project, item)}
                          />
                        </div>
                      </article>
                    ))}</div>
                  </details>;
                })}
              </div>}
            </div>
          </details>
        </>}
      </section>
      <div className={styles.footerActions}>
        <div>{project.id && <button type="button" className={styles.danger} disabled={busy} onClick={() => onDelete(project)}>Hapus proyek</button>}</div>
        <div className={styles.editorSaveActions}>
          <button type="button" className={styles.ghost} onClick={onBack}>
            Batal
          </button>
          <button type="button" className={styles.primary} disabled={busy} onClick={() => onSave(project)}>
            {busy ? "Menyimpan…" : "Simpan perubahan"}
          </button>
        </div>
      </div>
    </div>
  );
}
