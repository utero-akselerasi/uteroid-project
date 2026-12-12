"use client";

import React, { useEffect, useState } from "react";
import AdminShell from "./AdminShell";
import { useAdmin } from "./AdminContext";
import { api } from "./adminApi";
import styles from "./AdminCms.module.css";

export default function SecurityPageClient() {
  const { authenticated, csrfToken, logout, notify } = useAdmin();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [logs, setLogs] = useState<any[]>([]);

  useEffect(() => {
    if (!authenticated) return;
    api("admin/audit")
      .then((res) => {
        const list = Array.isArray(res?.logs) ? res.logs : Array.isArray(res) ? res : [];
        setLogs(list.slice(0, 40));
      })
      .catch(() => {});
  }, [authenticated]);

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword.length < 16) {
      notify.error("Password baru minimal 16 karakter.");
      return;
    }
    setBusy(true);
    try {
      await api(
        "admin/auth/change-password",
        { method: "POST", body: JSON.stringify({ currentPassword, newPassword }) },
        csrfToken,
      );
      notify.success("Password berhasil diubah. Silakan masuk kembali.");
      setTimeout(() => void logout(), 1200);
    } catch (err) {
      notify.error(err instanceof Error ? err.message : "Gagal mengubah password.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminShell
      title="Security & System Backup"
      subtitle="Ganti password administrator, unduh cadangan database JSON, dan tinjau log aktivitas."
      breadcrumbs={[{ label: "Security & Backup" }]}
    >
      <div className={styles.grid2}>
        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <h2 className={styles.cardTitle}>Ganti Password Admin</h2>
          </div>
          <form onSubmit={handleChangePassword}>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Password Saat Ini</label>
              <input
                type="password"
                className={styles.input}
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
            </div>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Password Baru (min. 16 karakter)</label>
              <input
                type="password"
                className={styles.input}
                required
                minLength={16}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
            <button type="submit" className={styles.btnPrimary} disabled={busy}>
              {busy ? "Menyimpan…" : "Perbarui Password"}
            </button>
          </form>
        </div>

        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <h2 className={styles.cardTitle}>Backup &amp; Ekspor Data</h2>
          </div>
          <p style={{ fontSize: 13, color: "#52525b", marginBottom: 16 }}>
            Unduh salinan lengkap seluruh proyek, media metadata, pengaturan website, dan overrides dalam format JSON.
          </p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <a href="/portfolio-api/admin/export" download className={styles.btnSecondary}>
              Unduh Backup JSON ↗
            </a>
            <a href="/portfolio-api/admin/audit" download className={styles.btnSecondary}>
              Unduh Audit Log JSON ↗
            </a>
          </div>
        </div>
      </div>

      <div className={styles.card}>
        <div className={styles.cardHeader}>
          <h2 className={styles.cardTitle}>Riwayat Aktivitas (Audit Log)</h2>
        </div>
        {logs.length === 0 ? (
          <p style={{ fontSize: 13, color: "#71717a" }}>Belum ada catatan aktivitas.</p>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Waktu</th>
                  <th>Aksi</th>
                  <th>Target</th>
                  <th>IP</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((l, idx) => (
                  <tr key={l.id || idx}>
                    <td style={{ fontSize: 12, color: "#71717a" }}>
                      {l.createdAt ? new Date(l.createdAt).toLocaleString() : "-"}
                    </td>
                    <td style={{ fontWeight: 600 }}>{l.action}</td>
                    <td>
                      {l.targetType} {l.targetId ? `(${l.targetId})` : ""}
                    </td>
                    <td style={{ fontSize: 12, color: "#71717a" }}>{l.ipAddress || "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminShell>
  );
}
