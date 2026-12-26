import { useState, useEffect, useCallback } from "react";
import { getDashboard } from "../services/api";
import { tokenStore } from "../services/api";
import type { Dashboard } from "../types/api";

const STORAGE_KEY = "polaris_dashboard";

function loadCached(childId: string): Dashboard | null {
  try {
    const raw = localStorage.getItem(`${STORAGE_KEY}_${childId}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveCached(childId: string, data: Dashboard) {
  try {
    localStorage.setItem(`${STORAGE_KEY}_${childId}`, JSON.stringify(data));
  } catch {
    // storage full or unavailable — the cache is optional
  }
}

export function useProgress(childId: string | null) {
  const [dashboard, setDashboard] = useState(() => (childId ? loadCached(childId) : null));
  const [loading, setLoading] = useState(false);

  // Swap to the new child's cached dashboard as soon as childId changes
  const [loadedChildId, setLoadedChildId] = useState(childId);
  if (childId !== loadedChildId) {
    setLoadedChildId(childId);
    setDashboard(childId ? loadCached(childId) : null);
  }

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
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on mount; refresh() shows a loading state
    refresh();
  }, [refresh]);

  const clearProgress = useCallback((id: string | null = childId) => {
    if (id) {
      try {
        localStorage.removeItem(`${STORAGE_KEY}_${id}`);
      } catch {
        // storage unavailable — nothing cached to clear
      }
    }
    setDashboard(null);
  }, [childId]);

  return { dashboard, loading, refresh, clearProgress };
}
