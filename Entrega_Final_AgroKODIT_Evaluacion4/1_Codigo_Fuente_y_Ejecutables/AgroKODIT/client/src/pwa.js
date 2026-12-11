import { useEffect, useState } from "react";

const DB_NAME = "agrokodit-offline-v1";
const STORE = "cosechas";
let deferredPrompt = null;
const installListeners = new Set();
let memoryQueue = [];

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e;
    installListeners.forEach((fn) => fn(true));
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    installListeners.forEach((fn) => fn(false));
  });
}

export function registerPwa() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
  });
}

export function usePwa() {
  const [online, setOnline] = useState(
    typeof navigator === "undefined" ? true : navigator.onLine,
  );
  const [canInstall, setCanInstall] = useState(() => {
    if (typeof window === "undefined") return false;
    const standalone =
      window.matchMedia?.("(display-mode: standalone)").matches ||
      window.navigator.standalone === true;
    return !standalone && Boolean(deferredPrompt);
  });

  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    installListeners.add(setCanInstall);
    if (deferredPrompt) setCanInstall(true);
    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
      installListeners.delete(setCanInstall);
    };
  }, []);

  async function install() {
    if (!deferredPrompt) return false;
    deferredPrompt.prompt();
    const res = await deferredPrompt.userChoice.catch(() => ({ outcome: "dismissed" }));
    if (res.outcome === "accepted") {
      deferredPrompt = null;
      setCanInstall(false);
      return true;
    }
    return false;
  }

  return { online, canInstall, install };
}

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB no disponible"));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: "key" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function withStore(mode, fn) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const store = tx.objectStore(STORE);
    const req = fn(store);
    let value;
    if (req && typeof req === "object" && "onsuccess" in req) {
      req.onsuccess = () => {
        value = req.result;
      };
    }
    tx.oncomplete = () => {
      db.close();
      resolve(value);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function listQueuedHarvests(userId) {
  try {
    const all = (await withStore("readonly", (s) => s.getAll())) || [];
    return all
      .filter((item) => item.userId === userId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  } catch {
    return memoryQueue.filter((item) => item.userId === userId);
  }
}

export async function enqueueHarvest(userId, payload, label) {
  const entry = {
    key: payload.operacion,
    userId,
    label,
    payload,
    createdAt: new Date().toISOString(),
    error: "",
  };
  try {
    await withStore("readwrite", (s) => s.put(entry));
  } catch {
    memoryQueue = [...memoryQueue.filter((i) => i.key !== entry.key), entry];
  }
  return entry;
}

export async function removeQueuedHarvest(key) {
  try {
    await withStore("readwrite", (s) => s.delete(key));
  } catch {
    memoryQueue = memoryQueue.filter((i) => i.key !== key);
  }
}

export async function markQueuedError(key, error) {
  try {
    const current = await withStore("readonly", (s) => s.get(key));
    if (current) {
      await withStore("readwrite", (s) => s.put({ ...current, error }));
    }
  } catch {
    memoryQueue = memoryQueue.map((i) => (i.key === key ? { ...i, error } : i));
  }
}
