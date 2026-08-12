import { useState, useEffect, useCallback } from "react";
import { getDashboard } from "../services/api";
import { tokenStore } from "../services/api";

const STORAGE_KEY = "polaris_dashboard";

function loadCached(childId) {
  try {
    const raw = localStorage.getItem(`${STORAGE_KEY}_${childId}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveCached(childId, data) {
  try {
    localStorage.setItem(`${STORAGE_KEY}_${childId}`, JSON.stringify(data));
  } catch {}
}

export function useProgress(childId) {
  const [dashboard, setDashboard] = useState(() => (childId ? loadCached(childId) : null));
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!childId || !tokenStore.isLoggedIn()) return;
    setLoading(true);
    try {
      const data = await getDashboard(childId);
      setDashboard(data);
      saveCached(childId, data);
    } catch {
      // keep cached value
    } finally {
      setLoading(false);
    }
  }, [childId]);

  useEffect(() => {
    if (!childId) {
      setDashboard(null);
      return;
    }
    const cached = loadCached(childId);
    if (cached) setDashboard(cached);
    refresh();
  }, [childId, refresh]);

  const clearProgress = useCallback((id = childId) => {
    if (id) {
      try { localStorage.removeItem(`${STORAGE_KEY}_${id}`); } catch {}
    }
    setDashboard(null);
  }, [childId]);

  return { dashboard, loading, refresh, clearProgress };
}
