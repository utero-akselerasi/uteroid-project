"use client";

import React, { useState } from "react";
import { uploadMediaFile } from "./adminApi";
import { useAdmin } from "./AdminContext";
import MediaPickerModal from "./MediaPickerModal";
import styles from "./AdminCms.module.css";

export default function MediaField({
  label,
  hint,
  value,
  onChange,
  folder = "site",
  acceptType = "image",
  placeholder = "/img/...",
}: {
  label: string;
  hint?: string;
  value: string;
  onChange: (url: string) => void;
  folder?: "site" | "banners" | "campaign" | "documents" | "videos";
  acceptType?: "all" | "image" | "video" | "pdf";
  placeholder?: string;
}) {
  const { notify } = useAdmin();
  const [uploading, setUploading] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadMediaFile(file, folder);
      onChange(url);
      notify.success("File uploaded successfully.");
    } catch (err) {
      notify.error(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  const isVideo = value.endsWith(".mp4") || acceptType === "video";
  const isPdf = value.endsWith(".pdf") || acceptType === "pdf";

  return (
    <div className={styles.field}>
      <label className={styles.fieldLabel}>{label}</label>
      <div style={{ display: "flex", gap: 10, alignItems: "flex-start", flexWrap: "wrap" }}>
        {value && !isPdf && (
          <div style={{ width: 72, height: 52, borderRadius: 6, overflow: "hidden", border: "1px solid #e4e4e7", background: "#f4f4f5", flexShrink: 0 }}>
            {isVideo ? (
              <video src={value} style={{ width: "100%", height: "100%", objectFit: "cover" }} muted />
            ) : (
              <img src={value} alt={label} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            )}
          </div>
        )}
        <div style={{ flex: 1, minWidth: 220, display: "flex", flexDirection: "column", gap: 8 }}>
          <input
            className={styles.input}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
          />
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <label className={`${styles.btnSecondary} ${styles.btnSm}`} style={{ cursor: uploading ? "wait" : "pointer" }}>
              {uploading ? "Mengunggah…" : "Unggah File"}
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
                onChange={handleFile}
              />
            </label>
            <button
              type="button"
              className={`${styles.btnSecondary} ${styles.btnSm}`}
              onClick={() => setPickerOpen(true)}
            >
              Pilih dari Media Library
            </button>
            {value && (
              <button
                type="button"
                className={`${styles.btnSecondary} ${styles.btnSm}`}
                onClick={() => onChange("")}
              >
                Kosongkan
              </button>
            )}
          </div>
        </div>
      </div>
      {hint && <span className={styles.fieldHint}>{hint}</span>}

      <MediaPickerModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={(url) => onChange(url)}
        acceptType={acceptType}
        defaultFolder={folder}
      />
    </div>
  );
}
