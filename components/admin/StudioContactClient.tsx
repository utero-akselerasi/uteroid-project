"use client";

import React, { useEffect, useState } from "react";
import AdminShell from "./AdminShell";
import { useAdmin } from "./AdminContext";
import MediaField from "./MediaField";
import type { ContactsConfig, FooterConfig, PageBannersConfig, StudioConfig } from "@/lib/siteSettings";
import styles from "./AdminCms.module.css";

export default function StudioContactClient() {
  const { settings, settingsLoading, savingSettings, saveSettings, setIsDirty } = useAdmin();
  const [tab, setTab] = useState<"studio" | "contact" | "footer">("studio");

  const [studio, setStudio] = useState<StudioConfig>(settings.studio);
  const [contacts, setContacts] = useState<ContactsConfig>(settings.contacts);
  const [footer, setFooter] = useState<FooterConfig>(settings.footer || {});
  const [pageBanners, setPageBanners] = useState<PageBannersConfig>(settings.banners.pageBanners);

  useEffect(() => {
    if (settingsLoading) return;
    setStudio(settings.studio);
    setContacts(settings.contacts);
    setFooter(settings.footer || {});
    setPageBanners(settings.banners.pageBanners);
    setIsDirty(false);
  }, [settings, settingsLoading, setIsDirty]);

  const markDirty = () => setIsDirty(true);

  const handleSave = async () => {
    await saveSettings(
      {
        studio,
        contacts,
        footer,
        banners: {
          ...settings.banners,
          pageBanners,
        },
      },
      "Studio, Contact & Footer settings saved.",
    );
  };

  const waAdmins = contacts.whatsappAdmins || [];

  return (
    <AdminShell
      title="Studio, Contact & Footer"
      subtitle="Kelola profil studio, daftar admin WhatsApp, alamat kantor, footer, dan gambar banner halaman."
      breadcrumbs={[{ label: "Studio & Contact" }]}
      actions={
        <button type="button" className={styles.btnPrimary} onClick={handleSave} disabled={savingSettings}>
          {savingSettings ? "Menyimpan…" : "Simpan & Publikasikan"}
        </button>
      }
    >
      <div className={styles.subTabs}>
        <button type="button" className={`${styles.subTab} ${tab === "studio" ? styles.subTabActive : ""}`} onClick={() => setTab("studio")}>
          Studio Profile &amp; Metrics
        </button>
        <button type="button" className={`${styles.subTab} ${tab === "contact" ? styles.subTabActive : ""}`} onClick={() => setTab("contact")}>
          Contact &amp; WhatsApp Admins
        </button>
        <button type="button" className={`${styles.subTab} ${tab === "footer" ? styles.subTabActive : ""}`} onClick={() => setTab("footer")}>
          Footer &amp; Page Banners
        </button>
      </div>

      {tab === "studio" && (
        <>
          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <h2 className={styles.cardTitle}>Informasi Studio</h2>
            </div>
            <div className={styles.grid2}>
              <div className={styles.field}>
                <label className={styles.fieldLabel}>Judul Utama</label>
                <input className={styles.input} value={studio.heading} onChange={(e) => { setStudio((p) => ({ ...p, heading: e.target.value })); markDirty(); }} />
              </div>
              <div className={styles.field}>
                <label className={styles.fieldLabel}>Tahun Berdiri (Established)</label>
                <input className={styles.input} value={studio.established} onChange={(e) => { setStudio((p) => ({ ...p, established: e.target.value })); markDirty(); }} />
              </div>
            </div>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Deskripsi Studio</label>
              <textarea className={styles.textarea} value={studio.description} onChange={(e) => { setStudio((p) => ({ ...p, description: e.target.value })); markDirty(); }} />
            </div>
            <div className={styles.grid2}>
              <MediaField
                label="Foto Workspace 1"
                value={studio.workspaceImage1}
                onChange={(url) => { setStudio((p) => ({ ...p, workspaceImage1: url })); markDirty(); }}
                folder="site"
              />
              <MediaField
                label="Foto Workspace 2"
                value={studio.workspaceImage2}
                onChange={(url) => { setStudio((p) => ({ ...p, workspaceImage2: url })); markDirty(); }}
                folder="site"
              />
            </div>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Kutipan Filosofi</label>
              <input className={styles.input} value={studio.philosophyQuote} onChange={(e) => { setStudio((p) => ({ ...p, philosophyQuote: e.target.value })); markDirty(); }} />
            </div>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Teks Filosofi</label>
              <textarea className={styles.textarea} value={studio.philosophyText} onChange={(e) => { setStudio((p) => ({ ...p, philosophyText: e.target.value })); markDirty(); }} />
            </div>
            <div className={styles.grid2}>
              <div className={styles.field}>
                <label className={styles.fieldLabel}>Narasi Disiplin 1</label>
                <textarea className={styles.textarea} value={studio.disciplinesText1} onChange={(e) => { setStudio((p) => ({ ...p, disciplinesText1: e.target.value })); markDirty(); }} />
              </div>
              <div className={styles.field}>
                <label className={styles.fieldLabel}>Narasi Disiplin 2</label>
                <textarea className={styles.textarea} value={studio.disciplinesText2} onChange={(e) => { setStudio((p) => ({ ...p, disciplinesText2: e.target.value })); markDirty(); }} />
              </div>
            </div>
          </div>

          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <h2 className={styles.cardTitle}>Metrik Studio (4 Kartu)</h2>
            </div>
            <div className={styles.grid2}>
              {(studio.metrics || []).map((m, idx) => (
                <div key={idx} style={{ border: "1px solid #e4e4e7", borderRadius: 8, padding: 12 }}>
                  <div className={styles.field}>
                    <label className={styles.fieldLabel}>Angka / Nilai</label>
                    <input
                      className={styles.input}
                      value={m.num}
                      onChange={(e) => {
                        const val = e.target.value;
                        setStudio((p) => ({ ...p, metrics: p.metrics.map((x, i) => (i === idx ? { ...x, num: val } : x)) }));
                        markDirty();
                      }}
                    />
                  </div>
                  <div className={styles.field}>
                    <label className={styles.fieldLabel}>Label</label>
                    <input
                      className={styles.input}
                      value={m.label}
                      onChange={(e) => {
                        const val = e.target.value;
                        setStudio((p) => ({ ...p, metrics: p.metrics.map((x, i) => (i === idx ? { ...x, label: val } : x)) }));
                        markDirty();
                      }}
                    />
                  </div>
                  <div className={styles.field} style={{ marginBottom: 0 }}>
                    <label className={styles.fieldLabel}>Sub-keterangan</label>
                    <input
                      className={styles.input}
                      value={m.sub}
                      onChange={(e) => {
                        const val = e.target.value;
                        setStudio((p) => ({ ...p, metrics: p.metrics.map((x, i) => (i === idx ? { ...x, sub: val } : x)) }));
                        markDirty();
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {tab === "contact" && (
        <>
          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <h2 className={styles.cardTitle}>Kontak Utama &amp; Lokasi Kantor</h2>
            </div>
            <div className={styles.grid2}>
              <div className={styles.field}>
                <label className={styles.fieldLabel}>Email Utama</label>
                <input className={styles.input} value={contacts.email} onChange={(e) => { setContacts((p) => ({ ...p, email: e.target.value })); markDirty(); }} />
              </div>
              <div className={styles.field}>
                <label className={styles.fieldLabel}>Email Sekunder</label>
                <input className={styles.input} value={contacts.secondaryEmail || ""} onChange={(e) => { setContacts((p) => ({ ...p, secondaryEmail: e.target.value })); markDirty(); }} />
              </div>
              <div className={styles.field}>
                <label className={styles.fieldLabel}>Nomor Telepon</label>
                <input className={styles.input} value={contacts.phone} onChange={(e) => { setContacts((p) => ({ ...p, phone: e.target.value })); markDirty(); }} />
              </div>
              <div className={styles.field}>
                <label className={styles.fieldLabel}>Google Maps URL</label>
                <input className={styles.input} value={contacts.googleMapsUrl || ""} onChange={(e) => { setContacts((p) => ({ ...p, googleMapsUrl: e.target.value })); markDirty(); }} />
              </div>
            </div>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Alamat Lengkap Studio</label>
              <textarea className={styles.textarea} value={contacts.address} onChange={(e) => { setContacts((p) => ({ ...p, address: e.target.value })); markDirty(); }} />
            </div>
          </div>

          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <div>
                <h2 className={styles.cardTitle}>Daftar Admin WhatsApp</h2>
                <p className={styles.cardDesc}>Tampil otomatis di Footer, Contact Launcher, dan halaman /contact.</p>
              </div>
              <button
                type="button"
                className={styles.btnPrimary}
                onClick={() => {
                  setContacts((p) => ({
                    ...p,
                    whatsappAdmins: [
                      ...(p.whatsappAdmins || []),
                      { name: `Admin ${(p.whatsappAdmins?.length || 0) + 1}`, number: "08", href: "https://wa.me/62" },
                    ],
                  }));
                  markDirty();
                }}
              >
                + Tambah Admin WA
              </button>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {waAdmins.map((admin, idx) => (
                <div key={idx} className={styles.grid3} style={{ alignItems: "end", border: "1px solid #e4e4e7", borderRadius: 8, padding: 12 }}>
                  <div className={styles.field} style={{ marginBottom: 0 }}>
                    <label className={styles.fieldLabel}>Nama Admin</label>
                    <input
                      className={styles.input}
                      value={admin.name}
                      onChange={(e) => {
                        const val = e.target.value;
                        setContacts((p) => ({
                          ...p,
                          whatsappAdmins: (p.whatsappAdmins || []).map((a, i) => (i === idx ? { ...a, name: val } : a)),
                        }));
                        markDirty();
                      }}
                    />
                  </div>
                  <div className={styles.field} style={{ marginBottom: 0 }}>
                    <label className={styles.fieldLabel}>Nomor Tampil</label>
                    <input
                      className={styles.input}
                      value={admin.number}
                      onChange={(e) => {
                        const val = e.target.value;
                        setContacts((p) => ({
                          ...p,
                          whatsappAdmins: (p.whatsappAdmins || []).map((a, i) => (i === idx ? { ...a, number: val } : a)),
                        }));
                        markDirty();
                      }}
                    />
                  </div>
                  <div style={{ display: "flex", gap: 8, alignItems: "end" }}>
                    <div className={styles.field} style={{ marginBottom: 0, flex: 1 }}>
                      <label className={styles.fieldLabel}>Link wa.me</label>
                      <input
                        className={styles.input}
                        value={admin.href}
                        onChange={(e) => {
                          const val = e.target.value;
                          setContacts((p) => ({
                            ...p,
                            whatsappAdmins: (p.whatsappAdmins || []).map((a, i) => (i === idx ? { ...a, href: val } : a)),
                          }));
                          markDirty();
                        }}
                      />
                    </div>
                    <button
                      type="button"
                      className={`${styles.btnDanger} ${styles.btnSm}`}
                      onClick={() => {
                        setContacts((p) => ({
                          ...p,
                          whatsappAdmins: (p.whatsappAdmins || []).filter((_, i) => i !== idx),
                        }));
                        markDirty();
                      }}
                    >
                      Hapus
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {tab === "footer" && (
        <>
          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <h2 className={styles.cardTitle}>Informasi Footer</h2>
            </div>
            <div className={styles.grid2}>
              <div className={styles.field}>
                <label className={styles.fieldLabel}>Nama Studio di Footer</label>
                <input className={styles.input} value={footer.studioName || ""} onChange={(e) => { setFooter((p) => ({ ...p, studioName: e.target.value })); markDirty(); }} />
              </div>
              <div className={styles.field}>
                <label className={styles.fieldLabel}>Nama Badan Hukum di Footer</label>
                <input className={styles.input} value={footer.legalName || ""} onChange={(e) => { setFooter((p) => ({ ...p, legalName: e.target.value })); markDirty(); }} />
              </div>
            </div>
          </div>

          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <h2 className={styles.cardTitle}>Banner Halaman (Page Banners)</h2>
            </div>
            <div className={styles.grid2}>
              <MediaField
                label="Services Hero Image"
                value={pageBanners.servicesHeroImage}
                onChange={(url) => { setPageBanners((p) => ({ ...p, servicesHeroImage: url })); markDirty(); }}
                folder="banners"
              />
              <MediaField
                label="Insights Hero Image"
                value={pageBanners.insightsHeroImage}
                onChange={(url) => { setPageBanners((p) => ({ ...p, insightsHeroImage: url })); markDirty(); }}
                folder="banners"
              />
              <MediaField
                label="Studio Hero Image"
                value={pageBanners.studioHeroImage}
                onChange={(url) => { setPageBanners((p) => ({ ...p, studioHeroImage: url })); markDirty(); }}
                folder="banners"
              />
              <MediaField
                label="Contact Hero Image"
                value={pageBanners.contactHeroImage}
                onChange={(url) => { setPageBanners((p) => ({ ...p, contactHeroImage: url })); markDirty(); }}
                folder="banners"
              />
            </div>
          </div>
        </>
      )}

      <div className={styles.stickyBar}>
        <span style={{ fontSize: 13 }}>Simpan perubahan Studio, Kontak &amp; Footer.</span>
        <button type="button" className={styles.btnPrimary} onClick={handleSave} disabled={savingSettings}>
          {savingSettings ? "Menyimpan…" : "Simpan & Publikasikan"}
        </button>
      </div>
    </AdminShell>
  );
}
