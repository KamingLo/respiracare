"use client";

import { useCallback, useSyncExternalStore } from "react";
import { apiPatch } from "./api";
import { STAGE_STATUS } from "./live";

const listeners = new Set<() => void>();
const overrides = new Map<string, number>();
let version = 0;

function emit() {
  version += 1;
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useStageVersion(): number {
  return useSyncExternalStore(
    subscribe,
    () => version,
    () => 0,
  );
}

export function getStage(id: string, fallback: number): number {
  return overrides.get(id) ?? fallback;
}

export async function setClusterStage(id: string, next: number, prev: number): Promise<void> {
  overrides.set(id, next);
  emit();
  try {
    await apiPatch(`/clusters/${id}`, { status: STAGE_STATUS[next] }, true);
  } catch {
    overrides.set(id, prev);
    emit();
  }
}

export function useClusterStage(id: string, fallback: number): [number, (stage: number) => void] {
  const stage = useSyncExternalStore(
    subscribe,
    () => overrides.get(id) ?? fallback,
    () => fallback,
  );
  const set = useCallback(
    (next: number) => {
      void setClusterStage(id, next, overrides.get(id) ?? fallback);
    },
    [id, fallback],
  );
  return [stage, set];
}