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

// The open submission is cached for good (staleTime Infinity), so what the cache holds
// after overlapping saves is what a reopened screen starts from.

import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import type { Payload, SubmissionFull } from "../events/eventsTypes";

const authedPut = vi.fn();
vi.mock("@api/http", async () => {
  const actual = await vi.importActual<typeof import("@api/http")>("@api/http");
  return { ...actual, authedPut: (...args: unknown[]) => authedPut(...args) };
});
vi.mock("@hooks/useAccessToken", () => ({ useAccessToken: () => async () => "access-token" }));
vi.mock("@hooks/useAsgardeoSub", () => ({ useAsgardeoSub: () => ({ state: { status: "ready", sub: "u1" } }) }));
vi.mock("@asgardeo/react", () => ({ useAsgardeo: () => ({ isSignedIn: true }) }));

const { useSaveSubmission, resetSaveTracking } = await import("./useEvents");

// The key useSubmission caches a submission under, signed-in user included.
const KEY = ["marketing-ops", "events", "submission", "s1", "u1"];
const rows = (name: string) => ({ tabs: { Booth: [{ name }] } }) as unknown as Payload;

/** A request the test answers when it chooses. */
function pending() {
  let resolve!: (v: unknown) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

let client: QueryClient;
function setup() {
  client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  client.setQueryData(KEY, { id: "s1", payload: rows("A") } as unknown as SubmissionFull);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(() => useSaveSubmission(), { wrapper }).result;
}
const cached = () => (client.getQueryData<SubmissionFull>(KEY)?.payload as unknown as ReturnType<typeof rows>).tabs.Booth[0];
const save = (hook: ReturnType<typeof setup>, name: string) =>
  hook.current.mutateAsync({ id: "s1", payload: rows(name), rowCount: 1 }).catch(() => undefined);

beforeEach(() => {
  resetSaveTracking();
  authedPut.mockReset();
});

describe("useSaveSubmission and the cached rows", () => {
  it("keeps the newest save's rows when an older one answers last", async () => {
    const first = pending();
    const second = pending();
    authedPut.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    const hook = setup();
    let a!: Promise<unknown>, b!: Promise<unknown>;
    await act(async () => {
      a = save(hook, "B1");
      b = save(hook, "B2");
    });
    await act(async () => {
      second.resolve({ id: "s1" });
      await b;
      first.resolve({ id: "s1" });
      await a;
    });
    expect(cached()).toEqual({ name: "B2" });
  });

  it("goes back to what the server holds when the save fails", async () => {
    authedPut.mockRejectedValueOnce(new Error("offline"));
    const hook = setup();
    await act(async () => {
      await save(hook, "B");
    });
    expect(cached()).toEqual({ name: "A" });
  });

  it("takes an older save's rows once the newer one has failed", async () => {
    const first = pending();
    authedPut.mockReturnValueOnce(first.promise).mockRejectedValueOnce(new Error("offline"));
    const hook = setup();
    let a!: Promise<unknown>;
    await act(async () => {
      a = save(hook, "B1");
      await save(hook, "B2");
    });
    expect(cached()).toEqual({ name: "A" });
    await act(async () => {
      first.resolve({ id: "s1" });
      await a;
    });
    expect(cached()).toEqual({ name: "B1" });
  });
});
