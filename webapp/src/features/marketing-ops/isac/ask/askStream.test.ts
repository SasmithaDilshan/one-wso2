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

import { describe, expect, it } from "vitest";
import {
  applyAskEvent,
  describeAskFailure,
  messagesFromTurns,
  readSseFrames,
  withoutFailedTurn,
} from "./askStream";
import type { ChatMessage } from "./askTypes";

const answer = (over: Partial<ChatMessage> = {}): ChatMessage => ({
  id: 1,
  role: "assistant",
  text: "",
  rows: [],
  steps: [],
  streaming: true,
  ...over,
});

describe("readSseFrames", () => {
  it("reads whole frames and keeps a partial one for the next chunk", () => {
    const { events, rest } = readSseFrames('data: {"type":"token","text":"Hi"}\n\ndata: {"type":"tok');
    expect(events).toEqual([{ type: "token", text: "Hi" }]);
    expect(rest).toBe('data: {"type":"tok');
    expect(readSseFrames(`${rest}en","text":"!"}\n\n`).events).toEqual([{ type: "token", text: "!" }]);
  });

  it("skips frames without data or with broken JSON", () => {
    expect(readSseFrames(": keep-alive\n\ndata: {oops\n\n").events).toEqual([]);
  });
});

describe("applyAskEvent", () => {
  it("streams text, and moves narration before a tool call into reasoning", () => {
    let m = applyAskEvent(answer(), { type: "token", text: "Let me look. " });
    m = applyAskEvent(m, { type: "reasoning_end" });
    m = applyAskEvent(m, { type: "token", text: "Found 3." });
    expect(m.reasoning).toBe("Let me look.");
    expect(m.text).toBe("Found 3.");
  });

  it("opens a trace step and closes it with its result", () => {
    let m = applyAskEvent(answer(), { type: "tool", name: "search_accounts", input: { region: "APAC" } });
    m = applyAskEvent(m, { type: "tool_result", name: "search_accounts", total: 12, ms: 900 });
    expect(m.steps).toEqual([{ tool: "search_accounts", input: { region: "APAC" }, done: true, total: 12, ms: 900, returned: undefined, error: undefined }]);
  });

  it("adds result tables, questions and proposed actions", () => {
    let m = applyAskEvent(answer(), { type: "rows", tool: "search_people", items: [{ id: 1 }], total: 40 });
    m = applyAskEvent(m, { type: "question", question: "Which region?", options: [{ label: "APAC" }] });
    m = applyAskEvent(m, { type: "action", action: "enrich_leads", target: "leads", ids: [4, "x", 9], count: 2, total: 2, labels: ["Kim"], skipped_optout: 1 });
    expect(m.rows[0]).toMatchObject({ tool: "search_people", total: 40, items: [{ id: 1 }] });
    expect(m.question).toEqual({ question: "Which region?", options: [{ label: "APAC" }], allow_other: true });
    expect(m.actions).toEqual([
      { action: "enrich_leads", name: "", total: 2, will_save: 0, filters: {}, target: "leads", ids: [4, 9], count: 2, labels: ["Kim"], skipped_optout: 1 },
    ]);
    m = applyAskEvent(m, { type: "action", action: "save_apollo_list", name: "APAC banks", total: 300, will_save: 200, filters: { region: "APAC" }, target: "evil" });
    expect(m.actions?.[1]).toMatchObject({ action: "save_apollo_list", name: "APAC banks", total: 300, will_save: 200, filters: { region: "APAC" }, target: undefined });
  });

  it("falls back to the final payload when nothing streamed, and records the turn id", () => {
    const m = applyAskEvent(answer(), { type: "done", text: "All done.", trace: { id: "t1" } });
    expect(m).toMatchObject({ text: "All done.", turnId: "t1" });
  });

  it("records an error the server sent", () => {
    expect(applyAskEvent(answer(), { type: "error", message: "Model unavailable" })).toMatchObject({
      error: "Model unavailable",
      streaming: false,
    });
  });
});

describe("conversation helpers", () => {
  it("rebuilds a saved conversation as question and answer pairs", () => {
    const msgs = messagesFromTurns([
      { id: "t1", prompt: "Hot accounts?", answer: "Three.", rating: 1, steps: [{ tool: "search_accounts", input: {} }] },
    ]);
    expect(msgs.map((m) => m.role)).toEqual(["user", "assistant"]);
    expect(msgs[1]).toMatchObject({ text: "Three.", turnId: "t1", rating: 1, restored: true });
    expect(msgs[1].steps[0].done).toBe(true);
  });

  it("drops a failed answer and its question before a retry", () => {
    const list: ChatMessage[] = [
      { id: 1, role: "user", text: "a", rows: [], steps: [] },
      { id: 2, role: "assistant", text: "", rows: [], steps: [], error: "x" },
    ];
    expect(withoutFailedTurn(list, 2)).toEqual([]);
    expect(withoutFailedTurn(list, undefined)).toBe(list);
  });

  it("says plainly when the connection dropped", () => {
    expect(describeAskFailure(new TypeError("Failed to fetch"))).toBe(
      "The connection to ISAC dropped before the answer finished.",
    );
    expect(describeAskFailure(new Error("Rate limited"))).toBe("Rate limited");
  });
});
