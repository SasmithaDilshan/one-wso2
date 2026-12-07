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

import { describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { Leadership360CalendarSuggestions, Leadership360RequestResults } from "./leadership360RequestTypes";

const authedPost = vi.fn<(url: string, token: string, body: unknown) => Promise<Leadership360RequestResults>>();
vi.mock("@api/http", () => ({
  authedGet: vi.fn(),
  authedPatch: vi.fn(),
  authedPut: vi.fn(),
  authedPost: (url: string, token: string, body: unknown) => authedPost(url, token, body),
}));
vi.mock("@hooks/useAccessToken", () => ({ useAccessToken: () => async () => "token" }));
vi.mock("@config/apiConfig", () => ({
  parServiceUrls: { parLeadership360Requests: (cycleId: number) => `/par-cycles/${cycleId}/leadership-360-requests` },
}));
vi.mock("@features/my/util/digiopsHeaders", () => ({ digiopsHeaders: () => ({}) }));

const { useSendLeadership360Requests } = await import("./useParMutations");

const person = (email: string, alreadyAsked = false) => ({ workEmail: email, employeeName: email, alreadyAsked });
const calendarKey = (leader: string) => ["par-admin-l360-calendar", 7, leader];

describe("useSendLeadership360Requests", () => {
  it("marks the people sent as asked in the loaded calendar suggestions, without reading the calendars again", async () => {
    const qc = new QueryClient();
    const amara: Leadership360CalendarSuggestions = {
      meetingsSince: "2026-07-01",
      people: [person("Aiden@example.com"), person("bianca@example.com"), person("cara@example.com", true)],
    };
    const ben: Leadership360CalendarSuggestions = { meetingsSince: "2026-07-01", people: [person("dan@example.com")] };
    qc.setQueryData(calendarKey("amara@example.com"), amara);
    qc.setQueryData(calendarKey("ben@example.com"), ben);
    authedPost.mockResolvedValue({
      results: [
        { leaderEmail: "amara@example.com", requested: 1, alreadyAsked: [] },
        { leaderEmail: "ben@example.com", requested: 0, alreadyAsked: [], error: "Has no PAR in this cycle." },
      ],
    });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useSendLeadership360Requests(7), { wrapper });

    act(() =>
      result.current.mutate([
        { leaderEmail: "amara@example.com", reviewerEmails: ["aiden@example.com"] },
        { leaderEmail: "ben@example.com", reviewerEmails: ["dan@example.com"] },
      ]),
    );
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    const amaraNow = qc.getQueryData<Leadership360CalendarSuggestions>(calendarKey("amara@example.com"));
    expect(amaraNow?.people.map((p) => [p.workEmail, p.alreadyAsked])).toEqual([
      ["Aiden@example.com", true],
      ["bianca@example.com", false],
      ["cara@example.com", true],
    ]);
    // Nobody about Ben was asked, so his suggestions stay as they were.
    expect(qc.getQueryData(calendarKey("ben@example.com"))).toEqual(ben);
    expect(qc.getQueryState(calendarKey("amara@example.com"))?.isInvalidated).toBe(false);
    expect(qc.getQueryState(calendarKey("ben@example.com"))?.isInvalidated).toBe(false);
  });

  it("stops a calendar reload already on its way, so it can't undo the marks", async () => {
    const qc = new QueryClient();
    const before: Leadership360CalendarSuggestions = { meetingsSince: "2026-07-01", people: [person("aiden@example.com")] };
    qc.setQueryData(calendarKey("amara@example.com"), before);
    // A reload that started before the send, answering with the old marks after it.
    const reload = qc
      .fetchQuery({
        queryKey: calendarKey("amara@example.com"),
        queryFn: () => new Promise<Leadership360CalendarSuggestions>((resolve) => setTimeout(() => resolve(before), 50)),
      })
      .catch(() => undefined);
    authedPost.mockResolvedValue({ results: [{ leaderEmail: "amara@example.com", requested: 1, alreadyAsked: [] }] });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useSendLeadership360Requests(7), { wrapper });

    act(() => result.current.mutate([{ leaderEmail: "amara@example.com", reviewerEmails: ["aiden@example.com"] }]));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    await reload;
    await new Promise((r) => setTimeout(r, 80));
    expect(qc.getQueryData<Leadership360CalendarSuggestions>(calendarKey("amara@example.com"))?.people[0].alreadyAsked).toBe(
      true,
    );
  });
});
