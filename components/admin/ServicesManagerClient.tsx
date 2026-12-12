"use client";

import React, { useEffect, useState } from "react";
import AdminShell from "./AdminShell";
import { useAdmin } from "./AdminContext";
import MediaField from "./MediaField";
import { servicesData } from "@/lib/services";
import type { ServiceItemConfig } from "@/lib/siteSettings";
import styles from "./AdminCms.module.css";

function seedServicesFromStatic(serviceImages: Record<string, string>): ServiceItemConfig[] {
  return servicesData.map((s, idx) => ({
    slug: s.slug,
    number: s.number,
    category: s.tagline,
    title: s.name,
    titleId: s.name,
    shortDescription: s.description,
    shortDescriptionId: s.description,
    description: s.overview,
    descriptionId: s.overview,
    image: serviceImages?.[s.slug] || s.image,
    deliverables: s.deliverables,
    deliverablesId: s.deliverables,
    ctaLabel: "Discuss Project",
    ctaHref: "/contact",
    visible: true,
    order: idx + 1,
  }));
}

export default function ServicesManagerClient() {
  const { settings, settingsLoading, savingSettings, saveSettings, setIsDirty, requestConfirm } = useAdmin();
  const [services, setServices] = useState<ServiceItemConfig[]>(() =>
    settings.servicesCatalog?.length
      ? settings.servicesCatalog
      : seedServicesFromStatic(settings.serviceImages || {}),
  );
  const [editingIdx, setEditingIdx] = useState<number | null>(null);

  useEffect(() => {
    if (settingsLoading) return;
    setServices(
      settings.servicesCatalog?.length
        ? settings.servicesCatalog
        : seedServicesFromStatic(settings.serviceImages || {}),
    );
    setIsDirty(false);
  }, [settings, settingsLoading, setIsDirty]);

  const markDirty = () => setIsDirty(true);

  const handleSave = async () => {
    const nextServiceImages: Record<string, string> = { ...(settings.serviceImages || {}) };
    for (const svc of services) {
      if (svc.slug && svc.image) {
        nextServiceImages[svc.slug] = svc.image;
      }
    }
    await saveSettings(
      {
        servicesCatalog: services.map((s, i) => ({ ...s, order: i + 1 })),
        serviceImages: nextServiceImages,
      },
      "Services saved & published.",
    );
  };

  const editing = editingIdx !== null ? services[editingIdx] : null;
  const updateEditing = (patch: Partial<ServiceItemConfig>) => {
    if (editingIdx === null) return;
    setServices((prev) => prev.map((s, i) => (i === editingIdx ? { ...s, ...patch } : s)));
    markDirty();
  };

  return (
    <AdminShell
      title="Services Management"
      subtitle="Tambah, edit, sembunyikan, atau atur urutan layanan beserta gambar, video, dan terjemahan EN/ID."
      breadcrumbs={[{ label: "Services" }]}
      actions={
        <>
          <button
            type="button"
            className={styles.btnSecondary}
            onClick={() => {
              const num = String(services.length + 1).padStart(2, "0");
              setServices((prev) => [
                ...prev,
                {
                  slug: `service-${Date.now().toString().slice(-4)}`,
                  number: num,
                  category: "Creative Practice",
                  title: "NEW SERVICE",
                  titleId: "LAYANAN BARU",
                  shortDescription: "Brief service summary.",
                  shortDescriptionId: "Ringkasan layanan.",
                  description: "",
                  descriptionId: "",
                  image: "/img/Services/brand.png",
                  deliverables: [],
                  deliverablesId: [],
                  ctaLabel: "Discuss Project",
                  ctaHref: "/contact",
                  visible: true,
                  order: prev.length + 1,
                },
              ]);
              setEditingIdx(services.length);
              markDirty();
            }}
          >
            + Tambah Service
          </button>
          <button type="button" className={styles.btnPrimary} onClick={handleSave} disabled={savingSettings}>
            {savingSettings ? "Menyimpan…" : "Simpan & Publikasikan"}
          </button>
        </>
      }
    >
      {editing ? (
        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <div>
              <h2 className={styles.cardTitle}>Edit Service: {editing.title}</h2>
              <p className={styles.cardDesc}>/services/{editing.slug}</p>
            </div>
            <button type="button" className={styles.btnSecondary} onClick={() => setEditingIdx(null)}>
              ← Kembali ke Daftar
            </button>
          </div>

          <div className={styles.grid3}>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Nomor</label>
              <input className={styles.input} value={editing.number} onChange={(e) => updateEditing({ number: e.target.value })} />
            </div>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Slug URL</label>
              <input className={styles.input} value={editing.slug} onChange={(e) => updateEditing({ slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-") })} />
            </div>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Kategori / Tagline</label>
              <input className={styles.input} value={editing.category || ""} onChange={(e) => updateEditing({ category: e.target.value })} />
            </div>
          </div>

          <div className={styles.grid2}>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Nama Layanan (EN)</label>
              <input className={styles.input} value={editing.title} onChange={(e) => updateEditing({ title: e.target.value })} />
            </div>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Nama Layanan (ID)</label>
              <input className={styles.input} value={editing.titleId || ""} onChange={(e) => updateEditing({ titleId: e.target.value })} />
            </div>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Deskripsi Singkat (EN)</label>
              <textarea className={styles.textarea} value={editing.shortDescription} onChange={(e) => updateEditing({ shortDescription: e.target.value })} />
            </div>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Deskripsi Singkat (ID)</label>
              <textarea className={styles.textarea} value={editing.shortDescriptionId || ""} onChange={(e) => updateEditing({ shortDescriptionId: e.target.value })} />
            </div>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Detail Lengkap (EN)</label>
              <textarea className={styles.textarea} value={editing.description} onChange={(e) => updateEditing({ description: e.target.value })} />
            </div>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Detail Lengkap (ID)</label>
              <textarea className={styles.textarea} value={editing.descriptionId || ""} onChange={(e) => updateEditing({ descriptionId: e.target.value })} />
            </div>
          </div>

          <MediaField
            label="Gambar Layanan"
            value={editing.image}
            onChange={(url) => updateEditing({ image: url })}
            folder="site"
            acceptType="image"
          />

          <MediaField
            label="Video Layanan (Opsional)"
            value={editing.videoUrl || ""}
            onChange={(url) => updateEditing({ videoUrl: url })}
            folder="campaign"
            acceptType="video"
          />

          <div className={styles.grid2}>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Teks Tombol CTA</label>
              <input className={styles.input} value={editing.ctaLabel || ""} onChange={(e) => updateEditing({ ctaLabel: e.target.value })} />
            </div>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Link Tujuan CTA</label>
              <input className={styles.input} value={editing.ctaHref || ""} onChange={(e) => updateEditing({ ctaHref: e.target.value })} />
            </div>
          </div>

          <label style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 13 }}>
            <input type="checkbox" checked={editing.visible} onChange={(e) => updateEditing({ visible: e.target.checked })} />
            Tampilkan layanan ini di website publik
          </label>
        </div>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Urutan</th>
                <th>Layanan</th>
                <th>Kategori</th>
                <th>Visibilitas</th>
                <th style={{ textAlign: "right" }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {services.map((svc, idx) => (
                <tr key={svc.slug}>
                  <td style={{ whiteSpace: "nowrap" }}>
                    <button
                      type="button"
                      className={`${styles.btnSecondary} ${styles.btnSm}`}
                      disabled={idx === 0}
                      onClick={() => {
                        setServices((prev) => {
                          const next = [...prev];
                          [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                          return next;
                        });
                        markDirty();
                      }}
                    >
                      ↑
                    </button>{" "}
                    <button
                      type="button"
                      className={`${styles.btnSecondary} ${styles.btnSm}`}
                      disabled={idx === services.length - 1}
                      onClick={() => {
                        setServices((prev) => {
                          const next = [...prev];
                          [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                          return next;
                        });
                        markDirty();
                      }}
                    >
                      ↓
                    </button>
                  </td>
                  <td>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      {svc.image && (
                        <img src={svc.image} alt={svc.title} style={{ width: 44, height: 32, objectFit: "cover", borderRadius: 4 }} />
                      )}
                      <div>
                        <div style={{ fontWeight: 700 }}>
                          {svc.number} — {svc.title}
                        </div>
                        <div style={{ fontSize: 11, color: "#71717a" }}>/services/{svc.slug}</div>
                      </div>
                    </div>
                  </td>
                  <td>{svc.category}</td>
                  <td>
                    <span className={`${styles.badge} ${svc.visible ? styles.badgePublished : styles.badgeArchived}`}>
                      {svc.visible ? "Visible" : "Hidden"}
                    </span>
                  </td>
                  <td style={{ textAlign: "right" }}>
                    <div style={{ display: "inline-flex", gap: 6 }}>
                      <button type="button" className={`${styles.btnSecondary} ${styles.btnSm}`} onClick={() => setEditingIdx(idx)}>
                        Edit
                      </button>
                      <button
                        type="button"
                        className={`${styles.btnDanger} ${styles.btnSm}`}
                        onClick={() => {
                          void requestConfirm({
                            title: `Hapus "${svc.title}"?`,
                            message: "Layanan akan dihapus dari daftar.",
                            confirmLabel: "Hapus",
                            destructive: true,
                          }).then((ok) => {
                            if (ok) {
                              setServices((prev) => prev.filter((_, i) => i !== idx));
                              markDirty();
                            }
                          });
                        }}
                      >
                        Hapus
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminShell>
  );
}
