"use client";

import React from "react";
import AdminShell from "./AdminShell";
import { useAdmin } from "./AdminContext";
import ContentOverridesPanel from "./ContentOverridesPanel";
import styles from "./AdminCms.module.css";

export default function TranslationsPageClient() {
  const { csrfToken } = useAdmin();

  return (
    <AdminShell
      title="Translations & SEO Overrides"
      subtitle="Kelola terjemahan Bahasa Inggris & Indonesia, deskripsi layanan, dan metadata SEO tiap halaman."
      breadcrumbs={[{ label: "Translations & SEO" }]}
    >
      <div className={styles.card}>
        <ContentOverridesPanel csrfToken={csrfToken} />
      </div>
    </AdminShell>
  );
}
