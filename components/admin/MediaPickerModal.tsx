"use client";

import React, { useEffect, useMemo, useState } from "react";
import { api, uploadMediaFile } from "./adminApi";
import { useAdmin } from "./AdminContext";
import styles from "./AdminCms.module.css";

export interface GlobalMediaItem {
  key: string;
  url: string;
  folder: string;
  filename: string;
  contentType: string;
  size: number;
  lastModified: string;
  usedIn: string[];
}

export function formatBytes(bytes: number): string {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let idx = 0;
  let val = bytes;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx++;
  }
  return `${val.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

export default function MediaPickerModal({
  open,
  onClose,
  onSelect,
  acceptType = "all",
  defaultFolder = "site",
}: {
  open: boolean;
  onClose: () => void;
  onSelect: (url: string, item?: GlobalMediaItem) => void;
  acceptType?: "all" | "image" | "video" | "pdf";
  defaultFolder?: "site" | "banners" | "campaign" | "documents" | "videos";
}) {
  const { notify } = useAdmin();
  const [items, setItems] = useState<GlobalMediaItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("");
  const [folder, setFolder] = useState<string>("all");
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);
    api("admin/media")
      .then((res) => {
        if (!active) return;
        setItems(Array.isArray(res?.items) ? res.items : []);
      })
      .catch(() => {
        if (active) setItems([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open]);

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (folder !== "all" && item.folder !== folder) return false;
      if (acceptType === "image" && !item.contentType.startsWith("image/")) return false;
      if (acceptType === "video" && !item.contentType.startsWith("video/")) return false;
      if (acceptType === "pdf" && item.contentType !== "application/pdf") return false;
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
  }, [items, folder, acceptType, query]);

  async function handleQuickUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const targetFolder =
        file.type === "application/pdf"
          ? "documents"
          : file.type.startsWith("video/")
            ? "campaign"
            : defaultFolder;
      const url = await uploadMediaFile(file, targetFolder);
      notify.success("File uploaded successfully.");
      onSelect(url);
      onClose();
    } catch (err) {
      notify.error(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  if (!open) return null;

  return (
    <div className={styles.modalBackdrop} role="dialog" aria-modal="true" aria-label="Pilih Media">
      <div className={`${styles.modalCard} ${styles.modalCardWide}`}>
        <div className={styles.cardHeader}>
          <div>
            <h2 className={styles.cardTitle}>Pilih atau Unggah Media</h2>
            <p className={styles.cardDesc}>Gunakan aset yang sudah ada di penyimpanan atau unggah file baru.</p>
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <label className={styles.btnPrimary} style={{ cursor: uploading ? "wait" : "pointer" }}>
              {uploading ? "Mengunggah…" : "+ Unggah Baru"}
              <input
                type="file"
                hidden
                disabled={uploading}
                accept={
                  acceptType === "image"
                    ? "image/png,image/jpeg,image/webp"
                    : acceptType === "video"
                      ? "video/mp4"
                      : acceptType === "pdf"
                        ? "application/pdf"
                        : "image/png,image/jpeg,image/webp,video/mp4,application/pdf"
                }
                onChange={handleQuickUpload}
              />
            </label>
            <button type="button" className={styles.btnSecondary} onClick={onClose}>
              Tutup
            </button>
          </div>
        </div>

        <div style={{ display: "flex", gap: 10, marginBottom: 16, flexWrap: "wrap" }}>
          <input
            className={styles.input}
            style={{ flex: "1 1 220px" }}
            placeholder="Cari nama file atau proyek…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select className={styles.select} style={{ width: 170 }} value={folder} onChange={(e) => setFolder(e.target.value)}>
            <option value="all">Semua Folder</option>
            <option value="site">Site</option>
            <option value="banners">Banners</option>
            <option value="campaign">Campaign</option>
            <option value="projects">Projects</option>
            <option value="documents">Documents</option>
          </select>
        </div>

        {loading ? (
          <p style={{ fontSize: 13, color: "#71717a" }}>Memuat daftar media…</p>
        ) : filtered.length === 0 ? (
          <div style={{ padding: 32, textAlign: "center", color: "#71717a", fontSize: 13, border: "1px dashed #d4d4d8", borderRadius: 8 }}>
            Tidak ada aset yang cocok. Unggah file baru menggunakan tombol di atas.
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))", gap: 12 }}>
            {filtered.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  onSelect(item.url, item);
                  onClose();
                }}
                style={{
                  border: "1px solid #e4e4e7",
                  borderRadius: 8,
                  padding: 8,
                  background: "#ffffff",
                  textAlign: "left",
                  cursor: "pointer",
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                }}
              >
                <div style={{ height: 110, background: "#f4f4f5", borderRadius: 6, overflow: "hidden", display: "grid", placeItems: "center" }}>
                  {item.contentType.startsWith("image/") ? (
                    <img src={item.url} alt={item.filename} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  ) : item.contentType.startsWith("video/") ? (
                    <span style={{ fontSize: 11, fontWeight: 700, color: "#52525b" }}>MP4 VIDEO</span>
                  ) : (
                    <span style={{ fontSize: 11, fontWeight: 700, color: "#c91a1f" }}>PDF DOC</span>
                  )}
                </div>
                <div style={{ fontSize: 11, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {item.filename}
                </div>
                <div style={{ fontSize: 10, color: "#71717a" }}>
                  {item.folder} · {formatBytes(item.size)}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
