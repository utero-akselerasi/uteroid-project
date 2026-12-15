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
  icon: "overview" | "home" | "work" | "insights" | "services" | "studio" | "media" | "settings" | "seo" | "security";
}

const NAV_GROUPS: { group: string; items: NavItem[] }[] = [
  {
    group: "Ringkasan",
    items: [{ label: "Dashboard", href: "/admin", icon: "overview" }],
  },
  {
    group: "Konten Website",
    items: [
      { label: "Beranda", href: "/admin/pages/home", icon: "home" },
      { label: "Work / Portofolio", href: "/admin/projects", matchPrefix: "/admin/projects", icon: "work" },
      { label: "Artikel & Insights", href: "/admin/insights", icon: "insights" },
      { label: "Layanan", href: "/admin/services", icon: "services" },
      { label: "Studio & Kontak", href: "/admin/pages/studio", icon: "studio" },
    ],
  },
  {
    group: "File & Gambar",
    items: [{ label: "Perpustakaan Media", href: "/admin/media", icon: "media" }],
  },
  {
    group: "Pengaturan Website",
    items: [
      { label: "Brand & Pengaturan", href: "/admin/settings", icon: "settings" },
      { label: "Bahasa & SEO", href: "/admin/translations", icon: "seo" },
      { label: "Keamanan & Backup", href: "/admin/security", icon: "security" },
    ],
  },
];

function NavIcon({ name }: { name: NavItem["icon"] }) {
  const paths: Record<NavItem["icon"], React.ReactNode> = {
    overview: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="4" rx="1" /><rect x="14" y="10" width="7" height="11" rx="1" /><rect x="3" y="13" width="7" height="8" rx="1" /></>,
    home: <><path d="m3 10 9-7 9 7" /><path d="M5 9v11h14V9M9 20v-6h6v6" /></>,
    work: <><rect x="3" y="7" width="18" height="14" rx="2" /><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18M10 12v2h4v-2" /></>,
    insights: <><path d="M5 3h10l4 4v14H5z" /><path d="M14 3v5h5M8 12h8M8 16h8" /></>,
    services: <><rect x="3" y="3" width="8" height="8" rx="1" /><rect x="13" y="3" width="8" height="8" rx="1" /><rect x="3" y="13" width="8" height="8" rx="1" /><rect x="13" y="13" width="8" height="8" rx="1" /></>,
    studio: <><path d="M3 21h18M5 21V7l7-4 7 4v14M9 10h1m4 0h1m-6 4h1m4 0h1m-5 7v-4h4v4" /></>,
    media: <><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="8.5" cy="9" r="1.5" /><path d="m21 15-5-5L5 20" /></>,
    settings: <><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.7 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.7-1l-1.7.7-1.4-2.4 1.4-1.1A8 8 0 0 1 7 13l-1.8-.3V10l1.8-.3a8 8 0 0 1 .7-1.8L6.3 6.7l1.4-2.4 1.7.7a8 8 0 0 1 1.7-1l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.7 1l1.7-.7 1.4 2.4-1.4 1.1a8 8 0 0 1 .7 1.8l1.8.3v2.7l-1.8.3a8 8 0 0 1-.6 2.1Z" /></>,
    seo: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 5 5M8 10h5M8 13h3" /></>,
    security: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" /><path d="m9 12 2 2 4-4" /></>,
  };

  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      {paths[name]}
    </svg>
  );
}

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
                    aria-current={isActive ? "page" : undefined}
                    onClick={() => handleNav(item.href)}
                    className={`${styles.navItem} ${isActive ? styles.navItemActive : ""}`}
                  >
                    <NavIcon name={item.icon} />
                    <span>{item.label}</span>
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
              title="Perbarui tampilan website publik"
            >
              {syncing ? "Memperbarui…" : "Perbarui Website"}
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
