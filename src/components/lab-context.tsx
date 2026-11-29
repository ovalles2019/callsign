"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

import type { Policy, SessionView } from "@/lib/types";
import { SESSION_RE } from "@/lib/types";

const STORAGE_KEY = "callsign.bench";

type LabContextValue = {
  session: SessionView | null;
  loading: boolean;
  saving: boolean;
  error: string | null;
  notice: string | null;
  refresh: () => Promise<void>;
  updatePolicy: (patch: Partial<Policy> & { preset?: "hardened" | "open" }) => Promise<void>;
  rotateToken: () => Promise<void>;
  clearAudit: () => Promise<void>;
  newBench: () => Promise<void>;
  replaceSession: (session: SessionView) => void;
};

const LabContext = createContext<LabContextValue | null>(null);

export function LabProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<SessionView | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const openExisting = useCallback(async (id: string) => {
    const response = await fetch(`/api/sessions/${id}`);
    if (!response.ok) return null;
    return (await response.json()) as SessionView;
  }, []);

  const createBench = useCallback(async () => {
    const response = await fetch("/api/sessions", { method: "POST" });
    if (!response.ok) throw new Error(await readError(response));
    const created = (await response.json()) as SessionView;
    localStorage.setItem(STORAGE_KEY, created.id);
    return created;
  }, []);

  const refresh = useCallback(async () => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored || !SESSION_RE.test(stored)) {
      setSession(await createBench());
      return;
    }
    const existing = await openExisting(stored);
    if (!existing) {
      setNotice("The previous bench was cleared with the server restart. This is a new one.");
      setSession(await createBench());
      return;
    }
    setSession(existing);
  }, [createBench, openExisting]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored && SESSION_RE.test(stored)) {
          const existing = await openExisting(stored);
          if (cancelled) return;
          if (existing) {
            setSession(existing);
            return;
          }
          setNotice("The previous bench was cleared with the server restart. This is a new one.");
        }
        const created = await createBench();
        if (!cancelled) setSession(created);
      } catch (cause) {
        if (!cancelled) setError(cause instanceof Error ? cause.message : "The bench could not be opened.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [createBench, openExisting]);

  const updatePolicy = useCallback(
    async (patch: Partial<Policy> & { preset?: "hardened" | "open" }) => {
      if (!session) return;
      setSaving(true);
      setError(null);
      try {
        const response = await fetch(`/api/sessions/${session.id}/policy`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(patch),
        });
        if (!response.ok) throw new Error(await readError(response));
        setSession((await response.json()) as SessionView);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "The policy could not be saved.");
      } finally {
        setSaving(false);
      }
    },
    [session],
  );

  const rotateToken = useCallback(async () => {
    if (!session) return;
    setSaving(true);
    setError(null);
    try {
      const response = await fetch(`/api/sessions/${session.id}/token`, { method: "POST" });
      if (!response.ok) throw new Error(await readError(response));
      setSession((await response.json()) as SessionView);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The token could not be rotated.");
    } finally {
      setSaving(false);
    }
  }, [session]);

  const clearAudit = useCallback(async () => {
    if (!session) return;
    setSaving(true);
    setError(null);
    try {
      const response = await fetch(`/api/sessions/${session.id}/audit`, { method: "DELETE" });
      if (!response.ok) throw new Error(await readError(response));
      setSession((await response.json()) as SessionView);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The audit could not be cleared.");
    } finally {
      setSaving(false);
    }
  }, [session]);

  const newBench = useCallback(async () => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      setSession(await createBench());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "A new bench could not be opened.");
    } finally {
      setSaving(false);
    }
  }, [createBench]);

  const value = useMemo<LabContextValue>(
    () => ({
      session,
      loading,
      saving,
      error,
      notice,
      refresh,
      updatePolicy,
      rotateToken,
      clearAudit,
      newBench,
      replaceSession: setSession,
    }),
    [session, loading, saving, error, notice, refresh, updatePolicy, rotateToken, clearAudit, newBench],
  );

  return <LabContext.Provider value={value}>{children}</LabContext.Provider>;
}

export function useLab(): LabContextValue {
  const value = useContext(LabContext);
  if (!value) throw new Error("useLab must be used inside LabProvider");
  return value;
}

async function readError(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { error?: string };
    if (body.error) return body.error;
  } catch {
    return `Request failed (${response.status}).`;
  }
  return `Request failed (${response.status}).`;
}
