"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { normalizeResume } from "./document";
import { createBlankResume, createSampleResume } from "./sample";
import { buildStudioDocument, projectStudioDocument } from "./studio-document";
import { type Resume, uid } from "./types";

export const STORAGE_KEY = "resumeforge:v1";
export type SaveState = "loading" | "saved" | "unavailable" | "conflict" | "recovered";
export interface Workspace { resumes: Resume[]; activeId: string; baselines: Record<string, Resume> }

function migrateResume(input: unknown): Resume | null {
  const resume = normalizeResume(input);
  if (!resume || !Object.keys(resume.document?.blocks ?? {}).length) return resume;
  return projectStudioDocument(resume, buildStudioDocument(resume));
}

export function readWorkspace(value: unknown): Workspace | null {
  if (!value || typeof value !== "object" || !Array.isArray((value as Workspace).resumes)) return null;
  const raw = value as Workspace;
  const seen = new Set<string>();
  const resumes = raw.resumes.map(migrateResume).filter((resume): resume is Resume => !!resume && !seen.has(resume.id) && !!seen.add(resume.id));
  if (!resumes.length) return null;
  const baselines: Record<string, Resume> = Object.create(null);
  for (const [id, baseline] of Object.entries(raw.baselines ?? {})) {
    const normalized = migrateResume(baseline);
    if (normalized && seen.has(id)) baselines[id] = normalized;
  }
  return { resumes, baselines, activeId: seen.has(raw.activeId) ? raw.activeId : resumes[0].id };
}

export function importCandidates(data: unknown): Resume[] {
  const single = migrateResume(data);
  if (single) return [single];
  return readWorkspace(data)?.resumes ?? [];
}

function initial(): Workspace {
  const sample = createSampleResume();
  return { resumes: [sample], activeId: sample.id, baselines: {} };
}

interface ResumeContext extends Workspace {
  resume: Resume;
  baseline: Resume | null;
  status: SaveState;
  ready: boolean;
  recovery: () => string | null;
  update: (fn: (resume: Resume) => Resume) => void;
  select: (id: string) => void;
  create: (sample?: boolean) => void;
  duplicate: () => void;
  remove: () => void;
  reset: () => void;
  restore: (resume: Resume) => void;
  setBaseline: () => void;
  importResumes: (resumes: Resume[]) => void;
}

const Context = createContext<ResumeContext | null>(null);

export function ResumeProvider({ children }: { children: ReactNode }) {
  const [workspace, setWorkspace] = useState(initial);
  const [status, setStatus] = useState<SaveState>("loading");
  const [ready, setReady] = useState(false);
  const state = useRef(workspace);
  const stored = useRef<string | null>(null);
  const original = useRef<string | null>(null);
  const unlocked = useRef(false);
  const dirty = useRef(false);

  useEffect(() => {
    let mounted = true;
    queueMicrotask(() => {
      if (!mounted) return;
      let next: SaveState = "saved";
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        stored.current = raw;
        if (raw) {
          try {
            const parsed: unknown = JSON.parse(raw);
            const recovered = readWorkspace(parsed);
            if (!recovered) throw new Error("Unreadable workspace");
            if ((parsed as Workspace).resumes.length !== recovered.resumes.length) {
              original.current = raw;
              next = "recovered";
            }
            state.current = recovered;
            setWorkspace(recovered);
          } catch {
            original.current = raw;
            next = "recovered";
          }
        }
      } catch { next = "unavailable"; }
      unlocked.current = true;
      setStatus(next);
      setReady(true);
    });
    const leaving = (event: BeforeUnloadEvent) => {
      if (dirty.current) { event.preventDefault(); event.returnValue = ""; }
    };
    const onStorage = (event: StorageEvent) => {
      if ((event.key === STORAGE_KEY || event.key === null) && event.newValue !== stored.current) setStatus("conflict");
    };
    window.addEventListener("beforeunload", leaving);
    window.addEventListener("storage", onStorage);
    return () => { mounted = false; window.removeEventListener("beforeunload", leaving); window.removeEventListener("storage", onStorage); };
  }, []);

  const mutate = useCallback((fn: (old: Workspace, resume: Resume) => Workspace) => {
    if (!unlocked.current) return;
    const old = state.current;
    const active = old.resumes.find((r) => r.id === old.activeId) ?? old.resumes[0];
    const next = fn(old, active);
    if (next === old) return;
    state.current = next;
    setWorkspace(next);
    dirty.current = true;
    try {
      if (localStorage.getItem(STORAGE_KEY) !== stored.current) { setStatus("conflict"); return; }
      if (original.current && !localStorage.getItem(`${STORAGE_KEY}:recovery`)) localStorage.setItem(`${STORAGE_KEY}:recovery`, original.current);
      const serialized = JSON.stringify(next);
      localStorage.setItem(STORAGE_KEY, serialized);
      stored.current = serialized;
      dirty.current = false;
      setStatus(original.current ? "recovered" : "saved");
    } catch { setStatus("unavailable"); }
  }, []);

  const value = useMemo<ResumeContext>(() => {
    const resume = workspace.resumes.find((r) => r.id === workspace.activeId) ?? workspace.resumes[0];
    const append = (old: Workspace, resumes: Resume[]) => ({ ...old, resumes: [...old.resumes, ...resumes], activeId: resumes[0].id });
    function modify(old: Workspace, active: Resume, revised: Resume) {
      return { ...old, resumes: old.resumes.map((r) => r.id === active.id ? { ...revised, updatedAt: Date.now() } : r) };
    }
    return {
      ...workspace, resume, baseline: workspace.baselines[resume.id] ?? null, status, ready,
      recovery: () => original.current,
      update: (fn) => mutate((old, active) => { const next = fn(active); return next === active ? old : modify(old, active, next); }),
      select: (id) => mutate((old) => old.activeId === id || !old.resumes.some((r) => r.id === id) ? old : { ...old, activeId: id }),
      create: (sample) => mutate((old) => append(old, [sample ? createSampleResume() : createBlankResume()])),
      duplicate: () => mutate((old, active) => append(old, [{ ...structuredClone(active), id: uid(), name: `${active.name} (copy)`, updatedAt: Date.now() }])),
      remove: () => mutate((old, active) => {
        const remaining = old.resumes.filter((r) => r.id !== active.id);
        const resumes = remaining.length ? remaining : [createBlankResume()];
        const baselines = { ...old.baselines }; delete baselines[active.id];
        return { resumes, activeId: resumes[0].id, baselines };
      }),
      reset: () => mutate((old, active) => {
        const baselines = { ...old.baselines }; delete baselines[active.id];
        return { ...modify(old, active, { ...createBlankResume(), id: active.id, name: active.name, template: active.template, document: active.document ? { ...active.document, blocks: {}, sectionLabels: {}, itemIds: {}, outline: ["summary"] } : undefined }), baselines };
      }),
      restore: (source) => mutate((old) => {
        const existing = old.resumes.some((r) => r.id === source.id);
        return existing ? modify({ ...old, activeId: source.id }, source, source) : append(old, [source]);
      }),
      setBaseline: () => mutate((old, active) => ({ ...old, baselines: { ...old.baselines, [active.id]: structuredClone(active) } })),
      importResumes: (resumes) => { if (resumes.length) mutate((old) => append(old, resumes.map((r) => ({ ...r, id: uid(), updatedAt: Date.now() })))); },
    };
  }, [mutate, ready, status, workspace]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useResume() {
  const value = useContext(Context);
  if (!value) throw new Error("ResumeProvider is required");
  return value;
}
