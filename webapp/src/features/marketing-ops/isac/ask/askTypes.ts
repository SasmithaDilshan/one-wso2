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

// Ask AI shapes, as ISAC's /ask stream and session endpoints send them.

export interface BackendColumn {
  key: string;
  label: string;
  type?: string;
}

/** One result table the agent pulled. */
export interface RowsBlock {
  tool: string;
  /** The filters behind the rows, so "Download all" can re-run them. */
  input?: Record<string, unknown>;
  kind?: string;
  source?: string;
  total?: number;
  columns?: BackendColumn[];
  items: Record<string, unknown>[];
  /** Download name, e.g. an enriched upload's "<file>-enriched.csv". */
  filename?: string;
}

/** Something the agent proposed but didn't do: nothing happens until it's confirmed. */
export interface ProposedAction {
  /** "save_apollo_list", or "enrich_…". */
  action: string;
  name: string;
  total: number;
  will_save: number;
  filters: Record<string, unknown>;
  target?: "leads" | "accounts";
  ids?: number[];
  count?: number;
  labels?: string[];
  skipped_optout?: number;
}

/** One account from an uploaded list, with how many people ISAC holds there. */
export interface UploadAccount {
  name?: string | null;
  domain?: string | null;
  people: number;
  /** Of `people`, those found by an earlier ZoomInfo or Apollo search. */
  discovered?: number;
}

/** After an account-list upload: who ISAC holds is known, and the user picks where to look next. */
export interface ContactChoice {
  file: string;
  accounts: UploadAccount[];
  items: Record<string, unknown>[];
  total: number;
}

/** One tool call, as the backend ran it. */
export interface TraceStep {
  tool: string;
  input: Record<string, unknown>;
  total?: number;
  returned?: number;
  ms?: number;
  error?: string;
  done?: boolean;
}

export interface QuestionOption {
  label: string;
  description?: string | null;
  recommended?: boolean;
  /** Sent as the reply; null only closes the card. */
  prompt?: string | null;
}

export interface Question {
  question: string;
  options: QuestionOption[];
  allow_other?: boolean;
}

export interface ChatMessage {
  id: number;
  role: "user" | "assistant";
  text: string;
  reasoning?: string;
  rows: RowsBlock[];
  steps: TraceStep[];
  actions?: ProposedAction[];
  contactChoice?: ContactChoice;
  question?: Question;
  /** Reopened from a saved conversation: tables weren't stored. */
  restored?: boolean;
  turnId?: string;
  rating?: number | null;
  /** The prompt this answer is for, so a failed answer can be retried. */
  prompt?: string;
  error?: string;
  streaming?: boolean;
}

export interface ThreadSummary {
  id: number;
  title: string;
  turns: number;
  updated_at: string | null;
}

export interface ThreadList {
  retention_days: number;
  sessions: ThreadSummary[];
}

export interface StoredTurn {
  id: string;
  prompt: string;
  answer: string;
  reasoning?: string;
  rating: number | null;
  steps: TraceStep[];
}

export interface StoredThread {
  id: number;
  turns: StoredTurn[];
}

export type AskEvent = Record<string, unknown> & { type?: string };
