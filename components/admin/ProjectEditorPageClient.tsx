"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { renderPdfPages } from "@/lib/pdfPages";
import AdminShell from "./AdminShell";
import { useAdmin } from "./AdminContext";
import { api, triggerSiteRevalidate } from "./adminApi";
import {
  emptyProject,
  ProjectEditor,
  type AdminProject,
  type MediaItem,
} from "./AdminDashboard";
import { normalizeListResponse } from "@/lib/admin-data";
import styles from "./AdminCms.module.css";
import legacyStyles from "./AdminDashboard.module.css";

export default function ProjectEditorPageClient({ id }: { id: string }) {
  const router = useRouter();
  const { authenticated, csrfToken, isDirty, setIsDirty, guardNavigation, notify, requestConfirm } = useAdmin();

  const isNew = id === "new";
  const [project, setProject] = useState<AdminProject | null>(isNew ? emptyProject() : null);
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(!isNew);
  const [busy, setBusy] = useState(false);

  const loadProject = useCallback(async () => {
    if (isNew) {
      setProject(emptyProject());
      setMedia([]);
      setLoading(false);
      setIsDirty(false);
      return;
    }
    setLoading(true);
    try {
      const data = await api(`admin/projects/${id}`);
      setProject(data);
      try {
        const mediaData = await api(`admin/projects/${id}/media`);
        setMedia(normalizeListResponse<MediaItem>(mediaData, "media"));
      } catch (err) {
        setMedia([]);
        notify.error(
          `Proyek termuat, tetapi daftar media gagal dimuat: ${err instanceof Error ? err.message : "format respons tidak valid."}`,
        );
      }
      setIsDirty(false);
    } catch (err) {
      notify.error(err instanceof Error ? err.message : "Gagal memuat data proyek.");
    } finally {
      setLoading(false);
    }
  }, [id, isNew, notify, setIsDirty]);

  useEffect(() => {
    if (authenticated) void loadProject();
  }, [authenticated, loadProject]);

  const handleChange = (next: AdminProject) => {
    if (!isDirty) notify.info("Perubahan terdeteksi. Simpan proyek untuk menerapkannya.");
    setProject(next);
    setIsDirty(true);
  };

  async function saveProject(p: AdminProject) {
    const requiredFields = [
      { name: "title", label: "Judul", value: p.title },
      { name: "client", label: "Client", value: p.client },
      { name: "slug", label: "Slug internal", value: p.slug },
      { name: "routeSlug", label: "Slug URL", value: p.routeSlug },
    ];
    const missingFields = requiredFields.filter((field) => !field.value.trim());
    if (missingFields.length) {
      notify.error(`Lengkapi field wajib: ${missingFields.map((field) => field.label).join(", ")}.`);
      const firstField = document.querySelector<HTMLInputElement>(`#project-info [name="${missingFields[0].name}"]`);
      firstField?.scrollIntoView({ behavior: "smooth", block: "center" });
      firstField?.focus({ preventScroll: true });
      return;
    }

    setBusy(true);
    try {
      const payload = {
        ...p,
        disciplines: Array.isArray(p.disciplines) && p.disciplines.length > 0 ? p.disciplines : ["identity"],
      };
      if (p.id) {
        const updated = await api(`admin/projects/${p.id}`, { method: "PUT", body: JSON.stringify(payload) }, csrfToken);
        setProject(updated);
        setMedia(Array.isArray(updated?.media) ? updated.media : media);
        setIsDirty(false);
        void triggerSiteRevalidate(["/", "/work", `/work/${updated.routeSlug || p.routeSlug}`]);
        notify.success("Perubahan proyek berhasil disimpan.");
      } else {
        const created = await api("admin/projects", { method: "POST", body: JSON.stringify(payload) }, csrfToken);
        if (!created?.id) throw new Error("Proyek tersimpan tanpa ID yang valid.");
        setProject(created);
        setMedia([]);
        setIsDirty(false);
        void triggerSiteRevalidate(["/", "/work"]);
        notify.success("Proyek baru berhasil dibuat.");
        router.replace(`/admin/projects/${created.id}`);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      const messages: Record<string, string> = {
        "slug, routeSlug, title, and client are required": "Judul, client, slug internal, dan slug URL wajib diisi.",
        "slug must use lowercase letters, digits and hyphens": "Slug hanya boleh memakai huruf kecil, angka, dan tanda hubung (-).",
        "project field exceeds maximum length": "Judul atau slug melewati batas panjang yang diizinkan.",
        "cover image is required before publishing": "Tambahkan cover sebelum mengubah status proyek menjadi Published.",
        "invalid status": "Status proyek tidak valid. Pilih Draft, Published, atau Archived.",
      };
      const errorMessage = message.includes("UNIQUE constraint failed")
        ? "Slug internal atau slug URL sudah dipakai proyek lain."
        : messages[message] || `Gagal menyimpan proyek${message ? `: ${message}` : ". Coba lagi."}`;
      notify.error(errorMessage);
    } finally {
      setBusy(false);
    }
  }

  async function deleteProject(p: AdminProject) {
    if (!p.id) return;
    const ok = await requestConfirm({
      title: `Hapus "${p.title}"?`,
      message: "Proyek akan dihapus dari tampilan publik.",
      confirmLabel: "Hapus Proyek",
      destructive: true,
    });
    if (!ok) return;
    setBusy(true);
    try {
      await api(`admin/projects/${p.id}`, { method: "DELETE" }, csrfToken);
      setIsDirty(false);
      void triggerSiteRevalidate(["/", "/work"]);
      notify.success("Project deleted successfully.");
      router.push("/admin/projects");
    } catch (err) {
      notify.error(err instanceof Error ? err.message : "Gagal menghapus proyek.");
    } finally {
      setBusy(false);
    }
  }

  async function reloadMedia(projectId: number) {
    const data = await api(`admin/projects/${projectId}/media`);
    const items = normalizeListResponse<MediaItem>(data, "media");
    setMedia(items);
    return items;
  }

  async function reloadProjectAndMedia(projectId: number) {
    const [projectData, mediaData] = await Promise.all([
      api(`admin/projects/${projectId}`),
      api(`admin/projects/${projectId}/media`),
    ]);
    setProject(projectData);
    setMedia(normalizeListResponse<MediaItem>(mediaData, "media"));
  }

  async function uploadMedia(p: AdminProject, type: string, files: File[]) {
    if (!p.id || files.length === 0) return;
    setBusy(true);
    try {
      let uploadedCoverUrl = "";
      for (const file of files) {
        const form = new FormData();
        form.set("mediaType", type);
        form.set("file", file);
        const uploaded = await api(`admin/projects/${p.id}/media`, { method: "POST", body: form }, csrfToken);
        if (type === "cover" && typeof uploaded?.url === "string") uploadedCoverUrl = uploaded.url;
      }
      if (uploadedCoverUrl) {
        setProject((current) => {
          if (!current || current.id !== p.id) return current;
          return { ...current, coverImage: uploadedCoverUrl, heroImage: uploadedCoverUrl };
        });
      }
      await reloadMedia(p.id);
      void triggerSiteRevalidate(["/", "/work", `/work/${p.routeSlug}`]);
      notify.success(`${files.length} media ${type} berhasil diunggah.`);
    } catch (err) {
      notify.error(err instanceof Error ? err.message : "Gagal mengunggah media.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteMedia(p: AdminProject, item: MediaItem) {
    if (!p.id) return;
    if (p.status === "published" && item.mediaType === "cover" && item.url === p.coverImage) {
      notify.error("Cover aktif proyek tayang tidak bisa dihapus. Unggah cover pengganti dulu, lalu hapus cover lama.");
      return;
    }
    const ok = await requestConfirm({
      title: "Hapus Media?",
      message: `Hapus file "${item.filename}" dari proyek ini?`,
      confirmLabel: "Hapus",
      destructive: true,
    });
    if (!ok) return;
    setBusy(true);
    try {
      await api(`admin/projects/${p.id}/media/${item.id}`, { method: "DELETE" }, csrfToken);
      await reloadProjectAndMedia(p.id);
      void triggerSiteRevalidate(["/work", `/work/${p.routeSlug}`]);
      notify.success("Media dihapus.");
    } catch (err) {
      try {
        await reloadProjectAndMedia(p.id);
      } catch {}
      notify.error(err instanceof Error ? err.message : "Gagal menghapus media.");
    } finally {
      setBusy(false);
    }
  }

  async function reorderMedia(p: AdminProject, item: MediaItem, targetIndex: number) {
    if (!p.id || busy) return;
    const reordered = media.filter((m) => m.mediaType === item.mediaType).sort((first, second) => first.sortOrder - second.sortOrder);
    const sourceIndex = reordered.findIndex((m) => m.id === item.id);
    if (sourceIndex < 0 || targetIndex < 0 || targetIndex >= reordered.length || targetIndex === sourceIndex) return;
    const [moved] = reordered.splice(sourceIndex, 1);
    reordered.splice(targetIndex, 0, moved);
    const saveOrder = (items: MediaItem[]) => api(
      `admin/projects/${p.id}/media/order`,
      { method: "PUT", body: JSON.stringify({ ids: items.map((m) => m.id) }) },
      csrfToken,
    );
    setBusy(true);
    try {
      try {
        await saveOrder(reordered);
      } catch (err) {
        if (!(err instanceof Error) || (err as Error & { status?: number }).status !== 409) throw err;
        const latest = await reloadMedia(p.id);
        const fresh = latest.filter((m) => m.mediaType === item.mediaType).sort((first, second) => first.sortOrder - second.sortOrder);
        const freshSourceIndex = fresh.findIndex((m) => m.id === item.id);
        if (freshSourceIndex < 0) throw err;
        const [freshMoved] = fresh.splice(freshSourceIndex, 1);
        fresh.splice(Math.min(targetIndex, fresh.length), 0, freshMoved);
        if (fresh.length > 1) await saveOrder(fresh);
      }
      await reloadMedia(p.id);
      notify.success("Urutan media diperbarui.");
    } catch (err) {
      try {
        await reloadMedia(p.id);
      } catch {}
      notify.error(err instanceof Error ? err.message : "Gagal mengubah urutan.");
    } finally {
      setBusy(false);
    }
  }

  async function migrateMedia(p: AdminProject) {
    if (!p.id) return;
    const ok = await requestConfirm({
      title: "Migrasi Aset Legacy?",
      message: "Impor aset lokal dari folder /projects/... ke penyimpanan S3 produksi?",
      confirmLabel: "Mulai Migrasi",
    });
    if (!ok) return;
    setBusy(true);
    try {
      const res = await api(`admin/projects/${p.id}/migrate-media`, { method: "POST" }, csrfToken);
      await reloadMedia(p.id);
      notify.success(`Migrasi selesai: ${res?.migrated ?? 0} file diimpor.`);
    } catch (err) {
      notify.error(err instanceof Error ? err.message : "Gagal melakukan migrasi.");
    } finally {
      setBusy(false);
    }
  }

  async function replaceMedia(p: AdminProject, item: MediaItem, file: File) {
    if (!p.id) return;
    setBusy(true);
    try {
      const form = new FormData();
      form.set("file", file);
      const replaced = await api(`admin/projects/${p.id}/media/${item.id}`, { method: "PUT", body: form }, csrfToken);
      if (item.mediaType === "cover" && typeof replaced?.url === "string") {
        setProject((current) => {
          if (!current || current.id !== p.id) return current;
          return { ...current, coverImage: replaced.url, heroImage: replaced.url };
        });
      }
      await reloadMedia(p.id);
      notify.success("File media berhasil diganti.");
    } catch (err) {
      notify.error(err instanceof Error ? err.message : "Gagal mengganti media.");
    } finally {
      setBusy(false);
    }
  }

  async function saveAlt(p: AdminProject, item: MediaItem, altText: string) {
    if (!p.id) return;
    try {
      await api(`admin/projects/${p.id}/media/${item.id}`, { method: "PATCH", body: JSON.stringify({ altText }) }, csrfToken);
      notify.success("Alt text disimpan.");
    } catch (err) {
      notify.error(err instanceof Error ? err.message : "Gagal menyimpan alt text.");
    }
  }

  async function replaceDeck(p: AdminProject, files: File[]) {
    if (!p.id || files.length === 0) return;
    setBusy(true);
    try {
      const form = new FormData();
      for (const file of files) form.append("files", file);
      await api(`admin/projects/${p.id}/deck`, { method: "POST", body: form }, csrfToken);
      await reloadMedia(p.id);
      void triggerSiteRevalidate(["/work", `/work/${p.routeSlug}`]);
      notify.success(`${files.length} slide deck diperbarui.`);
    } catch (err) {
      notify.error(err instanceof Error ? err.message : "Gagal mengganti deck.");
    } finally {
      setBusy(false);
    }
  }

  async function uploadDeckPdf(p: AdminProject, file: File) {
    if (!p.id) return;
    setBusy(true);
    try {
      const pages = await renderPdfPages(file);
      const form = new FormData();
      for (const page of pages) form.append("files", page);
      await api(`admin/projects/${p.id}/deck`, { method: "POST", body: form }, csrfToken);
      await reloadMedia(p.id);
      void triggerSiteRevalidate(["/work", `/work/${p.routeSlug}`]);
      notify.success(`PDF berhasil dikonversi menjadi ${pages.length} slide deck.`);
    } catch (err) {
      notify.error(err instanceof Error ? err.message : "Gagal memproses PDF.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminShell
      title={isNew ? "Proyek Baru" : project?.title || "Edit Proyek"}
      subtitle={isNew ? "Buat studi kasus portofolio baru." : `Slug: /work/${project?.routeSlug || ""}`}
      breadcrumbs={[{ label: "Work", href: "/admin/projects" }, { label: isNew ? "Baru" : project?.title || `#${id}` }]}
      backHref="/admin/projects"
    >
      {loading || !project ? (
        <div className={styles.card}>Memuat proyek…</div>
      ) : (
        <div className={legacyStyles.root} style={{ minHeight: "auto", background: "transparent", padding: 0 }}>
          <ProjectEditor
            project={project}
            media={media}
            busy={busy}
            onChange={handleChange}
            onSave={saveProject}
            onDelete={deleteProject}
            onDeleteMedia={deleteMedia}
            onReorderMedia={reorderMedia}
            onUpload={uploadMedia}
            onMigrate={migrateMedia}
            onReplaceMedia={replaceMedia}
            onSaveAlt={saveAlt}
            onReplaceDeck={replaceDeck}
            onUploadDeckPdf={uploadDeckPdf}
            onBack={() => guardNavigation(() => router.push("/admin/projects"))}
          />
        </div>
      )}
    </AdminShell>
  );
}
