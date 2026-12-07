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

import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type {
  Leadership360CalendarSuggestions,
  Leadership360Candidate,
  Leadership360RequestLeader,
  Leadership360RequestResults,
} from "../api/leadership360RequestTypes";
import type { ParCycle } from "../api/types";

const person = (name: string, alreadyAsked = false): Leadership360Candidate => ({
  workEmail: `${name.split(" ")[0].toLowerCase()}@example.com`,
  employeeName: name,
  jobRole: "Lead",
  alreadyAsked,
});

const leader = (name: string, extra: Partial<Leadership360RequestLeader> = {}): Leadership360RequestLeader => ({
  workEmail: `${name.split(" ")[0].toLowerCase()}@example.com`,
  employeeName: name,
  jobRole: "Director",
  managerName: "Jordan Lee",
  parLeadEmail: "jordan@example.com",
  groups: [],
  peerLeads: [person(`Peer of ${name.split(" ")[0]}`)],
  directReports: [],
  peerLeadsInGroups: false,
  directReportsInGroups: false,
  ...extra,
});

// Twelve leaders: two rounds of ten.
const leaders: Leadership360RequestLeader[] = [
  leader("Amara Wickrama", {
    groups: [{ title: "Senior leadership", people: [person("Elena Costa"), person("Isabel Duarte", true)] }],
    peerLeads: [person("Grace Kim")],
    directReports: [person("Samuel Ortiz", true)],
    peerLeadsInGroups: true,
  }),
  ...["Ben", "Cal", "Dev", "Kenji", "Lucas", "Mia", "Noah", "Omar", "Priya", "Ravi", "Sue"].map((first) =>
    leader(`${first} Test`),
  ),
];

type CalendarState = { data?: Leadership360CalendarSuggestions; isFetching: boolean; isError: boolean; refetch: () => void };
const refetchKenji = vi.fn();
let calendarFor: (email: string) => CalendarState;
const loaded = (people: Leadership360Candidate[]): CalendarState => ({
  data: { meetingsSince: "2026-07-01", people },
  isFetching: false,
  isError: false,
  refetch: vi.fn(),
});

const mutate = vi.fn();
vi.mock("../api/useParAdmin", () => ({
  useLeadership360RequestList: () => ({ data: { leaders }, isLoading: false, isError: false, isSuccess: true }),
  useLeadership360CalendarSuggestions: (_cycleId: number, emails: string[]) => emails.map((e) => calendarFor(e)),
}));
vi.mock("../api/useParMutations", () => ({
  useSendLeadership360Requests: () => ({ mutate, isPending: false, isError: false }),
}));
vi.mock("../api/usePar360", () => ({
  useParticipants: () => ({
    data: [
      { workEmail: "nora@example.com", employeeName: "Nora Lindqvist" },
      { workEmail: "jordan@example.com", employeeName: "Jordan Lee" },
      { workEmail: "tara@example.com", employeeName: "Tara Quinn" },
      { workEmail: "pat@example.com", employeeName: "Pat Admin" },
    ],
    isLoading: false,
    isError: false,
  }),
}));
vi.mock("../api/useEmployeeThumbnails", () => ({ useEmployeeThumbnails: () => () => undefined }));
// The PAR admin asking.
let me: { data?: { userInfo: { workEmail: string } } };
vi.mock("@features/my/api/useMeProfile", () => ({ useMeProfile: () => me }));
const showSuccess = vi.fn();
vi.mock("@context/notifications/NotificationsContext", () => ({
  useNotifications: () => ({ showSuccess, showError: vi.fn() }),
}));

const { default: ParLeadership360RequestDialog } = await import("./ParLeadership360RequestDialog");

const cycle = { parCycleId: 7 } as ParCycle;
const section = (title: RegExp) => screen.getByRole("region", { name: title });

describe("ParLeadership360RequestDialog", () => {
  beforeEach(() => {
    me = { data: { userInfo: { workEmail: "Pat@example.com" } } };
    mutate.mockReset();
    showSuccess.mockReset();
    calendarFor = (email) =>
      email === "amara@example.com"
        ? loaded([person("Aiden Clarke"), person("Bianca Moretti", true)])
        : email === "kenji@example.com"
          ? { isFetching: false, isError: true, refetch: refetchKenji }
          : loaded([]);
  });

  it("shows ten leaders at a time, all ticked, each with their list", () => {
    render(<ParLeadership360RequestDialog open cycle={cycle} onClose={() => {}} />);
    expect(screen.getByText("Leaders 1–10 of 12")).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Include Amara Wickrama" })).toBeChecked();
    expect(screen.queryByRole("checkbox", { name: "Include Ravi Test" })).not.toBeInTheDocument();

    expect(within(section(/Senior leadership/)).getByText("Senior leadership (2)")).toBeInTheDocument();
    expect(screen.getByText("Other leads who also report to Jordan Lee")).toBeInTheDocument();
    expect(screen.getByText("Report to Amara")).toBeInTheDocument();
    expect(within(section(/Calendar suggestions/)).getByText("Bianca Moretti")).toBeInTheDocument();
    // Isabel, Samuel and Bianca were asked already: listed, marked, not removable.
    expect(screen.getAllByText("Already asked")).toHaveLength(3);
    expect(screen.queryByRole("button", { name: "Remove Isabel Duarte" })).not.toBeInTheDocument();
    // Amara: Elena, Grace, Aiden; the nine others: one peer lead each.
    expect(screen.getByText("12 requests for 10 leaders")).toBeInTheDocument();
  });

  it("hides the people already asked on Not yet asked", async () => {
    const user = userEvent.setup();
    render(<ParLeadership360RequestDialog open cycle={cycle} onClose={() => {}} />);
    await user.click(screen.getByRole("button", { name: "Not yet asked" }));
    expect(within(section(/Senior leadership/)).getByText("Senior leadership (1)")).toBeInTheDocument();
    expect(screen.queryByText("Already asked")).not.toBeInTheDocument();
    expect(within(section(/Direct reports/)).getByText("No one in this list.")).toBeInTheDocument();
  });

  it("sends the ticked leaders' lists, without the people removed", async () => {
    const user = userEvent.setup();
    render(<ParLeadership360RequestDialog open cycle={cycle} onClose={() => {}} />);
    await user.click(screen.getByRole("button", { name: "Remove Elena Costa" }));
    await user.click(screen.getByRole("checkbox", { name: "Include Ben Test" }));
    // Unticking a leader opens them, and says they're left out.
    expect(screen.getByText("Not included in this send")).toBeInTheDocument();
    expect(screen.getByText("10 requests for 9 leaders")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Send Requests" }));
    const sent = mutate.mock.calls[0][0] as { leaderEmail: string; reviewerEmails: string[] }[];
    expect(sent.map((l) => l.leaderEmail)).not.toContain("ben@example.com");
    expect(sent[0]).toEqual({
      leaderEmail: "amara@example.com",
      reviewerEmails: ["grace@example.com", "aiden@example.com"],
    });
  });

  it("lists everyone who can be added as soon as Search people is clicked, never the PAR admin asking", async () => {
    const user = userEvent.setup();
    render(<ParLeadership360RequestDialog open cycle={cycle} onClose={() => {}} />);
    await user.click(screen.getByRole("combobox", { name: "Search people" }));
    expect(screen.getByRole("option", { name: /Nora Lindqvist/ })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: /Tara Quinn/ })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: /Jordan Lee/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("option", { name: /Pat Admin/ })).not.toBeInTheDocument();
    expect(screen.queryByText("No colleagues found")).not.toBeInTheDocument();
  });

  it("adds someone found in Search people, never the leader's PAR lead", async () => {
    const user = userEvent.setup();
    render(<ParLeadership360RequestDialog open cycle={cycle} onClose={() => {}} />);
    await user.type(screen.getByRole("combobox", { name: "Search people" }), "Jordan");
    expect(screen.getByText("No colleagues found")).toBeInTheDocument();
    await user.clear(screen.getByRole("combobox", { name: "Search people" }));
    await user.type(screen.getByRole("combobox", { name: "Search people" }), "Nora");
    await user.click(screen.getByRole("option", { name: /Nora Lindqvist/ }));
    expect(within(section(/Added/)).getByText("Nora Lindqvist")).toBeInTheDocument();
    expect(screen.getByText("13 requests for 10 leaders")).toBeInTheDocument();
  });

  it("says when a calendar couldn't be read, with Retry, without holding up Send", async () => {
    const user = userEvent.setup();
    render(<ParLeadership360RequestDialog open cycle={cycle} onClose={() => {}} />);
    expect(screen.getByRole("img", { name: "Couldn't load calendar suggestions" })).toBeInTheDocument();
    await user.click(screen.getByText("Kenji Test"));
    expect(screen.getByText("Couldn't load calendar suggestions.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(refetchKenji).toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Send Requests" })).toBeEnabled();
  });

  it("keeps the calendar suggestions already loaded when a reload fails, without saying it couldn't load", () => {
    calendarFor = (email) =>
      email === "amara@example.com"
        ? { ...loaded([person("Aiden Clarke")]), isError: true }
        : loaded([]);
    render(<ParLeadership360RequestDialog open cycle={cycle} onClose={() => {}} />);
    expect(within(section(/Calendar suggestions/)).getByText("Aiden Clarke")).toBeInTheDocument();
    expect(screen.queryByText("Couldn't load calendar suggestions.")).not.toBeInTheDocument();
    expect(screen.queryByRole("img", { name: "Couldn't load calendar suggestions" })).not.toBeInTheDocument();
  });

  it("offers Retry when a reload fails and the suggestions loaded were empty", () => {
    calendarFor = (email) => (email === "amara@example.com" ? { ...loaded([]), isError: true } : loaded([]));
    render(<ParLeadership360RequestDialog open cycle={cycle} onClose={() => {}} />);
    expect(screen.getByText("Couldn't load calendar suggestions.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });

  it("keeps Search people off until the PAR admin asking is known", () => {
    me = {};
    render(<ParLeadership360RequestDialog open cycle={cycle} onClose={() => {}} />);
    expect(screen.getByRole("combobox", { name: "Search people" })).toBeDisabled();
  });

  it("waits for calendars still loading before Send", () => {
    calendarFor = (email) =>
      email === "cal@example.com" ? { isFetching: true, isError: false, refetch: vi.fn() } : loaded([]);
    render(<ParLeadership360RequestDialog open cycle={cycle} onClose={() => {}} />);
    expect(screen.getByText("Loading calendar suggestions…")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send Requests" })).toBeDisabled();
  });

  it("brings up the next ten once a round is sent", async () => {
    const user = userEvent.setup();
    mutate.mockImplementation(
      (_leaders: unknown, options: { onSuccess: (data: Leadership360RequestResults) => void }) =>
        options.onSuccess({ results: [{ leaderEmail: "amara@example.com", requested: 3, alreadyAsked: [] }] }),
    );
    render(<ParLeadership360RequestDialog open cycle={cycle} onClose={() => {}} />);
    await user.click(screen.getByRole("button", { name: "Send Requests" }));
    expect(showSuccess).toHaveBeenCalledWith("Successfully sent");
    expect(screen.getByText("Leaders 11–12 of 12")).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Include Ravi Test" })).toBeChecked();
  });

  it("names the leaders whose requests couldn't be made, and stays on the round", async () => {
    const user = userEvent.setup();
    mutate.mockImplementation(
      (_leaders: unknown, options: { onSuccess: (data: Leadership360RequestResults) => void }) =>
        options.onSuccess({
          results: [{ leaderEmail: "ben@example.com", requested: 0, alreadyAsked: [], error: "Has no PAR in this cycle." }],
        }),
    );
    render(<ParLeadership360RequestDialog open cycle={cycle} onClose={() => {}} />);
    await user.click(screen.getByRole("button", { name: "Send Requests" }));
    expect(screen.getByText(/Nobody was asked about Ben Test \(Has no PAR in this cycle\.\)/)).toBeInTheDocument();
    expect(screen.getByText("Leaders 1–10 of 12")).toBeInTheDocument();
  });

  // Amara's requests are made and Ben's aren't: the round stays open for a retry.
  const amaraSentBenFailed: Leadership360RequestResults = {
    results: [
      { leaderEmail: "amara@example.com", requested: 2, alreadyAsked: [] },
      { leaderEmail: "ben@example.com", requested: 0, alreadyAsked: [], error: "Has no PAR in this cycle." },
    ],
  };

  it("keeps the people removed out of a retry after part of a send failed", async () => {
    const user = userEvent.setup();
    mutate.mockImplementation(
      (_leaders: unknown, options: { onSuccess: (data: Leadership360RequestResults) => void }) =>
        options.onSuccess(amaraSentBenFailed),
    );
    render(<ParLeadership360RequestDialog open cycle={cycle} onClose={() => {}} />);
    await user.click(screen.getByRole("button", { name: "Remove Elena Costa" }));
    await user.click(screen.getByRole("button", { name: "Send Requests" }));
    expect(screen.getByText(/Nobody was asked about Ben Test/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Send Requests" }));
    const retried = mutate.mock.calls[1][0] as { leaderEmail: string; reviewerEmails: string[] }[];
    const amara = retried.find((l) => l.leaderEmail === "amara@example.com");
    expect(amara?.reviewerEmails ?? []).not.toContain("elena@example.com");
  });

  it("keeps someone added while a send is on its way, and drops the people it asked", async () => {
    const user = userEvent.setup();
    let pending: { onSuccess: (data: Leadership360RequestResults) => void } | undefined;
    mutate.mockImplementation((_leaders: unknown, options: { onSuccess: (data: Leadership360RequestResults) => void }) => {
      pending = options;
    });
    render(<ParLeadership360RequestDialog open cycle={cycle} onClose={() => {}} />);
    const search = () => screen.getByRole("combobox", { name: "Search people" });
    await user.type(search(), "Nora");
    await user.click(screen.getByRole("option", { name: /Nora Lindqvist/ }));
    await user.click(screen.getByRole("button", { name: "Send Requests" }));
    expect((mutate.mock.calls[0][0] as { reviewerEmails: string[] }[])[0].reviewerEmails).toContain("nora@example.com");

    await user.clear(search());
    await user.type(search(), "Tara");
    await user.click(screen.getByRole("option", { name: /Tara Quinn/ }));
    act(() => pending!.onSuccess(amaraSentBenFailed));

    expect(within(section(/Added/)).getByText("Tara Quinn")).toBeInTheDocument();
    expect(within(section(/Added/)).queryByText("Nora Lindqvist")).not.toBeInTheDocument();
  });
});
