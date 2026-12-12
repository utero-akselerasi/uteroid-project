"use client";

import React from "react";
import type { BlockType, PageBlock } from "@/lib/siteSettings";
import MediaField from "./MediaField";
import styles from "./AdminCms.module.css";

const BLOCK_CATALOG: { type: BlockType; label: string }[] = [
  { type: "heading", label: "Heading / Judul" },
  { type: "paragraph", label: "Paragraf" },
  { type: "image", label: "Gambar" },
  { type: "gallery", label: "Galeri Gambar" },
  { type: "video", label: "Video" },
  { type: "button", label: "Tombol" },
  { type: "externalLink", label: "Tautan Eksternal" },
  { type: "cardGrid", label: "Grid Kartu" },
  { type: "twoColumn", label: "2 Kolom" },
  { type: "threeColumn", label: "3 Kolom" },
  { type: "cta", label: "Banner CTA" },
  { type: "socialLinks", label: "Sosial Media" },
  { type: "spacer", label: "Jarak (Spacer)" },
  { type: "divider", label: "Garis Pemisah" },
];

function createBlock(type: BlockType, order: number): PageBlock {
  const base: PageBlock = {
    id: `blk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type,
    visible: true,
    order,
    align: "left",
    width: "standard",
  };
  if (type === "heading") return { ...base, heading: "Judul Bagian", headingLevel: "h2" };
  if (type === "paragraph" || type === "richText") return { ...base, text: "Tulis teks paragraf di sini." };
  if (type === "button" || type === "externalLink") return { ...base, buttonLabel: "Selengkapnya", buttonHref: "/work", buttonVariant: "primary" };
  if (type === "cta") return { ...base, heading: "Mulai Proyek Bersama Utero", text: "Diskusikan kebutuhan brand Anda dengan tim kami.", buttonLabel: "Hubungi Kami", buttonHref: "/contact" };
  if (type === "cardGrid") return { ...base, cards: [{ title: "Kartu 1", description: "Deskripsi singkat kartu." }] };
  if (type === "twoColumn") return { ...base, columns: [{ heading: "Kolom 1", text: "Konten kolom 1" }, { heading: "Kolom 2", text: "Konten kolom 2" }] };
  if (type === "threeColumn") return { ...base, columns: [{ heading: "Kolom 1", text: "" }, { heading: "Kolom 2", text: "" }, { heading: "Kolom 3", text: "" }] };
  if (type === "gallery") return { ...base, images: [] };
  if (type === "spacer") return { ...base, spacerHeight: "md" };
  return base;
}

export default function BlockBuilderEditor({
  blocks,
  onChange,
}: {
  blocks: PageBlock[];
  onChange: (next: PageBlock[]) => void;
}) {
  const updateBlock = (idx: number, patch: Partial<PageBlock>) => {
    onChange(blocks.map((b, i) => (i === idx ? { ...b, ...patch } : b)));
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {/* Add Block Palette */}
      <div style={{ background: "#f8f8fa", border: "1px dashed #d4d4d8", borderRadius: 8, padding: 12 }}>
        <div style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", color: "#52525b", marginBottom: 8 }}>
          + Tambah Blok Konten
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {BLOCK_CATALOG.map((item) => (
            <button
              key={item.type}
              type="button"
              className={`${styles.btnSecondary} ${styles.btnSm}`}
              onClick={() => onChange([...blocks, createBlock(item.type, blocks.length + 1)])}
            >
              + {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Block List */}
      {blocks.length === 0 ? (
        <div style={{ padding: 20, textAlign: "center", fontSize: 13, color: "#71717a", border: "1px solid #ececef", borderRadius: 8 }}>
          Belum ada blok. Klik salah satu tombol di atas untuk menambahkan konten.
        </div>
      ) : (
        blocks.map((block, idx) => (
          <div key={block.id} style={{ border: "1px solid #e4e4e7", borderRadius: 8, padding: 14, background: "#ffffff" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 12, paddingBottom: 8, borderBottom: "1px solid #f4f4f5", flexWrap: "wrap" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span className={styles.badge} style={{ background: "#f4f4f5", color: "#18181b" }}>
                  {BLOCK_CATALOG.find((c) => c.type === block.type)?.label || block.type}
                </span>
                <label style={{ fontSize: 12, display: "inline-flex", alignItems: "center", gap: 5 }}>
                  <input
                    type="checkbox"
                    checked={block.visible !== false}
                    onChange={(e) => updateBlock(idx, { visible: e.target.checked })}
                  />
                  Tampil
                </label>
              </div>
              <div style={{ display: "flex", gap: 6 }}>
                <button
                  type="button"
                  className={`${styles.btnSecondary} ${styles.btnSm}`}
                  disabled={idx === 0}
                  onClick={() => {
                    const next = [...blocks];
                    [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                    onChange(next.map((b, i) => ({ ...b, order: i + 1 })));
                  }}
                >
                  ↑
                </button>
                <button
                  type="button"
                  className={`${styles.btnSecondary} ${styles.btnSm}`}
                  disabled={idx === blocks.length - 1}
                  onClick={() => {
                    const next = [...blocks];
                    [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                    onChange(next.map((b, i) => ({ ...b, order: i + 1 })));
                  }}
                >
                  ↓
                </button>
                <button
                  type="button"
                  className={`${styles.btnSecondary} ${styles.btnSm}`}
                  onClick={() => {
                    const copy: PageBlock = {
                      ...block,
                      id: `blk-${Date.now()}-copy`,
                      order: blocks.length + 1,
                    };
                    onChange([...blocks, copy]);
                  }}
                >
                  Duplikat
                </button>
                <button
                  type="button"
                  className={`${styles.btnDanger} ${styles.btnSm}`}
                  onClick={() => onChange(blocks.filter((_, i) => i !== idx))}
                >
                  Hapus
                </button>
              </div>
            </div>

            {/* Common layout controls */}
            {block.type !== "spacer" && block.type !== "divider" && (
              <div className={styles.grid3}>
                <div className={styles.field}>
                  <label className={styles.fieldLabel}>Perataan Teks</label>
                  <select className={styles.select} value={block.align || "left"} onChange={(e) => updateBlock(idx, { align: e.target.value as any })}>
                    <option value="left">Kiri</option>
                    <option value="center">Tengah</option>
                    <option value="right">Kanan</option>
                  </select>
                </div>
                <div className={styles.field}>
                  <label className={styles.fieldLabel}>Lebar Konten</label>
                  <select className={styles.select} value={block.width || "standard"} onChange={(e) => updateBlock(idx, { width: e.target.value as any })}>
                    <option value="narrow">Sempit (Editorial)</option>
                    <option value="standard">Standar</option>
                    <option value="wide">Lebar (1400px)</option>
                    <option value="full">Penuh (100%)</option>
                  </select>
                </div>
                <div className={styles.field}>
                  <label className={styles.fieldLabel}>Warna Latar Blok (Opsional)</label>
                  <input className={styles.input} value={block.backgroundColor || ""} onChange={(e) => updateBlock(idx, { backgroundColor: e.target.value })} placeholder="Transparan atau #f5f5f5" />
                </div>
              </div>
            )}

            {/* Type-specific fields */}
            {block.type === "heading" && (
              <div className={styles.grid2}>
                <div className={styles.field}>
                  <label className={styles.fieldLabel}>Teks Heading</label>
                  <input className={styles.input} value={block.heading || ""} onChange={(e) => updateBlock(idx, { heading: e.target.value })} />
                </div>
                <div className={styles.field}>
                  <label className={styles.fieldLabel}>Level</label>
                  <select className={styles.select} value={block.headingLevel || "h2"} onChange={(e) => updateBlock(idx, { headingLevel: e.target.value as any })}>
                    <option value="h1">H1 (Sangat Besar)</option>
                    <option value="h2">H2 (Besar)</option>
                    <option value="h3">H3 (Sedang)</option>
                    <option value="h4">H4 (Kecil)</option>
                  </select>
                </div>
              </div>
            )}

            {(block.type === "paragraph" || block.type === "richText") && (
              <div className={styles.field}>
                <label className={styles.fieldLabel}>Isi Teks</label>
                <textarea className={styles.textarea} value={block.text || ""} onChange={(e) => updateBlock(idx, { text: e.target.value })} />
              </div>
            )}

            {block.type === "image" && (
              <>
                <MediaField label="Pilih Gambar" value={block.imageUrl || ""} onChange={(url) => updateBlock(idx, { imageUrl: url })} folder="site" />
                <div className={styles.grid2}>
                  <div className={styles.field}>
                    <label className={styles.fieldLabel}>Alt Text</label>
                    <input className={styles.input} value={block.imageAlt || ""} onChange={(e) => updateBlock(idx, { imageAlt: e.target.value })} />
                  </div>
                  <div className={styles.field}>
                    <label className={styles.fieldLabel}>Caption (Opsional)</label>
                    <input className={styles.input} value={block.caption || ""} onChange={(e) => updateBlock(idx, { caption: e.target.value })} />
                  </div>
                </div>
              </>
            )}

            {block.type === "video" && (
              <>
                <MediaField label="File Video (MP4)" value={block.videoUrl || ""} onChange={(url) => updateBlock(idx, { videoUrl: url })} folder="campaign" acceptType="video" />
                <MediaField label="Poster Video (Opsional)" value={block.videoPoster || ""} onChange={(url) => updateBlock(idx, { videoPoster: url })} folder="site" acceptType="image" />
              </>
            )}

            {(block.type === "button" || block.type === "externalLink") && (
              <div className={styles.grid3}>
                <div className={styles.field}>
                  <label className={styles.fieldLabel}>Label Tombol / Link</label>
                  <input className={styles.input} value={block.buttonLabel || ""} onChange={(e) => updateBlock(idx, { buttonLabel: e.target.value })} />
                </div>
                <div className={styles.field}>
                  <label className={styles.fieldLabel}>URL Tujuan</label>
                  <input className={styles.input} value={block.buttonHref || ""} onChange={(e) => updateBlock(idx, { buttonHref: e.target.value })} placeholder="https://... atau /work" />
                </div>
                {block.type === "button" && (
                  <div className={styles.field}>
                    <label className={styles.fieldLabel}>Gaya Tombol</label>
                    <select className={styles.select} value={block.buttonVariant || "primary"} onChange={(e) => updateBlock(idx, { buttonVariant: e.target.value as any })}>
                      <option value="primary">Primary (Utero Red)</option>
                      <option value="secondary">Secondary (Black)</option>
                      <option value="outline">Outline</option>
                    </select>
                  </div>
                )}
              </div>
            )}

            {block.type === "cta" && (
              <div className={styles.grid2}>
                <div className={styles.field}>
                  <label className={styles.fieldLabel}>Judul CTA</label>
                  <input className={styles.input} value={block.heading || ""} onChange={(e) => updateBlock(idx, { heading: e.target.value })} />
                </div>
                <div className={styles.field}>
                  <label className={styles.fieldLabel}>Subteks CTA</label>
                  <input className={styles.input} value={block.text || ""} onChange={(e) => updateBlock(idx, { text: e.target.value })} />
                </div>
                <div className={styles.field}>
                  <label className={styles.fieldLabel}>Teks Tombol</label>
                  <input className={styles.input} value={block.buttonLabel || ""} onChange={(e) => updateBlock(idx, { buttonLabel: e.target.value })} />
                </div>
                <div className={styles.field}>
                  <label className={styles.fieldLabel}>Link Tombol</label>
                  <input className={styles.input} value={block.buttonHref || ""} onChange={(e) => updateBlock(idx, { buttonHref: e.target.value })} />
                </div>
              </div>
            )}

            {(block.type === "twoColumn" || block.type === "threeColumn") && (
              <div className={block.type === "threeColumn" ? styles.grid3 : styles.grid2}>
                {(block.columns || []).map((col, cIdx) => (
                  <div key={cIdx} style={{ border: "1px solid #f1f1f4", padding: 10, borderRadius: 6 }}>
                    <div className={styles.field}>
                      <label className={styles.fieldLabel}>Judul Kolom {cIdx + 1}</label>
                      <input
                        className={styles.input}
                        value={col.heading || ""}
                        onChange={(e) => {
                          const val = e.target.value;
                          updateBlock(idx, {
                            columns: (block.columns || []).map((c, i) => (i === cIdx ? { ...c, heading: val } : c)),
                          });
                        }}
                      />
                    </div>
                    <div className={styles.field} style={{ marginBottom: 0 }}>
                      <label className={styles.fieldLabel}>Teks Kolom {cIdx + 1}</label>
                      <textarea
                        className={styles.textarea}
                        value={col.text || ""}
                        onChange={(e) => {
                          const val = e.target.value;
                          updateBlock(idx, {
                            columns: (block.columns || []).map((c, i) => (i === cIdx ? { ...c, text: val } : c)),
                          });
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {block.type === "cardGrid" && (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {(block.cards || []).map((card, cIdx) => (
                  <div key={cIdx} style={{ border: "1px solid #f1f1f4", padding: 10, borderRadius: 6 }}>
                    <div className={styles.grid2}>
                      <div className={styles.field}>
                        <label className={styles.fieldLabel}>Judul Kartu</label>
                        <input
                          className={styles.input}
                          value={card.title}
                          onChange={(e) => {
                            const val = e.target.value;
                            updateBlock(idx, {
                              cards: (block.cards || []).map((c, i) => (i === cIdx ? { ...c, title: val } : c)),
                            });
                          }}
                        />
                      </div>
                      <div className={styles.field}>
                        <label className={styles.fieldLabel}>Deskripsi Kartu</label>
                        <input
                          className={styles.input}
                          value={card.description}
                          onChange={(e) => {
                            const val = e.target.value;
                            updateBlock(idx, {
                              cards: (block.cards || []).map((c, i) => (i === cIdx ? { ...c, description: val } : c)),
                            });
                          }}
                        />
                      </div>
                    </div>
                    <MediaField
                      label="Gambar Kartu (Opsional)"
                      value={card.image || ""}
                      onChange={(url) =>
                        updateBlock(idx, {
                          cards: (block.cards || []).map((c, i) => (i === cIdx ? { ...c, image: url } : c)),
                        })
                      }
                      folder="site"
                    />
                  </div>
                ))}
                <button
                  type="button"
                  className={`${styles.btnSecondary} ${styles.btnSm}`}
                  style={{ alignSelf: "flex-start" }}
                  onClick={() =>
                    updateBlock(idx, {
                      cards: [...(block.cards || []), { title: "Kartu Baru", description: "Deskripsi kartu." }],
                    })
                  }
                >
                  + Tambah Kartu
                </button>
              </div>
            )}

            {block.type === "gallery" && (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {(block.images || []).map((img, iIdx) => (
                  <div key={iIdx} style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <input
                      className={styles.input}
                      value={img.url}
                      onChange={(e) => {
                        const val = e.target.value;
                        updateBlock(idx, {
                          images: (block.images || []).map((x, i) => (i === iIdx ? { ...x, url: val } : x)),
                        });
                      }}
                    />
                    <button
                      type="button"
                      className={`${styles.btnDanger} ${styles.btnSm}`}
                      onClick={() => updateBlock(idx, { images: (block.images || []).filter((_, i) => i !== iIdx) })}
                    >
                      Hapus
                    </button>
                  </div>
                ))}
                <MediaField
                  label="Tambah Gambar ke Galeri"
                  value=""
                  onChange={(url) => {
                    if (url) {
                      updateBlock(idx, { images: [...(block.images || []), { url, alt: "" }] });
                    }
                  }}
                  folder="site"
                />
              </div>
            )}

            {block.type === "spacer" && (
              <div className={styles.field}>
                <label className={styles.fieldLabel}>Tinggi Jarak</label>
                <select className={styles.select} value={block.spacerHeight || "md"} onChange={(e) => updateBlock(idx, { spacerHeight: e.target.value as any })}>
                  <option value="sm">Kecil</option>
                  <option value="md">Sedang</option>
                  <option value="lg">Besar</option>
                  <option value="xl">Sangat Besar</option>
                </select>
              </div>
            )}
          </div>
        ))
      )}
    </div>
  );
}
