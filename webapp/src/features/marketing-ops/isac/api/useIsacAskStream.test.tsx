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

import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { AskEvent } from "../ask/askTypes";
import { useIsacAskApi } from "./useIsac";

const http = vi.hoisted(() => ({ body: [] as string[] }));
vi.mock("@api/http", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@api/http")>()),
  fetchWithReauth: async () => {
    const encoder = new TextEncoder();
    const chunks = http.body.map((c) => encoder.encode(c));
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        chunks.forEach((c) => controller.enqueue(c));
        controller.close();
      },
    });
    return { ok: true, status: 200, body: stream, text: async () => "" } as unknown as Response;
  },
}));
vi.mock("@asgardeo/react", () => ({ useAsgardeo: () => ({ isSignedIn: true }) }));
vi.mock("@hooks/useAccessToken", () => ({ useAccessToken: () => async () => "token" }));

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);

async function run(chunks: string[]) {
  http.body = chunks;
  const events: AskEvent[] = [];
  const { result } = renderHook(() => useIsacAskApi(), { wrapper });
  const done = result.current.stream({ prompt: "q", session_id: null }, (e) => events.push(e));
  return { done, events };
}

beforeEach(() => {
  http.body = [];
});

describe("the Ask AI stream", () => {
  it("delivers events split across chunks and finishes on done", async () => {
    const { done, events } = await run(['data: {"type":"token","text":"Hi"}\n\ndata: {"type":"do', 'ne"}\n\n']);
    await expect(done).resolves.toBeUndefined();
    expect(events.map((e) => e.type)).toEqual(["token", "done"]);
  });

  it("reads a last frame that has no closing blank line", async () => {
    const { done, events } = await run(['data: {"type":"token","text":"Hi"}\n\n', 'data: {"type":"done","session_id":9}']);
    await expect(done).resolves.toBeUndefined();
    expect(events).toEqual([
      { type: "token", text: "Hi" },
      { type: "done", session_id: 9 },
    ]);
  });

  it("treats a server error event as a proper end", async () => {
    const { done } = await run(['data: {"type":"error","message":"Model unavailable"}\n\n']);
    await expect(done).resolves.toBeUndefined();
  });

  it("fails when the connection closes mid-answer, after the text so far", async () => {
    const { done, events } = await run(['data: {"type":"token","text":"Half an ans"}\n\n']);
    await expect(done).rejects.toThrow("The connection to ISAC dropped before the answer finished.");
    expect(events).toEqual([{ type: "token", text: "Half an ans" }]);
  });
});
