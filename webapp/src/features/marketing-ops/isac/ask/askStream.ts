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

import type { AskEvent, ChatMessage, QuestionOption, RowsBlock, StoredTurn, TraceStep } from "./askTypes";

/** Splits server-sent events off the front of `buffer`: frames end with a blank line,
 * each with one `data: {json}` line. Returns the events and what's left over. */
export function readSseFrames(buffer: string): { events: AskEvent[]; rest: string } {
  const events: AskEvent[] = [];
  let rest = buffer;
  let idx: number;
  while ((idx = rest.indexOf("\n\n")) >= 0) {
    const frame = rest.slice(0, idx);
    rest = rest.slice(idx + 2);
    const line = frame.split("\n").find((l) => l.startsWith("data:"));
    if (!line) continue;
    try {
      events.push(JSON.parse(line.slice(5).trim()) as AskEvent);
    } catch {
      // A malformed frame is skipped, so one bad frame can't end the stream.
    }
  }
  return { events, rest };
}

/** The in-flight answer after one stream event. */
export function applyAskEvent(m: ChatMessage, evt: AskEvent): ChatMessage {
  switch (evt.type) {
    case "token":
      return { ...m, text: m.text + String(evt.text ?? "") };
    case "reasoning_end":
      // What streamed was narration before a tool call, not the answer.
      return { ...m, reasoning: [m.reasoning, m.text.trim()].filter(Boolean).join("\n\n"), text: "" };
    case "tool":
      return {
        ...m,
        steps: [...m.steps, { tool: String(evt.name ?? ""), input: (evt.input as Record<string, unknown>) ?? {} }],
      };
    case "tool_result": {
      const steps = m.steps.slice();
      for (let i = steps.length - 1; i >= 0; i -= 1) {
        if (steps[i].tool === evt.name && !steps[i].done) {
          steps[i] = {
            ...steps[i],
            done: true,
            total: evt.total as number | undefined,
            returned: evt.returned as number | undefined,
            ms: evt.ms as number | undefined,
            error: evt.error as string | undefined,
          };
          break;
        }
      }
      return { ...m, steps };
    }
    case "rows": {
      const block: RowsBlock = {
        tool: String(evt.tool ?? ""),
        input: evt.input as Record<string, unknown> | undefined,
        kind: evt.kind as string | undefined,
        source: evt.source as string | undefined,
        total: evt.total as number | undefined,
        columns: evt.columns as RowsBlock["columns"],
        items: (evt.items as Record<string, unknown>[]) ?? [],
      };
      return { ...m, rows: [...m.rows, block] };
    }
    case "action":
      return {
        ...m,
        actions: [
          ...(m.actions ?? []),
          {
            action: String(evt.action ?? ""),
            name: String(evt.name ?? ""),
            total: Number(evt.total ?? 0),
            will_save: Number(evt.will_save ?? 0),
            filters: (evt.filters as Record<string, unknown>) ?? {},
            target: evt.target === "leads" || evt.target === "accounts" ? evt.target : undefined,
            ids: Array.isArray(evt.ids) ? evt.ids.filter((id): id is number => typeof id === "number") : undefined,
            count: typeof evt.count === "number" ? evt.count : undefined,
            labels: Array.isArray(evt.labels) ? evt.labels.map(String) : undefined,
            skipped_optout: typeof evt.skipped_optout === "number" ? evt.skipped_optout : undefined,
          },
        ],
      };
    case "question":
      return {
        ...m,
        question: {
          question: String(evt.question ?? ""),
          options: (evt.options as QuestionOption[] | undefined) ?? [],
          allow_other: evt.allow_other !== false,
        },
      };
    case "tool_error":
      return { ...m, text: `${m.text}\n\n_${String(evt.message ?? "A step was skipped.")}_` };
    case "done": {
      const trace = evt.trace as { id?: string } | undefined;
      // If nothing streamed (a proxy buffered it), the final payload has it all.
      return {
        ...m,
        text: m.text || String(evt.text ?? ""),
        reasoning: m.reasoning || String(evt.reasoning ?? "") || undefined,
        turnId: trace?.id,
      };
    }
    case "error":
      return { ...m, error: String(evt.message ?? "Something went wrong."), streaming: false };
    default:
      return m;
  }
}

let lastId = 0;
export const nextMessageId = () => ++lastId;

/** A saved conversation's turns as chat messages. */
export function messagesFromTurns(turns: StoredTurn[]): ChatMessage[] {
  return turns.flatMap((turn): ChatMessage[] => [
    { id: nextMessageId(), role: "user", text: turn.prompt, rows: [], steps: [] },
    {
      id: nextMessageId(),
      role: "assistant",
      text: turn.answer || "",
      reasoning: turn.reasoning || undefined,
      rows: [],
      steps: (turn.steps ?? []).map((s: TraceStep) => ({ ...s, done: true })),
      turnId: turn.id,
      rating: turn.rating,
      restored: true,
    },
  ]);
}

/** The list without a failed answer and the question just before it. */
export function withoutFailedTurn(list: ChatMessage[], id: number | undefined): ChatMessage[] {
  const i = id === undefined ? -1 : list.findIndex((m) => m.id === id);
  if (i < 0) return list;
  const from = i > 0 && list[i - 1].role === "user" ? i - 1 : i;
  return [...list.slice(0, from), ...list.slice(i + 1)];
}

/** A failed answer in words. A dropped connection says so plainly. */
export function describeAskFailure(e: unknown): string {
  const text = e instanceof Error ? e.message : String(e ?? "");
  const transport =
    e instanceof TypeError ||
    (e instanceof DOMException && e.name === "AbortError") ||
    /network ?error|failed to fetch|load failed|body stream|aborted/i.test(text);
  if (transport) return "The connection to ISAC dropped before the answer finished.";
  return text || "Something went wrong.";
}
