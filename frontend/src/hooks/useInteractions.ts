import { useCallback, useEffect, useState } from "react";
import { listInteractions, setInteraction, tokenStore } from "../services/api";
import type { Interactions, InteractionState } from "../types/api";

const STORAGE_KEY = "polaris_interactions";

function readStored(): Interactions {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
  } catch {
    return {};
  }
}

/**
 * What the parent did with each resource, keyed by resource id. Choosing the same state again clears it.
 * Persisted to localStorage; synced to backend when logged in and childId is set.
 */
export function useInteractions(childId: string | null) {
  const [interactions, setInteractions] = useState(readStored);

  // Persist to localStorage
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(interactions));
  }, [interactions]);

  // Load from backend on mount when logged in
  useEffect(() => {
    if (!childId || !tokenStore.isLoggedIn()) return;
    listInteractions(childId)
      .then((data) => {
        const remote: Interactions = {};
        for (const i of data.interactions) remote[i.resource_id] = i.state;
        setInteractions((prev) => ({ ...prev, ...remote }));
      })
      .catch((err) => {
        console.error("Failed to load interactions:", err);
      });
  }, [childId]);

  const interact = useCallback(
    (resourceId: string, state: InteractionState) => {
      setInteractions((prev) => {
        // Toggle off if same state clicked again
        if (prev[resourceId] === state) {
          const next = { ...prev };
          delete next[resourceId];
          return next;
        }
        return { ...prev, [resourceId]: state };
      });

      if (childId && tokenStore.isLoggedIn()) {
        const resolvedState =
          interactions[resourceId] === state ? "viewed" : state;
        setInteraction(childId, resourceId, resolvedState).catch((err) => {
          console.error("Failed to sync interaction:", err);
        });
      }
    },
    [childId, interactions]
  );

  const clearInteractions = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setInteractions({});
  }, []);

  return { interactions, interact, clearInteractions };
}
