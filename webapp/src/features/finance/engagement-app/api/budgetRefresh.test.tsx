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
// KIND, either express or implied. See the License for the
// specific language governing permissions and limitations
// under the License.

import { describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";

vi.mock("@api/http", () => ({ authedPost: vi.fn(async () => ({})), authedPatch: vi.fn(async () => ({})), authedPut: vi.fn(), authedDelete: vi.fn(async () => undefined) }));
vi.mock("./engagementBasis", () => ({
  ENGAGEMENT_KEY_ROOT: "engagement",
  useEngagementBasis: () => ({ getToken: async () => "t", key: (...parts: unknown[]) => ["engagement", "u1", ...parts] }),
}));

import { useAddInvoice, useInvoiceBatch, usePaymentBatch, useSaveAllocationType, useSavePayment } from "./useEngagementMutations";

function setup() {
  const client = new QueryClient();
  const spy = vi.spyOn(client, "invalidateQueries");
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  const invalidatedBudgets = () => spy.mock.calls.some(([f]) => JSON.stringify(f?.queryKey) === JSON.stringify(["engagement", "u1", "budgets"]));
  return { wrapper, invalidatedBudgets };
}

async function fire<V>(useHook: () => { mutateAsync: (v: V) => Promise<unknown> }, vars: V): Promise<boolean> {
  const { wrapper, invalidatedBudgets } = setup();
  const { result } = renderHook(useHook, { wrapper });
  await act(async () => {
    await result.current.mutateAsync(vars);
  });
  return invalidatedBudgets();
}

describe("budget figures refresh after cost changes", () => {
  const invoice = { invoiceNumber: "A1", month: "Nov", costType: "Air Ticket", amount: 10, currency: "USD" };

  it("invalidates the budget queries once an invoice is added or pushed", async () => {
    expect(await fire(useAddInvoice, { jobNumber: "J", invoice, idempotencyKey: "k" })).toBe(true);
    expect(await fire(useInvoiceBatch, { action: "push", ids: ["1"] })).toBe(true);
  });

  it("invalidates the budget queries once a payment is added or pushed", async () => {
    expect(await fire(useSavePayment, { jobNumber: "J", amount: 5, idempotencyKey: "k" })).toBe(true);
    expect(await fire(usePaymentBatch, { action: "push", ids: ["P"] })).toBe(true);
  });
});

describe("an allocation type's line refreshes what shows it", () => {
  it("invalidates the budget figures, the Budget Line column's data and the allocation rows after a type is saved", async () => {
    const { wrapper } = setup();
    const client = (wrapper({ children: null }) as { props: { client: QueryClient } }).props.client;
    const spy = vi.spyOn(client, "invalidateQueries");
    const { result } = renderHook(useSaveAllocationType, { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ id: "1", engagementTypeId: 3, name: "Pre-Sale", code: "PS", budgetLineCode: "SALES_EU" });
    });
    const keys = spy.mock.calls.map(([f]) => JSON.stringify(f?.queryKey));
    for (const part of ["settings", "budgets", "allocations", "travel-requests"]) expect(keys.some((k) => k.includes(`"${part}"`))).toBe(true);
  });
});

describe("a saved budget line is in the list when the save settles", () => {
  it("waits for the budget queries to be read again before it settles", async () => {
    const { wrapper } = setup();
    const client = (wrapper({ children: null }) as { props: { client: QueryClient } }).props.client;
    let release: () => void = () => undefined;
    const pending = new Promise<void>((r) => (release = r));
    vi.spyOn(client, "invalidateQueries").mockImplementation(() => pending);
    const { useSaveBudgetLine } = await import("./budgetApi");
    const { authedPut } = await import("@api/http");
    vi.mocked(authedPut).mockResolvedValue({});
    const { result } = renderHook(useSaveBudgetLine, { wrapper });
    let settled = false;
    act(() => {
      void result.current.mutateAsync({ id: 7, body: { year: 2027, code: "A", functionName: "Sales", subFunction: "EU", amountUsd: 1, sortOrder: 1 } }).then(() => (settled = true));
    });
    await act(async () => void (await Promise.resolve()));
    expect(settled).toBe(false);
    await act(async () => {
      release();
      await Promise.resolve();
    });
    await vi.waitFor(() => expect(settled).toBe(true));
  });
});

describe("a decision is bound to what the approver saw", () => {
  it("sends the stateKey of the item the dialog was opened with", async () => {
    const { wrapper } = setup();
    const { useDecideBudgetApproval } = await import("./budgetApi");
    const { authedPost } = await import("@api/http");
    vi.mocked(authedPost).mockClear();
    vi.mocked(authedPost).mockResolvedValue({ state: "Approved" });
    const { result } = renderHook(useDecideBudgetApproval, { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ item: { allocationId: "1234", stateKey: "Pending#3" } as never, decision: "Approved" });
    });
    expect(vi.mocked(authedPost).mock.calls[0][2]).toMatchObject({ decision: "Approved", stateKey: "Pending#3" });
  });
});
