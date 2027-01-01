import { useCallback, useEffect, useRef, useState } from "react";
import { useRegisterSW } from "virtual:pwa-register/react";
import { APP_VERSION, CHANGELOG, changesSince, isNewer, type ChangelogEntry } from "./changelog";

const STORAGE_KEY = "appVersion";
const DISMISS_KEY = "updateDismissed";
const CHECK_INTERVAL_MS = 30 * 60 * 1000;
const VISIBILITY_THROTTLE_MS = 5 * 60 * 1000;
const CHECK_WAIT_MS = 3000;

export type CheckResult = "update" | "current" | "error";

type ReviewInfo = {
  version: string | null;
  entries: ChangelogEntry[];
  live: boolean;
};

const sleep = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

async function fetchRemoteChangelog(): Promise<ChangelogEntry[]> {
  const res = await fetch(`/changelog.json?t=${Date.now()}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  if (
    !Array.isArray(data) ||
    !data.length ||
    typeof data[0]?.version !== "string" ||
    !Array.isArray(data[0]?.changes)
  ) {
    throw new Error("Invalid changelog");
  }
  return data as ChangelogEntry[];
}

export function useAppUpdate() {
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const needRefreshRef = useRef(false);

  const [updateOpen, setUpdateOpen] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [dismissedVersion, setDismissedVersion] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem(DISMISS_KEY);
    } catch {
      return null;
    }
  });

  const rememberDismissed = useCallback((version: string | null) => {
    setDismissedVersion(version);
    try {
      if (version) sessionStorage.setItem(DISMISS_KEY, version);
      else sessionStorage.removeItem(DISMISS_KEY);
    } catch {
      // storage unavailable: in-memory state lang
    }
  }, []);
  const [review, setReview] = useState<ReviewInfo | null>(null);
  const [whatsNew, setWhatsNew] = useState<ChangelogEntry[] | null>(null);

  const {
    offlineReady: [offlineReady, setOfflineReady],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      registrationRef.current = registration;
      window.setInterval(() => {
        registration.update().catch(() => {});
      }, CHECK_INTERVAL_MS);
    },
    onRegisterError(err) {
      console.warn("Service worker registration failed", err);
    },
  });

  needRefreshRef.current = needRefresh;

  // Check ulit kapag bumalik ang user sa tab (throttled).
  useEffect(() => {
    let last = Date.now();
    const onVisibility = () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - last < VISIBILITY_THROTTLE_MS) return;
      last = Date.now();
      registrationRef.current?.update().catch(() => {});
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  // Kapag may bagong version, kunin ang release notes (latest mula sa server, fallback sa bundled).
  useEffect(() => {
    if (!needRefresh) return;
    let cancelled = false;
    (async () => {
      let entries = CHANGELOG;
      let live = false;
      try {
        entries = await fetchRemoteChangelog();
        live = true;
      } catch {
        // offline o hindi makuha: gamitin ang bundled changelog
      }
      if (cancelled) return;
      const fresh = changesSince(APP_VERSION, entries);
      setReview({
        version: entries[0]?.version ?? null,
        entries: fresh.length ? fresh : entries.slice(0, 1),
        live,
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [needRefresh]);

  // Auto-open ang review modal maliban kung "Update later" na para sa version na ito.
  useEffect(() => {
    if (!needRefresh || !review) return;
    if (review.version && dismissedVersion === review.version) return;
    setUpdateOpen(true);
  }, [needRefresh, review, dismissedVersion]);

  // "What's new" pagkatapos mag-update (isang beses kada version).
  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) {
      localStorage.setItem(STORAGE_KEY, APP_VERSION);
      return;
    }
    if (stored !== APP_VERSION && isNewer(APP_VERSION, stored)) {
      const entries = changesSince(stored);
      if (entries.length) setWhatsNew(entries);
    }
    localStorage.setItem(STORAGE_KEY, APP_VERSION);
  }, []);

  // Auto-hide ang offline-ready toast.
  useEffect(() => {
    if (!offlineReady) return;
    const t = window.setTimeout(() => setOfflineReady(false), 3500);
    return () => window.clearTimeout(t);
  }, [offlineReady, setOfflineReady]);

  const openUpdate = useCallback(() => setUpdateOpen(true), []);

  const updateLater = useCallback(() => {
    setUpdateOpen(false);
    rememberDismissed(review?.version ?? "unknown");
  }, [review, rememberDismissed]);

  const updateNow = useCallback(() => {
    if (updating) return;
    setUpdating(true);
    // Fallback: kung hindi mag-fire ang controllerchange/reload, i-reload na lang.
    const fallback = window.setTimeout(() => {
      setUpdating(false);
      window.location.reload();
    }, 4000);
    updateServiceWorker(true).catch(() => {
      window.clearTimeout(fallback);
      setUpdating(false);
      setUpdateOpen(false);
    });
  }, [updateServiceWorker, updating]);

  const checkForUpdates = useCallback(async (): Promise<CheckResult> => {
    const reg = registrationRef.current;
    if (!reg) return "error";
    const hasWaiting = () => Boolean(reg.waiting) || needRefreshRef.current;
    if (hasWaiting()) {
      rememberDismissed(null);
      setUpdateOpen(true);
      return "update";
    }
    try {
      await reg.update();
    } catch {
      return "error";
    }
    const start = Date.now();
    while (Date.now() - start < CHECK_WAIT_MS) {
      if (hasWaiting()) {
        rememberDismissed(null);
        setUpdateOpen(true);
        return "update";
      }
      await sleep(250);
    }
    rememberDismissed(null);
    return hasWaiting() ? "update" : "current";
  }, [rememberDismissed]);

  return {
    needRefresh,
    updateOpen,
    review,
    updating,
    openUpdate,
    updateLater,
    updateNow,
    checkForUpdates,
    offlineReady: offlineReady as boolean,
    dismissOfflineReady: () => setOfflineReady(false),
    whatsNew,
    dismissWhatsNew: () => setWhatsNew(null),
    setNeedRefresh,
  };
}
