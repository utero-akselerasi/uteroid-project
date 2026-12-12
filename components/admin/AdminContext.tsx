"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { api, triggerSiteRevalidate } from "./adminApi";
import { defaultSiteSettings, mergeSiteSettings, type SiteSettings } from "@/lib/siteSettings";
import styles from "./AdminCms.module.css";

export type ToastType = "success" | "error" | "warning" | "info";

export interface ToastItem {
  id: string;
  type: ToastType;
  message: string;
  retry?: () => void;
}

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
}

interface AdminContextValue {
  authenticated: boolean;
  checkingAuth: boolean;
  csrfToken: string;
  checkSession: () => Promise<void>;
  logout: () => Promise<void>;
  settings: SiteSettings;
  settingsLoading: boolean;
  savingSettings: boolean;
  lastSavedAt: string | null;
  refreshSettings: () => Promise<void>;
  saveSettings: (partial: Partial<SiteSettings>, successMessage?: string) => Promise<boolean>;
  isDirty: boolean;
  setIsDirty: (dirty: boolean) => void;
  guardNavigation: (action: () => void) => void;
  notify: {
    success: (message: string) => void;
    error: (message: string, retry?: () => void) => void;
    warning: (message: string) => void;
    info: (message: string) => void;
  };
  requestConfirm: (options: ConfirmOptions) => Promise<boolean>;
}

const AdminContext = createContext<AdminContextValue | null>(null);

export function useAdmin(): AdminContextValue {
  const ctx = useContext(AdminContext);
  if (!ctx) throw new Error("useAdmin must be used inside AdminProvider");
  return ctx;
}

export function AdminProvider({ children }: { children: React.ReactNode }) {
  const [authenticated, setAuthenticated] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [csrfToken, setCsrfToken] = useState("");
  const [settings, setSettings] = useState<SiteSettings>(defaultSiteSettings);
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [isDirty, setIsDirty] = useState(false);

  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmState, setConfirmState] = useState<{
    options: ConfirmOptions;
    resolve: (ok: boolean) => void;
  } | null>(null);

  const toastCounter = useRef(0);

  const pushToast = useCallback((type: ToastType, message: string, retry?: () => void) => {
    const id = `toast-${Date.now()}-${++toastCounter.current}`;
    setToasts((prev) => [...prev.slice(-4), { id, type, message, retry }]);
    const duration = type === "error" ? 6500 : 4000;
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, duration);
  }, []);

  const notify = React.useMemo(
    () => ({
      success: (message: string) => pushToast("success", message),
      error: (message: string, retry?: () => void) => pushToast("error", message, retry),
      warning: (message: string) => pushToast("warning", message),
      info: (message: string) => pushToast("info", message),
    }),
    [pushToast],
  );

  const requestConfirm = useCallback((options: ConfirmOptions) => {
    return new Promise<boolean>((resolve) => {
      setConfirmState({ options, resolve });
    });
  }, []);

  const closeConfirm = (accepted: boolean) => {
    if (confirmState) {
      confirmState.resolve(accepted);
      setConfirmState(null);
    }
  };

  const refreshSettings = useCallback(async () => {
    try {
      setSettingsLoading(true);
      const res = await fetch("/api/site-settings", { cache: "no-store", credentials: "same-origin" });
      if (res.ok) {
        const data = await res.json();
        setSettings(mergeSiteSettings(defaultSiteSettings, data));
      }
    } catch {
      // Fallback to defaults
    } finally {
      setSettingsLoading(false);
    }
  }, []);

  const checkSession = useCallback(async () => {
    try {
      setCheckingAuth(true);
      const data = await api("admin/auth/session");
      if (data?.authenticated) {
        setAuthenticated(true);
        setCsrfToken(data.csrfToken || "");
      } else {
        setAuthenticated(false);
        setCsrfToken("");
      }
    } catch {
      setAuthenticated(false);
      setCsrfToken("");
    } finally {
      setCheckingAuth(false);
    }
  }, []);

  useEffect(() => {
    void checkSession();
    void refreshSettings();
  }, [checkSession, refreshSettings]);

  // Warn before closing/reloading tab with unsaved changes
  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [isDirty]);

  const guardNavigation = useCallback(
    (action: () => void) => {
      if (!isDirty) {
        action();
        return;
      }
      void requestConfirm({
        title: "Perubahan Belum Disimpan",
        message: "Ada perubahan yang belum disimpan. Jika Anda meninggalkan halaman ini sekarang, perubahan tersebut akan hilang.",
        confirmLabel: "Buang & Lanjutkan",
        cancelLabel: "Tetap di Halaman",
        destructive: true,
      }).then((ok) => {
        if (ok) {
          setIsDirty(false);
          action();
        }
      });
    },
    [isDirty, requestConfirm],
  );

  const saveSettings = useCallback(
    async (partial: Partial<SiteSettings>, successMessage = "Changes saved successfully."): Promise<boolean> => {
      setSavingSettings(true);
      try {
        const nextSettings = mergeSiteSettings(settings, partial);
        await api("admin/settings", { method: "PUT", body: JSON.stringify(partial) }, csrfToken);
        setSettings(nextSettings);
        setIsDirty(false);
        setLastSavedAt(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
        await triggerSiteRevalidate();
        notify.success(successMessage);
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Changes could not be saved. Please try again.";
        notify.error(msg, () => {
          void saveSettings(partial, successMessage);
        });
        return false;
      } finally {
        setSavingSettings(false);
      }
    },
    [settings, csrfToken, notify],
  );

  const logout = useCallback(async () => {
    try {
      await api("admin/auth/logout", { method: "POST" }, csrfToken);
    } catch {}
    setAuthenticated(false);
    setCsrfToken("");
    window.location.href = "/admin/login";
  }, [csrfToken]);

  return (
    <AdminContext.Provider
      value={{
        authenticated,
        checkingAuth,
        csrfToken,
        checkSession,
        logout,
        settings,
        settingsLoading,
        savingSettings,
        lastSavedAt,
        refreshSettings,
        saveSettings,
        isDirty,
        setIsDirty,
        guardNavigation,
        notify,
        requestConfirm,
      }}
    >
      {children}

      {/* Global Toast Stack */}
      <div className={styles.toastStack} aria-live="polite" aria-atomic="true">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`${styles.toast} ${
              toast.type === "success"
                ? styles.toastSuccess
                : toast.type === "error"
                  ? styles.toastError
                  : toast.type === "warning"
                    ? styles.toastWarning
                    : ""
            }`}
            role="status"
          >
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 600, marginBottom: toast.retry ? 6 : 0 }}>{toast.message}</div>
              {toast.retry && (
                <button
                  type="button"
                  className={`${styles.btnSecondary} ${styles.btnSm}`}
                  onClick={() => {
                    setToasts((prev) => prev.filter((t) => t.id !== toast.id));
                    toast.retry?.();
                  }}
                >
                  Coba Lagi
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
              aria-label="Tutup notifikasi"
              style={{
                background: "transparent",
                border: "none",
                color: "#71717a",
                cursor: "pointer",
                fontSize: 16,
                lineHeight: 1,
                padding: 2,
              }}
            >
              ×
            </button>
          </div>
        ))}
      </div>

      {/* Global Confirmation Dialog */}
      {confirmState && (
        <div className={styles.modalBackdrop} role="dialog" aria-modal="true">
          <div className={styles.modalCard}>
            <h3 style={{ margin: "0 0 8px", fontSize: 17, fontWeight: 700 }}>{confirmState.options.title}</h3>
            <p style={{ margin: "0 0 20px", fontSize: 13, color: "#52525b", lineHeight: 1.5 }}>
              {confirmState.options.message}
            </p>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
              <button
                type="button"
                className={styles.btnSecondary}
                onClick={() => closeConfirm(false)}
              >
                {confirmState.options.cancelLabel || "Batal"}
              </button>
              <button
                type="button"
                className={confirmState.options.destructive ? styles.btnPrimary : styles.btnPrimary}
                onClick={() => closeConfirm(true)}
              >
                {confirmState.options.confirmLabel || "Konfirmasi"}
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminContext.Provider>
  );
}
