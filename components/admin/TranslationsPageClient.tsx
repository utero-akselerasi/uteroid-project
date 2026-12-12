"use client";

import React from "react";
import AdminShell from "./AdminShell";
import { useAdmin } from "./AdminContext";
import ContentOverridesPanel from "./ContentOverridesPanel";
import styles from "./AdminCms.module.css";
import legacyStyles from "./AdminDashboard.module.css";

export default function TranslationsPageClient() {
  const { csrfToken } = useAdmin();

  return (
    <AdminShell
      title="Translations & SEO Overrides"
      subtitle="Kelola terjemahan Bahasa Inggris & Indonesia, deskripsi layanan, dan metadata SEO tiap halaman."
      breadcrumbs={[{ label: "Translations & SEO" }]}
    >
      <div className={styles.card}>
        <div className={legacyStyles.root} style={{ minHeight: "auto", background: "transparent", padding: 0 }}>
          <ContentOverridesPanel csrfToken={csrfToken} />
        </div>
      </div>
    </AdminShell>
  );
}
