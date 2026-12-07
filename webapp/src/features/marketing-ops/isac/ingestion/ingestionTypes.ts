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

// Wire shapes of ISAC's /sync, /upload and /data-imports endpoints.

export type RunStatus = "running" | "interrupted" | "done" | "failed";

/** GET /sync/{source}/state. */
export interface SourceSyncState {
  last_sync: string | null;
  last_sync_at?: string | null;
}

/** GET /sync/g2/state: per WSO2 product. */
export type G2SyncState = Record<string, { account_intent?: string; account_intent_at?: string } | null>;

/** GET /sync/{source}/{run_id}. G2 reports rows per product instead of `rows`. */
export interface SourceRun {
  run_id: string;
  status: RunStatus;
  rows?: number | null;
  new?: number | null;
  updated?: number | null;
  rows_so_far?: number | null;
  error: string | null;
  started_at?: string | null;
  last_heartbeat?: string | null;
  products?: Record<string, { account_intent?: { rows: number } }>;
}

/** GET /sync/relink-companies/{run_id}. */
export interface RelinkRun {
  run_id: string;
  status: RunStatus;
  total_linked: number | null;
  total_orphan: number | null;
  merge?: { companies_merged?: number } | null;
  domain_merge?: { companies_merged?: number } | null;
  domain_heal?: {
    dry_run?: boolean;
    filled?: number;
    fillable?: number;
    ambiguous?: number;
    contested?: number;
    contested_groups?: Record<string, number[]>;
    error?: string;
  } | null;
  started_at?: string | null;
  last_heartbeat?: string | null;
  error: string | null;
}

export interface CycleStep {
  name: string;
  outcome: string;
  elapsed_seconds?: number;
  rows?: number;
  new?: number;
  updated?: number;
  linked?: number;
  still_orphan?: number;
  reason?: string;
  products?: Record<string, { account_intent?: { rows: number } }>;
  error?: string;
}

/** GET /sync/last-cycle and /sync/last-lead-cycle. */
export interface SyncCycle {
  status: RunStatus;
  started_at: string;
  finished_at: string | null;
  last_heartbeat?: string | null;
  error?: string | null;
  elapsed_seconds: number;
  total: number;
  ok: number;
  failed: number;
  skipped: number;
  syncs: CycleStep[];
}

/** GET/PUT /sync/schedule. Hour and minute are IST. */
export interface SyncSchedule {
  enabled: boolean;
  hour: number;
  minute: number;
  timezone: string;
  next_run?: string | null;
}

/** GET /data-imports/{id}. */
export interface DataImport {
  id: number;
  status: string;
  file_name: string | null;
  rows_imported: number;
  error_msg: string | null;
}
