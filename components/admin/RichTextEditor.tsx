"use client";

import React, { useEffect, useRef, useState } from "react";
import MediaPickerModal from "./MediaPickerModal";
import styles from "./AdminCms.module.css";

export default function RichTextEditor({
  value,
  onChange,
  placeholder = "Tulis konten artikel di sini…",
}: {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
}) {
  const editorRef = useRef<HTMLDivElement>(null);
  const [mediaOpen, setMediaOpen] = useState(false);

  useEffect(() => {
    if (!editorRef.current) return;
    if (editorRef.current.innerHTML !== value) {
      editorRef.current.innerHTML = value || "";
    }
  }, [value]);

  const exec = (cmd: string, arg?: string) => {
    editorRef.current?.focus();
    document.execCommand(cmd, false, arg);
    if (editorRef.current) {
      onChange(editorRef.current.innerHTML);
    }
  };

  const handleLink = () => {
    const url = window.prompt("Masukkan URL tautan (contoh: https://utero.id):", "https://");
    if (url && url.trim()) {
      exec("createLink", url.trim());
    }
  };

  return (
    <div style={{ border: "1px solid #d4d4d8", borderRadius: 8, overflow: "hidden", background: "#ffffff" }}>
      {/* Toolbar */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 4,
          padding: "8px 10px",
          background: "#f8f8f9",
          borderBottom: "1px solid #e4e4e7",
        }}
      >
        <button type="button" className={`${styles.btnSecondary} ${styles.btnSm}`} onClick={() => exec("formatBlock", "H2")}>
          H2
        </button>
        <button type="button" className={`${styles.btnSecondary} ${styles.btnSm}`} onClick={() => exec("formatBlock", "H3")}>
          H3
        </button>
        <button type="button" className={`${styles.btnSecondary} ${styles.btnSm}`} onClick={() => exec("formatBlock", "P")}>
          Paragraf
        </button>
        <button type="button" className={`${styles.btnSecondary} ${styles.btnSm}`} onClick={() => exec("bold")}>
          <strong>B</strong>
        </button>
        <button type="button" className={`${styles.btnSecondary} ${styles.btnSm}`} onClick={() => exec("italic")}>
          <em>I</em>
        </button>
        <button type="button" className={`${styles.btnSecondary} ${styles.btnSm}`} onClick={() => exec("insertUnorderedList")}>
          • List
        </button>
        <button type="button" className={`${styles.btnSecondary} ${styles.btnSm}`} onClick={() => exec("insertOrderedList")}>
          1. List
        </button>
        <button type="button" className={`${styles.btnSecondary} ${styles.btnSm}`} onClick={() => exec("formatBlock", "BLOCKQUOTE")}>
          “ Kutipan
        </button>
        <button type="button" className={`${styles.btnSecondary} ${styles.btnSm}`} onClick={handleLink}>
          Tautan
        </button>
        <button type="button" className={`${styles.btnSecondary} ${styles.btnSm}`} onClick={() => setMediaOpen(true)}>
          + Gambar
        </button>
      </div>

      {/* Editable Surface */}
      <div
        ref={editorRef}
        contentEditable
        suppressContentEditableWarning
        data-placeholder={placeholder}
        onInput={(e) => onChange((e.currentTarget as HTMLDivElement).innerHTML)}
        style={{
          minHeight: 240,
          padding: 16,
          fontSize: 14,
          lineHeight: 1.7,
          outline: "none",
        }}
      />

      <MediaPickerModal
        open={mediaOpen}
        onClose={() => setMediaOpen(false)}
        acceptType="image"
        defaultFolder="site"
        onSelect={(url) => {
          exec("insertImage", url);
        }}
      />
    </div>
  );
}
