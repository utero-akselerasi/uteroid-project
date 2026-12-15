"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import AdminShell from "./AdminShell";
import { api, uploadMediaFile } from "./adminApi";
import { useAdmin } from "./AdminContext";
import { formatBytes, type GlobalMediaItem } from "./MediaPickerModal";
import styles from "./AdminCms.module.css";

export default function MediaLibraryClient() {
  const { authenticated, csrfToken, notify, requestConfirm } = useAdmin();
  const [items, setItems] = useState<GlobalMediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadFolder, setUploadFolder] = useState<"site" | "banners" | "campaign" | "documents">("site");
  const [query, setQuery] = useState("");
  const [folderFilter, setFolderFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [previewItem, setPreviewItem] = useState<GlobalMediaItem | null>(null);

  const loadMedia = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api("admin/media");
      setItems(Array.isArray(res?.items) ? res.items : []);
    } catch (err) {
      notify.error(err instanceof Error ? err.message : "Gagal memuat Media Library.");
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    if (authenticated) void loadMedia();
  }, [authenticated, loadMedia]);

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (folderFilter !== "all" && item.folder !== folderFilter) return false;
      if (typeFilter === "image" && !item.contentType.startsWith("image/")) return false;
      if (typeFilter === "video" && !item.contentType.startsWith("video/")) return false;
      if (typeFilter === "pdf" && item.contentType !== "application/pdf") return false;
      if (query.trim()) {
        const q = query.toLowerCase();
        if (
          !item.filename.toLowerCase().includes(q) &&
          !item.key.toLowerCase().includes(q) &&
          !(item.usedIn || []).some((u) => u.toLowerCase().includes(q))
        ) {
          return false;
        }
      }
      return true;
    });
  }, [items, folderFilter, typeFilter, query]);

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploading(true);
    let successCount = 0;
    try {
      for (const file of files) {
        const targetFolder =
          file.type === "application/pdf"
            ? "documents"
            : file.type.startsWith("video/")
              ? "campaign"
              : uploadFolder;
        await uploadMediaFile(file, targetFolder);
        successCount++;
      }
      notify.success(`${successCount} file berhasil diunggah.`);
      await loadMedia();
    } catch (err) {
      notify.error(err instanceof Error ? err.message : "Sebagian upload gagal.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function handleCopyUrl(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      notify.success("URL media disalin ke clipboard.");
    } catch {
      notify.warning("Gagal menyalin URL.");
    }
  }

  async function handleDelete(item: GlobalMediaItem) {
    const hasUsages = item.usedIn && item.usedIn.length > 0;
    const confirmed = await requestConfirm({
      title: hasUsages ? "Media Sedang Digunakan!" : "Hapus Media?",
      message: hasUsages
        ? `File "${item.filename}" sedang digunakan di: ${item.usedIn.join(", ")}. Menghapusnya dapat memutus tampilan di halaman tersebut. Tetap hapus?`
        : `Apakah Anda yakin ingin menghapus "${item.filename}" dari penyimpanan?`,
      confirmLabel: hasUsages ? "Hapus Paksa" : "Hapus",
      destructive: true,
    });
    if (!confirmed) return;
    try {
      await api(
        `admin/media?key=${encodeURIComponent(item.key)}${hasUsages ? "&force=true" : ""}`,
        { method: "DELETE" },
        csrfToken,
      );
      setItems((prev) => prev.filter((x) => x.key !== item.key));
      notify.success("Media berhasil dihapus.");
    } catch (err) {
      notify.error(err instanceof Error ? err.message : "Gagal menghapus media.");
    }
  }

  return (
    <AdminShell
      title="Perpustakaan Media"
      subtitle="Temukan dan kelola gambar, video, serta dokumen yang digunakan di website."
      breadcrumbs={[{ label: "Media Library" }]}
      actions={
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <select
            className={styles.select}
            style={{ width: 145 }}
            value={uploadFolder}
            onChange={(e) => setUploadFolder(e.target.value as any)}
          >
            <option value="site">Folder: Site</option>
            <option value="banners">Folder: Banners</option>
            <option value="campaign">Folder: Campaign</option>
            <option value="documents">Folder: Documents</option>
          </select>
          <label className={styles.btnPrimary} style={{ cursor: uploading ? "wait" : "pointer" }}>
            {uploading ? "Mengunggah…" : "+ Unggah Media"}
            <input
              type="file"
              multiple
              hidden
              disabled={uploading}
              accept="image/png,image/jpeg,image/webp,video/mp4,application/pdf"
              onChange={handleUpload}
            />
          </label>
        </div>
      }
    >
      {/* Filters */}
      <div className={styles.card}>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          <input
            className={styles.input}
            style={{ flex: "1 1 260px" }}
            placeholder="Cari nama file, key, atau halaman pengguna…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select className={styles.select} style={{ width: 170 }} value={folderFilter} onChange={(e) => setFolderFilter(e.target.value)}>
            <option value="all">Semua Folder</option>
            <option value="site">Site</option>
            <option value="banners">Banners</option>
            <option value="campaign">Campaign</option>
            <option value="projects">Projects</option>
            <option value="documents">Documents</option>
          </select>
          <select className={styles.select} style={{ width: 150 }} value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
            <option value="all">Semua Tipe</option>
            <option value="image">Gambar</option>
            <option value="video">Video MP4</option>
            <option value="pdf">Dokumen PDF</option>
          </select>
        </div>
      </div>

      {/* Media Grid */}
      {loading ? (
        <div className={styles.card}>Memuat aset media…</div>
      ) : filtered.length === 0 ? (
        <div className={styles.emptyState}>
          <h2 className={styles.emptyStateTitle}>Aset tidak ditemukan</h2>
          <p>Ubah pencarian atau filter, atau unggah gambar, video, dan dokumen baru.</p>
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 16 }}>
          {filtered.map((item) => (
          <div key={item.key} className={`${styles.card} ${styles.mediaCard}`}>
            <button type="button" className={styles.mediaPreviewButton} onClick={() => setPreviewItem(item)} aria-label={`Pratinjau ${item.filename}`}>
                {item.contentType.startsWith("image/") ? (
                <img src={item.url} alt="" loading="lazy" />
                ) : item.contentType.startsWith("video/") ? (
                <video src={item.url} preload="metadata" muted />
                ) : (
                <span className={styles.mediaFileIcon}>PDF</span>
                )}
              {item.contentType.startsWith("video/") && <span className={styles.mediaFileType}>VIDEO</span>}
            </button>

              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={item.filename}>
                  {item.filename}
                </div>
              <div className={styles.mediaMetadata}>
                <span>{item.contentType.startsWith("image/") ? "Gambar" : item.contentType.startsWith("video/") ? "Video" : "Dokumen"} · {item.folder}</span>
                <span>{formatBytes(item.size)}</span>
                </div>
              <div style={{ fontSize: 11, color: "#71717a", marginTop: 4 }}>
                Diunggah {item.lastModified ? new Date(item.lastModified).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }) : "tanggal tidak tersedia"}
              </div>
                {item.usedIn && item.usedIn.length > 0 ? (
                  <div style={{ marginTop: 6, fontSize: 11, color: "#047857", background: "#ecfdf5", padding: "3px 7px", borderRadius: 4 }}>
                    Dipakai di {item.usedIn.length} tempat
                  </div>
                ) : (
                  <div style={{ marginTop: 6, fontSize: 11, color: "#71717a" }}>Belum terhubung</div>
                )}
              </div>

              <div style={{ display: "flex", gap: 6 }}>
                <button type="button" className={`${styles.btnSecondary} ${styles.btnSm}`} style={{ flex: 1 }} onClick={() => void handleCopyUrl(item.url)}>
                  Salin URL
                </button>
                <button type="button" className={`${styles.btnDanger} ${styles.btnSm}`} onClick={() => void handleDelete(item)}>
                  Hapus
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Preview Modal */}
      {previewItem && (
        <div className={styles.modalBackdrop} onClick={() => setPreviewItem(null)}>
          <div className={`${styles.modalCard} ${styles.modalCardWide}`} onClick={(e) => e.stopPropagation()}>
            <div className={styles.cardHeader}>
              <div>
                <h3 className={styles.cardTitle}>{previewItem.filename}</h3>
                <p className={styles.cardDesc}>
                  {previewItem.contentType} · {formatBytes(previewItem.size)} · Diunggah {previewItem.lastModified ? new Date(previewItem.lastModified).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }) : "tanggal tidak tersedia"}
                </p>
              </div>
              <button type="button" className={styles.btnSecondary} onClick={() => setPreviewItem(null)}>
                Tutup
              </button>
            </div>
            <div style={{ background: "#f4f4f5", borderRadius: 8, padding: 16, textAlign: "center", marginBottom: 16 }}>
              {previewItem.contentType.startsWith("image/") ? (
                <img src={previewItem.url} alt={previewItem.filename} style={{ maxHeight: "55vh", maxWidth: "100%", margin: "0 auto" }} />
              ) : previewItem.contentType.startsWith("video/") ? (
                <video src={previewItem.url} controls style={{ maxHeight: "55vh", maxWidth: "100%", margin: "0 auto" }} />
              ) : (
                <a href={previewItem.url} target="_blank" rel="noopener noreferrer" className={styles.btnPrimary}>
                  Buka Dokumen PDF ↗
                </a>
              )}
            </div>
            <div style={{ fontSize: 12, color: "#52525b" }}>
              <strong>Penggunaan:</strong>{" "}
              {previewItem.usedIn?.length ? previewItem.usedIn.join(" · ") : "Tidak terdeteksi di project atau settings."}
            </div>
            <div className={styles.cardActions} style={{ justifyContent: "flex-end", marginTop: 16 }}>
              <button type="button" className={styles.btnSecondary} onClick={() => void handleCopyUrl(previewItem.url)}>Salin alamat media</button>
              <button type="button" className={styles.btnDanger} onClick={() => {
                void handleDelete(previewItem);
                setPreviewItem(null);
              }}>Hapus file</button>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
