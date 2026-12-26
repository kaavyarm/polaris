import { useCallback, useEffect, useMemo, useState } from "react";
import {
  createJournalEntry,
  deleteJournalEntry,
  listJournalEntries,
  tokenStore,
} from "../services/api";
import type { JournalEntry, NewJournalEntry, Pattern } from "../types/api";

const STORAGE_KEY = "polaris_journal";
const MAX_LOCAL_ENTRIES = 60;

const PATTERN_WINDOW_MS = 14 * 24 * 60 * 60 * 1000;
const PATTERN_MIN_ENTRIES = 3;
const PATTERN_MIN_INTENSITY = 3;

function readStored(): JournalEntry[] {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
  } catch {
    return [];
  }
}

function detectPatternsLocally(entries: JournalEntry[]): Pattern[] {
  const cutoff = Date.now() - PATTERN_WINDOW_MS;
  const recent = entries.filter(
    (e) => new Date(e.occurred_at).getTime() >= cutoff && e.intensity >= PATTERN_MIN_INTENSITY
  );
  const byDomain: Record<string, JournalEntry[]> = {};
  for (const e of recent) {
    if (!byDomain[e.domain_tag]) byDomain[e.domain_tag] = [];
    byDomain[e.domain_tag].push(e);
  }
  return Object.entries(byDomain)
    .filter(([, list]) => list.length >= PATTERN_MIN_ENTRIES)
    .map(([domain_tag, list]) => ({
      domain_tag,
      entry_count: list.length,
      avg_intensity: list.reduce((s, e) => s + e.intensity, 0) / list.length,
    }));
}

export function useJournal(childId: string | null) {
  const [entries, setEntries] = useState(readStored);
  const patterns = useMemo(() => detectPatternsLocally(entries), [entries]);
  const [loading, setLoading] = useState(false);

  // Persist to localStorage (keep last MAX_LOCAL_ENTRIES)
  useEffect(() => {
    const toStore = entries.slice(0, MAX_LOCAL_ENTRIES);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(toStore));
  }, [entries]);

  // Sync from backend on mount
  useEffect(() => {
    if (!childId || !tokenStore.isLoggedIn()) return;
    async function load(childId: string) {
      setLoading(true);
      try {
        const data = await listJournalEntries(childId);
        setEntries(data.entries);
      } catch (err) {
        console.error("Failed to load journal entries:", err);
      } finally {
        setLoading(false);
      }
    }
    load(childId);
  }, [childId]);

  const addEntry = useCallback(
    async (entryData: NewJournalEntry) => {
      const optimistic: JournalEntry = {
        id: `local_${Date.now()}`,
        occurred_at: new Date().toISOString(),
        created_at: new Date().toISOString(),
        ...entryData,
      };
      setEntries((prev) => [optimistic, ...prev]);

      if (childId && tokenStore.isLoggedIn()) {
        try {
          const saved = await createJournalEntry(childId, entryData);
          // Replace optimistic entry with server version
          setEntries((prev) => prev.map((e) => (e.id === optimistic.id ? saved : e)));
        } catch {
          // Keep optimistic entry on failure
        }
      }
    },
    [childId]
  );

  const removeEntry = useCallback(
    async (entryId: string) => {
      setEntries((prev) => prev.filter((e) => e.id !== entryId));
      if (childId && tokenStore.isLoggedIn() && !entryId.startsWith("local_")) {
        deleteJournalEntry(childId, entryId).catch((err) => {
          console.error("Failed to delete journal entry:", err);
        });
      }
    },
    [childId]
  );

  const clearJournal = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setEntries([]);
  }, []);

  return { entries, patterns, loading, addEntry, removeEntry, clearJournal };
}
