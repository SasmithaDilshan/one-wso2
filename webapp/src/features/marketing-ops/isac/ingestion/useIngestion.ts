// Copyright (c) 2026 WSO2 LLC. (https://www.wso2.com).
//
// WSO2 LLC. licenses this file to you under the Apache License,
// Version 2.0 (the "License"); you may not use this file except
// in compliance with the License.
// You may obtain a copy of the License at
//
// http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing,
// software distributed under the License is distributed on an
// "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY
// KIND, either express or implied.  See the License for the
// specific language governing permissions and limitations
// under the License.

import { useCallback } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { authedGet, authedPost, authedPostForm, authedPut, HttpError } from "@api/http";
import { httpRetry } from "@api/errors";
import { isacServiceUrls as urls } from "@config/apiConfig";
import { required, useBase, useIsacMe } from "../api/useIsac";
import type {
  DataImport,
  G2SyncState,
  SourceRun,
  SourceSyncState,
  SyncCycle,
  SyncSchedule,
} from "./ingestionTypes";
import { g2LastSync, looksDead, syncType } from "./syncFormat";

export type CycleKind = "full" | "lead";

const ING = ["isac", "ingestion"] as const;
const KEY = {
  state: (source: string) => [...ING, "state", source] as const,
  run: (source: string, runId: string) => [...ING, "run", source, runId] as const,
  active: [...ING, "active"] as const,
  cycle: (kind: CycleKind) => [...ING, "cycle", kind] as const,
  schedule: [...ING, "schedule"] as const,
  dataImport: (id: number) => [...ING, "import", id] as const,
};

export const INGEST_POLL_MS = 3000;
const ACTIVE_RUNS_MS = 30_000;
const CYCLE_RUNNING_MS = 5000;
const CYCLE_IDLE_MS = 60_000;

const FINISHED_RUN = new Set(["done", "failed"]);
const FINISHED_IMPORT = new Set(["done", "partial", "failed"]);

/** Poll until `finished`; stop on a 4xx (an unknown or expired run), which re-asking won't change. */
function pollUntil(finished: Set<string>, state: { data?: { status: string } | null; error: unknown }) {
  if (state.data && finished.has(state.data.status)) return false;
  if (state.error instanceof HttpError && state.error.status >= 400 && state.error.status < 500) return false;
  return INGEST_POLL_MS;
}

export function useIsacIsAdmin(): boolean {
  return useIsacMe().data?.role === "admin";
}

// Everything new data can move: ISAC's screens and every source's last-sync date.
function useInvalidateIngested() {
  const qc = useQueryClient();
  return useCallback(() => {
    for (const part of ["dashboard", "trends", "leads", "follows"]) {
      void qc.invalidateQueries({ queryKey: ["isac", part] });
    }
    void qc.invalidateQueries({ queryKey: [...ING, "state"] });
  }, [qc]);
}

// ---- per-source sync -------------------------------------------------------

export function useSourceState(source: string) {
  const { getAccessToken, ready } = useBase();
  return useQuery<SourceSyncState>({
    queryKey: KEY.state(source),
    enabled: ready,
    queryFn: async () => {
      const token = await getAccessToken();
      if (source === "g2") return g2LastSync(await authedGet<G2SyncState>(urls.sourceState(source), token));
      return authedGet<SourceSyncState>(urls.sourceState(source), token);
    },
    retry: httpRetry,
  });
}

/** `{sync_type: run_id}` for every live run, so a row can follow a run it didn't start. */
export function useActiveRuns() {
  const { getAccessToken, ready } = useBase();
  return useQuery<Record<string, string>>({
    queryKey: KEY.active,
    enabled: ready,
    queryFn: async () => authedGet<Record<string, string>>(urls.activeRuns, await getAccessToken()),
    refetchInterval: ACTIVE_RUNS_MS,
    retry: httpRetry,
  });
}

// A run we just started is the live one for its type, whatever an older
// /sync/active-runs answer still says; later refreshes still find external runs.
function useRecordStartedRun() {
  const qc = useQueryClient();
  return useCallback(
    (type: string, runId: string) => {
      void qc.cancelQueries({ queryKey: KEY.active });
      qc.setQueryData<Record<string, string>>(KEY.active, (prev) => ({ ...prev, [type]: runId }));
    },
    [qc],
  );
}

// "interrupted" is not the end: ISAC relaunches it on the same run id within a minute.
export function useSourceRun<T extends { status: string } = SourceRun>(source: string, runId: string | null) {
  const { getAccessToken, ready } = useBase();
  const qc = useQueryClient();
  const invalidate = useInvalidateIngested();
  return useQuery<T>({
    queryKey: KEY.run(source, runId ?? ""),
    enabled: ready && runId !== null,
    queryFn: async () => {
      const key = KEY.run(source, runId!);
      const before = qc.getQueryData<T>(key);
      const run = await authedGet<T>(urls.sourceRun(source, runId!), await getAccessToken());
      if (FINISHED_RUN.has(run.status) && !FINISHED_RUN.has(before?.status ?? "")) invalidate();
      return run;
    },
    refetchInterval: (query) => pollUntil(FINISHED_RUN, query.state),
    retry: httpRetry,
  });
}

// Pulls from an external API, so never retried.
export function useStartSourceSync() {
  const { getAccessToken } = useBase();
  const recordStarted = useRecordStartedRun();
  return useMutation({
    mutationFn: async ({ source, full = false }: { source: string; full?: boolean }) => {
      const url = full ? urls.sourceFullSync(source) : urls.sourceSync(source);
      const body = source === "g2" ? { full_sync: false } : {};
      return required(await authedPost<{ run_id: string }>(url, await getAccessToken(), body), "run id").run_id;
    },
    onSuccess: (runId, { source }) => recordStarted(syncType(source), runId),
  });
}

/** Re-link companies. `domainDryRun` only reports the domain claims; making them is admin-only. */
export function useStartRelink() {
  const { getAccessToken } = useBase();
  const recordStarted = useRecordStartedRun();
  return useMutation({
    mutationFn: async (domainDryRun: boolean) =>
      required(await authedPost<{ run_id: string }>(urls.relink(domainDryRun), await getAccessToken(), {}), "run id").run_id,
    onSuccess: (runId) => recordStarted("company_relinker", runId),
  });
}

/** Admin: fail a run that stopped beating, so a new one can start now. */
export function useResetSync() {
  const { getAccessToken } = useBase();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (type: string) => authedPost<unknown>(urls.syncReset(type), await getAccessToken(), {}),
    onSuccess: () => {
      for (const part of ["run", "active", "cycle", "state"]) void qc.invalidateQueries({ queryKey: [...ING, part] });
    },
  });
}

// ---- daily cycle -----------------------------------------------------------

/** The last full or lead-only cycle; null until one has run (ISAC answers 404). */
export function useSyncCycle(kind: CycleKind) {
  const { getAccessToken, ready } = useBase();
  const qc = useQueryClient();
  const invalidate = useInvalidateIngested();
  return useQuery<SyncCycle | null>({
    queryKey: KEY.cycle(kind),
    enabled: ready,
    queryFn: async () => {
      const url = kind === "full" ? urls.lastCycle : urls.lastLeadCycle;
      let cycle: SyncCycle;
      try {
        cycle = await authedGet<SyncCycle>(url, await getAccessToken());
      } catch (err) {
        if (err instanceof HttpError && err.status === 404) return null;
        throw err;
      }
      const before = qc.getQueryData<SyncCycle | null>(KEY.cycle(kind));
      if (before?.status === "running" && cycle.status !== "running") invalidate();
      return cycle;
    },
    refetchInterval: (query) => {
      const cycle = query.state.data;
      return cycle?.status === "running" && !looksDead(cycle) ? CYCLE_RUNNING_MS : CYCLE_IDLE_MS;
    },
    retry: httpRetry,
  });
}

export function useStartCycle(kind: CycleKind) {
  const { getAccessToken } = useBase();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () =>
      authedPost<unknown>(kind === "full" ? urls.startCycle : urls.startLeadCycle, await getAccessToken(), {}),
    onSuccess: () => void qc.invalidateQueries({ queryKey: KEY.cycle(kind) }),
  });
}

export function useSyncSchedule() {
  const { getAccessToken, ready } = useBase();
  return useQuery<SyncSchedule>({
    queryKey: KEY.schedule,
    enabled: ready,
    queryFn: async () => authedGet<SyncSchedule>(urls.syncSchedule, await getAccessToken()),
    retry: httpRetry,
  });
}

export function useSaveSyncSchedule() {
  const { getAccessToken } = useBase();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: { enabled: boolean; hour: number; minute: number }) =>
      required(await authedPut<SyncSchedule>(urls.syncSchedule, await getAccessToken(), body), "schedule"),
    onSuccess: (schedule) => qc.setQueryData(KEY.schedule, schedule),
  });
}

// ---- CSV upload ------------------------------------------------------------

export function useUploadCsv() {
  const { getAccessToken } = useBase();
  return useMutation({
    mutationFn: async ({ endpoint, file, product }: { endpoint: string; file: File; product?: string }) => {
      const form = new FormData();
      form.append("file", file);
      if (product) form.append("wso2_product", product);
      const accepted = await authedPostForm<{ import_id: number }>(urls.upload(endpoint), await getAccessToken(), form);
      return required(accepted, "import id").import_id;
    },
  });
}

export function useDataImport(importId: number | null) {
  const { getAccessToken, ready } = useBase();
  const qc = useQueryClient();
  const invalidate = useInvalidateIngested();
  return useQuery<DataImport>({
    queryKey: KEY.dataImport(importId ?? 0),
    enabled: ready && importId !== null,
    queryFn: async () => {
      const before = qc.getQueryData<DataImport>(KEY.dataImport(importId!));
      const imp = await authedGet<DataImport>(urls.dataImport(importId!), await getAccessToken());
      const finished = FINISHED_IMPORT.has(imp.status) && !FINISHED_IMPORT.has(before?.status ?? "");
      if (finished && imp.status !== "failed") invalidate();
      return imp;
    },
    refetchInterval: (query) => pollUntil(FINISHED_IMPORT, query.state),
    retry: httpRetry,
  });
}
