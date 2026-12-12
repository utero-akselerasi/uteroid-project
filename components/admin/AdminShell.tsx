"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAdmin } from "./AdminContext";
import { api, triggerSiteRevalidate } from "./adminApi";
import styles from "./AdminCms.module.css";

interface NavItem {
  label: string;
  href: string;
  matchPrefix?: string;
}

const NAV_GROUPS: { group: string; items: NavItem[] }[] = [
  {
    group: "Overview",
    items: [{ label: "Dashboard", href: "/admin" }],
  },
  {
    group: "Content",
    items: [
      { label: "Homepage & Builder", href: "/admin/pages/home" },
      { label: "Work / Portfolio", href: "/admin/projects", matchPrefix: "/admin/projects" },
      { label: "Insights", href: "/admin/insights" },
      { label: "Services", href: "/admin/services" },
      { label: "Studio, Contact & Footer", href: "/admin/pages/studio" },
    ],
  },
  {
    group: "Assets",
    items: [{ label: "Media Library", href: "/admin/media" }],
  },
  {
    group: "System",
    items: [
      { label: "Global Settings", href: "/admin/settings" },
      { label: "Translations & SEO", href: "/admin/translations" },
      { label: "Security & Backup", href: "/admin/security" },
    ],
  },
];

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export default function AdminShell({
  children,
  title,
  subtitle,
  breadcrumbs,
  backHref,
  actions,
}: {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
  breadcrumbs?: BreadcrumbItem[];
  backHref?: string;
  actions?: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    authenticated,
    checkingAuth,
    checkSession,
    logout,
    isDirty,
    savingSettings,
    lastSavedAt,
    guardNavigation,
    notify,
  } = useAdmin();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [syncing, setSyncing] = useState(false);

  // Inline login state when session is missing/expired
  const [loginUser, setLoginUser] = useState("admin");
  const [loginPass, setLoginPass] = useState("");
  const [loginTotp, setLoginTotp] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginErr, setLoginErr] = useState("");

  if (pathname === "/admin/login") {
    return <>{children}</>;
  }

  async function handleInlineLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginBusy(true);
    setLoginErr("");
    try {
      await api("admin/auth/login", {
        method: "POST",
        body: JSON.stringify({ username: loginUser, password: loginPass, totpCode: loginTotp }),
      });
      await checkSession();
      notify.success("Berhasil masuk ke Utero CMS.");
    } catch (err) {
      setLoginErr(err instanceof Error ? err.message : "Login gagal.");
    } finally {
      setLoginBusy(false);
    }
  }

  if (checkingAuth) {
    return (
      <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "#f6f6f7" }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: "#52525b" }}>Memuat Utero CMS…</div>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "#f6f6f7", padding: 20 }}>
        <form
          onSubmit={handleInlineLogin}
          style={{
            background: "#ffffff",
            border: "1px solid #e4e4e7",
            borderRadius: 12,
            padding: 28,
            width: "100%",
            maxWidth: 400,
            boxShadow: "0 16px 36px rgba(0,0,0,0.08)",
          }}
        >
          <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "#c91a1f", marginBottom: 6 }}>
            Utero Studio CMS
          </div>
          <h1 style={{ fontSize: 22, fontWeight: 800, margin: "0 0 6px" }}>Sesi Berakhir / Masuk</h1>
          <p style={{ fontSize: 13, color: "#71717a", margin: "0 0 18px" }}>
            Masuk untuk mengelola konten, media, dan pengaturan website Utero.id.
          </p>
          {loginErr && (
            <div style={{ background: "#fef2f2", border: "1px solid #fecaca", color: "#b91c1c", padding: "9px 12px", borderRadius: 6, fontSize: 12, marginBottom: 14 }}>
              {loginErr}
            </div>
          )}
          <div className={styles.field}>
            <label className={styles.fieldLabel}>Username</label>
            <input className={styles.input} value={loginUser} onChange={(e) => setLoginUser(e.target.value)} required />
          </div>
          <div className={styles.field}>
            <label className={styles.fieldLabel}>Password</label>
            <input className={styles.input} type="password" value={loginPass} onChange={(e) => setLoginPass(e.target.value)} required />
          </div>
          <div className={styles.field}>
            <label className={styles.fieldLabel}>Authenticator Code (Opsional)</label>
            <input className={styles.input} value={loginTotp} onChange={(e) => setLoginTotp(e.target.value)} placeholder="6-digit TOTP" />
          </div>
          <button type="submit" className={styles.btnPrimary} style={{ width: "100%" }} disabled={loginBusy}>
            {loginBusy ? "Memeriksa…" : "Masuk"}
          </button>
        </form>
      </div>
    );
  }

  const handleNav = (href: string) => {
    setMobileOpen(false);
    if (pathname === href) return;
    guardNavigation(() => router.push(href));
  };

  const handleBack = () => {
    guardNavigation(() => {
      if (backHref) {
        router.push(backHref);
      } else {
        router.back();
      }
    });
  };

  const handleSyncSite = async () => {
    setSyncing(true);
    try {
      await triggerSiteRevalidate();
      notify.success("Cache website publik diperbarui.");
    } finally {
      setSyncing(false);
    }
  };

  const showBack = pathname !== "/admin";

  return (
    <div className={styles.cmsRoot}>
      {/* Mobile Drawer Backdrop */}
      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.4)",
            zIndex: 35,
          }}
        />
      )}

      {/* Sidebar */}
      <aside className={`${styles.sidebar} ${mobileOpen ? styles.sidebarOpen : ""}`}>
        <div className={styles.sidebarHeader}>
          <button
            type="button"
            onClick={() => handleNav("/admin")}
            className={styles.brandLockup}
            style={{ background: "transparent", border: "none", padding: 0, cursor: "pointer", textAlign: "left" }}
          >
            <span className={styles.brandMark}>U</span>
            <div>
              <div className={styles.brandTitle}>UTERO CMS</div>
              <div className={styles.brandSub}>Content Studio</div>
            </div>
          </button>
        </div>

        <nav className={styles.sidebarNav} aria-label="Admin Navigation">
          {NAV_GROUPS.map((group) => (
            <div key={group.group} className={styles.navGroup}>
              <div className={styles.navGroupLabel}>{group.group}</div>
              {group.items.map((item) => {
                const isActive = item.matchPrefix
                  ? pathname.startsWith(item.matchPrefix)
                  : pathname === item.href;
                return (
                  <button
                    key={item.href}
                    type="button"
                    onClick={() => handleNav(item.href)}
                    className={`${styles.navItem} ${isActive ? styles.navItemActive : ""}`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className={styles.sidebarFooter}>
          <Link href="/" target="_blank" className={styles.btnSecondary} style={{ width: "100%", fontSize: 12 }}>
            Lihat Website ↗
          </Link>
          <button
            type="button"
            onClick={() => guardNavigation(() => void logout())}
            className={styles.btnSecondary}
            style={{ width: "100%", fontSize: 12, color: "#dc2626" }}
          >
            Keluar
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className={styles.mainWrap}>
        <header className={styles.topbar}>
          <div className={styles.topbarLeft}>
            <button
              type="button"
              className={styles.mobileMenuBtn}
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle menu"
            >
              ☰
            </button>

            {showBack && (
              <button type="button" onClick={handleBack} className={styles.backBtn}>
                ← Kembali
              </button>
            )}

            <nav className={styles.breadcrumbs} aria-label="Breadcrumb">
              <button
                type="button"
                onClick={() => handleNav("/admin")}
                style={{ background: "transparent", border: "none", color: "#71717a", cursor: "pointer", padding: 0, fontSize: 12 }}
              >
                CMS
              </button>
              {breadcrumbs?.map((b, i) => (
                <React.Fragment key={`${b.label}-${i}`}>
                  <span>/</span>
                  {b.href ? (
                    <button
                      type="button"
                      onClick={() => handleNav(b.href!)}
                      style={{ background: "transparent", border: "none", color: "#71717a", cursor: "pointer", padding: 0, fontSize: 12 }}
                    >
                      {b.label}
                    </button>
                  ) : (
                    <span className={styles.breadcrumbCurrent}>{b.label}</span>
                  )}
                </React.Fragment>
              ))}
            </nav>
          </div>

          <div className={styles.topbarRight}>
            {savingSettings ? (
              <span className={`${styles.statusPill} ${styles.statusPillSaving}`}>Menyimpan…</span>
            ) : isDirty ? (
              <span className={`${styles.statusPill} ${styles.statusPillDirty}`}>Belum disimpan</span>
            ) : lastSavedAt ? (
              <span className={`${styles.statusPill} ${styles.statusPillSaved}`}>Tersimpan {lastSavedAt}</span>
            ) : null}

            <button
              type="button"
              className={`${styles.btnSecondary} ${styles.btnSm}`}
              onClick={handleSyncSite}
              disabled={syncing}
              title="Segarkan cache halaman publik"
            >
              {syncing ? "Syncing…" : "Sync Website"}
            </button>
          </div>
        </header>

        <main className={styles.content}>
          {(title || actions) && (
            <div className={styles.pageHeader}>
              <div>
                {title && <h1 className={styles.pageTitle}>{title}</h1>}
                {subtitle && <p className={styles.pageSubtitle}>{subtitle}</p>}
              </div>
              {actions && <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>{actions}</div>}
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
