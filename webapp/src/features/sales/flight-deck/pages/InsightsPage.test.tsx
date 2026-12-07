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

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { InsightsFilters } from "../insights/insightsFilters";

vi.setConfig({ testTimeout: 30_000 });

// Stand-ins for the data hooks: they pull Asgardeo in, which does not resolve under vitest's ESM loader.
const ok = <T,>(data: T) => ({ data, isPending: false, isError: false, isFetching: false, error: null, refetch: vi.fn() });
const mocks = vi.hoisted(() => ({
  basis: { configured: true, userSub: "u1" as string | undefined },
  gate: { isAdmin: true, isAnalyticsViewer: false, canViewInsights: true, isResolving: false, isError: false, retry: vi.fn() },
  totals: vi.fn(),
  trends: vi.fn(),
  content: vi.fn(),
  leaders: vi.fn(),
  regional: vi.fn(),
  peak: vi.fn(),
  heatmap: vi.fn(),
  searches: vi.fn(),
  routes: vi.fn(),
  exportData: vi.fn(),
  savePdf: vi.fn(),
  capture: vi.fn(),
  makeCopy: vi.fn(),
  actualCopy: (() => null) as (...a: unknown[]) => unknown,
  cutOff: false,
}));

vi.mock("../api/useFlightDeckHome", () => ({ useFlightDeckBasis: () => mocks.basis }));
vi.mock("../admin/useFlightDeckAdminGate", () => ({ useFlightDeckAdminGate: () => mocks.gate }));
vi.mock("@hooks/useAsgardeoUser", () => ({ useAsgardeoUser: () => ({ ready: true, email: "ann@x.com", givenName: "Ann", familyName: "Lee", initials: "AL" }) }));
vi.mock("../insights/exportPdf", () => ({ saveInsightsPdf: (...a: unknown[]) => mocks.savePdf(...a) }));
vi.mock("../insights/exportCapture", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../insights/exportCapture")>();
  mocks.actualCopy = actual.makeExportCopy as unknown as (...a: unknown[]) => unknown;
  return { ...actual, capturePage: (...a: unknown[]) => mocks.capture(...a), hasCutOffTable: () => mocks.cutOff, makeExportCopy: (...a: unknown[]) => mocks.makeCopy(...a) };
});
vi.mock("../api/useEngagement", () => ({ useEmployeeSearch: () => ({ data: [], isFetching: false }) }));
vi.mock("../insights/useInsights", () => ({
  useToday: () => new Date(2026, 11, 1, 12),
  useTotals: (...a: unknown[]) => mocks.totals(...a),
  useTrends: (...a: unknown[]) => mocks.trends(...a),
  useTopContent: (...a: unknown[]) => mocks.content(...a),
  useLeaderboard: (...a: unknown[]) => mocks.leaders(...a),
  useRegional: (...a: unknown[]) => mocks.regional(...a),
  usePeakActivity: (...a: unknown[]) => mocks.peak(...a),
  useActivityHeatmap: (...a: unknown[]) => mocks.heatmap(...a),
  useTopSearches: (...a: unknown[]) => mocks.searches(...a),
  useInsightsRoutes: () => mocks.routes(),
  useInsightsExport: () => mocks.exportData,
  failedCardBlocksExport: (q: { state: { status: string } }) => q.state.status === "error",
}));

import InsightsPage from "./InsightsPage";

const totals = { totalViews: 1234, uniqueVisitors: 56, visitors: [{ email: "ann@x.com", name: "Ann Lee" }, { email: "bob@x.com", name: "Bob Ray" }], timeSpentSeconds: 5400, actions: 789, avgActionsPerVisit: 2.46 };
const content = [
  { contentId: 1, title: "Product deck", previewClicks: 5, outlinkClicks: 2, totalViews: 40, uniqueViews: 12, visitors: [{ email: "cy@x.com", name: "Cy Dee" }] },
  { contentId: 2, title: "Price list", previewClicks: 1, outlinkClicks: 0, totalViews: 9, uniqueViews: 0, visitors: [] },
];
const leaders = [{ userEmail: "dan@x.com", userName: "Dan Fox", department: "SALES", region: "NA", visits: 7, actions: 30, avgTimeSpentSeconds: 125 }];
const regions = [{ region: "NA", uniqueVisits: 4, totalVisits: 9, actions: 20, avgTimeSpentSeconds: 70, visitors: [{ email: "eve@x.com", name: "Eve Gu" }] }];
const peaks = [{ peakHour: 9, dayOfWeek: "Tuesday", visitCount: 40 }, { peakHour: 23, dayOfWeek: "Sunday", visitCount: 3 }];
const heatmap = [{ dayOfWeek: "Tuesday", hour: 9, count: 40 }, { dayOfWeek: "Sunday", hour: 23, count: 3 }];
const searches = [{ searchTerm: "AI", searchCount: 14, uniqueSearchCount: 1 }, { searchTerm: "API", searchCount: 7, uniqueSearchCount: 5 }];

const lastFilters = (fn: ReturnType<typeof vi.fn>): InsightsFilters => fn.mock.calls[fn.mock.calls.length - 1][0] as InsightsFilters;
const renderPage = () => render(<QueryClientProvider client={new QueryClient()}><InsightsPage /></QueryClientProvider>);

beforeEach(() => {
  window.localStorage.clear();
  mocks.basis = { configured: true, userSub: "u1" };
  mocks.gate = { isAdmin: true, isAnalyticsViewer: false, canViewInsights: true, isResolving: false, isError: false, retry: vi.fn() };
  mocks.totals.mockReset().mockReturnValue(ok(totals));
  mocks.trends.mockReset().mockReturnValue(ok([{ date: "2026-11-30", totalViews: 4, uniqueViews: 2, timeSpentSeconds: 60, totalEngagements: 6, avgActionsPerVisit: 1.5, visitorEmails: ["a@x.com"], sessionIds: ["a#1"] }]));
  mocks.content.mockReset().mockReturnValue(ok(content));
  mocks.leaders.mockReset().mockReturnValue(ok(leaders));
  mocks.regional.mockReset().mockReturnValue(ok(regions));
  mocks.peak.mockReset().mockReturnValue(ok(peaks));
  mocks.heatmap.mockReset().mockReturnValue(ok(heatmap));
  mocks.searches.mockReset().mockReturnValue(ok(searches));
  mocks.exportData.mockReset().mockResolvedValue({ totals, trends: [], content, leaders, regions, peaks, heatmap, searches });
  mocks.savePdf.mockReset().mockResolvedValue(undefined);
  mocks.cutOff = false;
  mocks.makeCopy.mockReset().mockImplementation((...a: unknown[]) => mocks.actualCopy(...a));
  mocks.capture.mockReset().mockResolvedValue({ canvas: document.createElement("canvas"), cssWidth: 1000, cssHeight: 800 });
  mocks.routes.mockReset().mockReturnValue(ok([{ routeId: 3, parentId: null, path: "/products", label: "Products", order: 1 }]));
});
afterEach(() => vi.restoreAllMocks());

describe("who gets the page", () => {
  it("says Flight Deck isn't connected when there is no backend", () => {
    mocks.basis = { configured: false, userSub: undefined };
    renderPage();
    expect(screen.getByText(/isn't connected yet/i)).toBeInTheDocument();
    expect(screen.queryByText("Page visits")).not.toBeInTheDocument();
  });

  it("waits for the access check, and says when it failed", async () => {
    mocks.gate = { ...mocks.gate, isResolving: true };
    const { unmount } = renderPage();
    expect(screen.getByLabelText("Checking your access")).toBeInTheDocument();
    expect(mocks.totals).not.toHaveBeenCalled();
    unmount();
    mocks.gate = { ...mocks.gate, isResolving: false, isError: true };
    renderPage();
    await userEvent.setup().click(screen.getByRole("button", { name: "Retry" }));
    expect(mocks.gate.retry).toHaveBeenCalled();
  });

  it("tells someone who may not read it, and asks for none of the numbers", () => {
    mocks.gate = { ...mocks.gate, isAdmin: false, canViewInsights: false };
    renderPage();
    expect(screen.getByText(/for Flight Deck admins and the analytics viewer group/i)).toBeInTheDocument();
    expect(mocks.totals).not.toHaveBeenCalled();
  });

  it("marks the analytics viewer group's page as read-only, and an admin's not", () => {
    mocks.gate = { ...mocks.gate, isAdmin: false, isAnalyticsViewer: true, canViewInsights: true };
    const { unmount } = renderPage();
    expect(screen.getByText("Read-only")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Unique visitors: 56/ })).toBeInTheDocument();
    unmount();
    mocks.gate = { ...mocks.gate, isAdmin: true, isAnalyticsViewer: false };
    renderPage();
    expect(screen.queryByText("Read-only")).not.toBeInTheDocument();
  });
});

describe("the headline numbers", () => {
  it("shows what the backend counted, with separators, and leaves time out until it is asked for", async () => {
    renderPage();
    expect(screen.getByRole("heading", { level: 1, name: "Insights" })).toBeInTheDocument();
    expect(screen.getByText("1,234")).toBeInTheDocument();
    expect(screen.getByText("56")).toBeInTheDocument();
    expect(screen.getByText("789")).toBeInTheDocument();
    expect(screen.getByText("2.5")).toBeInTheDocument();
    expect(screen.queryByText("Time spent", { selector: "span" })).not.toBeInTheDocument();
    expect(screen.queryByText("1h 30m")).not.toBeInTheDocument();
    await userEvent.setup().click(screen.getByLabelText("Show time spent"));
    expect(screen.getByText("1h 30m")).toBeInTheDocument();
    expect(window.localStorage.getItem("flight-deck-insights-show-time")).toBe("true");
  });

  it("remembers that time is wanted", () => {
    window.localStorage.setItem("flight-deck-insights-show-time", "true");
    renderPage();
    expect(screen.getByText("1h 30m")).toBeInTheDocument();
  });

  it("says it couldn't load them, with a Retry, rather than showing zeros", async () => {
    const refetch = vi.fn();
    mocks.totals.mockReturnValue({ ...ok(undefined), isError: true, error: new Error("boom"), refetch });
    renderPage();
    expect(screen.getByText(/Couldn't load the headline numbers/)).toBeInTheDocument();
    expect(screen.queryByText("Page visits")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Unique visitors: / })).not.toBeInTheDocument();
    await userEvent.setup().click(screen.getAllByRole("button", { name: "Retry" })[0]);
    expect(refetch).toHaveBeenCalled();
  });

  it("shows a loading state while they are on the way", () => {
    mocks.totals.mockReturnValue({ ...ok(undefined), isPending: true });
    renderPage();
    expect(screen.getByLabelText("Loading the headline numbers")).toBeInTheDocument();
  });

  it("opens the list of visitors", async () => {
    renderPage();
    await userEvent.setup().click(screen.getByRole("button", { name: /Unique visitors: 56/ }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("Ann Lee")).toBeInTheDocument();
    expect(within(dialog).getByText("bob@x.com")).toBeInTheDocument();
    expect(within(dialog).getByText("56 people")).toBeInTheDocument();
    expect(within(dialog).getByText(/has 2 of them/)).toBeInTheDocument();
  });
});

describe("the filters", () => {
  it("starts on the last 30 days and says what that covers", () => {
    renderPage();
    expect(lastFilters(mocks.totals).period.kind).toBe("30d");
    expect(screen.getByText(/Nov 2, 2026 – today/)).toBeInTheDocument();
  });

  it("gives a change of period to every card", async () => {
    renderPage();
    await userEvent.setup().click(screen.getAllByRole("button", { name: "7 days" })[0]);
    for (const fn of [mocks.totals, mocks.trends, mocks.content, mocks.leaders, mocks.regional, mocks.peak, mocks.heatmap, mocks.searches]) {
      expect(lastFilters(fn).period.kind).toBe("7d");
    }
    expect(screen.getByText(/Nov 25, 2026 – today/)).toBeInTheDocument();
  });

  it("offers Reset only once something is changed, and puts everything back", async () => {
    const user = userEvent.setup();
    renderPage();
    expect(screen.queryByRole("button", { name: "Reset" })).not.toBeInTheDocument();
    await user.click(screen.getAllByRole("button", { name: "All time" })[0]);
    await user.click(screen.getByRole("button", { name: "Reset" }));
    expect(lastFilters(mocks.totals).period.kind).toBe("30d");
  });

  it("lets one card answer to a filter of its own, says so, and takes it back", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getByRole("button", { name: "Filter Most viewed content separately" }));
    const sevens = screen.getAllByRole("button", { name: "7 days" });
    await user.click(sevens[sevens.length - 1]);
    expect(lastFilters(mocks.content).period.kind).toBe("7d");
    expect(lastFilters(mocks.totals).period.kind).toBe("30d");
    expect(lastFilters(mocks.leaders).period.kind).toBe("30d");
    expect(screen.getAllByText("Own filter").length).toBeGreaterThan(0);
    expect(screen.getByText(/1 card has their own filter/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Use the page filter" }));
    expect(lastFilters(mocks.content).period.kind).toBe("30d");
    expect(screen.queryByText("Own filter")).not.toBeInTheDocument();
  });
});

describe("the cards", () => {
  it("lists the most viewed content in the order sent, with a way to see the people", async () => {
    const user = userEvent.setup();
    renderPage();
    const table = screen.getByRole("table", { name: "Most viewed content" });
    const rows = within(table).getAllByRole("row");
    expect(within(rows[1]).getByText("Product deck")).toBeInTheDocument();
    expect(within(rows[2]).getByText("Price list")).toBeInTheDocument();
    expect(within(rows[1]).getAllByRole("cell").map((c) => c.textContent)).toEqual(["1", "Product deck", "5", "2", "40", "12"]);
    expect(within(rows[2]).queryByRole("button")).not.toBeInTheDocument();
    await user.click(within(rows[1]).getByRole("button", { name: /12 people who opened Product deck/ }));
    expect(within(screen.getByRole("dialog")).getByText("Cy Dee")).toBeInTheDocument();
  });

  it("asks the server to rank by people when told to, and says it shows ten", async () => {
    renderPage();
    expect(mocks.content).toHaveBeenLastCalledWith(expect.anything(), "totalViews");
    await userEvent.setup().click(screen.getAllByRole("button", { name: "By people" })[0]);
    expect(mocks.content).toHaveBeenLastCalledWith(expect.anything(), "uniqueViews");
    expect(screen.getAllByText("Top 10").length).toBe(3);
  });

  it("says in the leaderboard that admins aren't in it, and shows time only when it is on", async () => {
    renderPage();
    const board = screen.getByRole("table", { name: "Most active people" });
    expect(within(board).getByText("Dan Fox")).toBeInTheDocument();
    expect(within(board).getByText("dan@x.com · NA")).toBeInTheDocument();
    expect(within(board).queryByText("Time per visit")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "By time" })).not.toBeInTheDocument();
    expect(screen.getByText(/Admins and the analytics viewer group are not counted in this list/)).toBeInTheDocument();
    await userEvent.setup().click(screen.getByLabelText("Show time spent"));
    expect(within(screen.getByRole("table", { name: "Most active people" })).getByText("2m 5s")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "By time" }).length).toBe(2);
  });

  it("falls back to a ranking that exists when time is turned off while ranking by it", async () => {
    const user = userEvent.setup();
    window.localStorage.setItem("flight-deck-insights-show-time", "true");
    renderPage();
    await user.click(within(screen.getAllByRole("group", { name: "Rank by" })[1]).getByRole("button", { name: "By time" }));
    expect(mocks.leaders).toHaveBeenLastCalledWith(expect.anything(), "avgTimeSpentSeconds");
    await user.click(screen.getByLabelText("Show time spent"));
    expect(mocks.leaders).toHaveBeenLastCalledWith(expect.anything(), "actions");
  });

  it("shows teams with a list of their people", async () => {
    renderPage();
    const table = screen.getByRole("table", { name: "Teams and regions" });
    expect(within(table).getByText("NA")).toBeInTheDocument();
    await userEvent.setup().click(within(table).getByRole("button", { name: /4 people in NA/ }));
    expect(within(screen.getByRole("dialog")).getByText("Eve Gu")).toBeInTheDocument();
  });

  it("shows all seven weekdays, saying so for one with no views", () => {
    renderPage();
    const list = screen.getByRole("list", { name: "Busiest hour of each weekday" });
    const items = within(list).getAllByRole("listitem");
    expect(items.map((i) => i.textContent?.split(/\d|No/)[0])).toEqual(["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]);
    expect(within(items[1]).getByText("09:00 – 10:00")).toBeInTheDocument();
    expect(within(items[0]).getByText("No views")).toBeInTheDocument();
    expect(within(items[6]).getByText("23:00 – 00:00")).toBeInTheDocument();
  });

  it("shows the heat map on the page, with its busiest slot", () => {
    renderPage();
    expect(screen.getByRole("heading", { name: "Activity by weekday and hour" })).toBeInTheDocument();
    expect(screen.getByText(/Tuesday 09:00 – 10:00/)).toBeInTheDocument();
    expect(lastFilters(mocks.heatmap).period.kind).toBe("30d");
  });

  it("lists searches with how many people made them, in the singular too", () => {
    renderPage();
    const list = screen.getByRole("list", { name: "Most searched tags" });
    expect(within(list).getByText(/1 person$/)).toBeInTheDocument();
    expect(within(list).getByText(/5 people$/)).toBeInTheDocument();
  });

  it("says plainly when a card has nothing, and when it couldn't load, separately", async () => {
    mocks.content.mockReturnValue(ok([]));
    const refetch = vi.fn();
    mocks.searches.mockReturnValue({ ...ok(undefined), isError: true, error: new Error("x"), refetch });
    renderPage();
    expect(screen.getByText("No content was opened for these filters in this period.")).toBeInTheDocument();
    expect(screen.queryByText(/No searches matched a tag/)).not.toBeInTheDocument();
    const notice = screen.getByText(/Couldn't load these numbers/);
    await userEvent.setup().click(within(notice.closest("[role=alert]") as HTMLElement).getByRole("button", { name: "Retry" }));
    expect(refetch).toHaveBeenCalled();
  });

  it("tells a chart of true zeros from a failure", () => {
    mocks.trends.mockReturnValue(ok([]));
    renderPage();
    expect(screen.getByText("No activity was recorded for these filters in this period.")).toBeInTheDocument();
  });

  it("says in a note that the other cards include admins' own activity", () => {
    renderPage();
    expect(screen.getByText(/counts the activity of admins and the analytics viewer group too, except the most active people list/i)).toBeInTheDocument();
  });
});

describe("exporting", () => {
  it("is for admins: the analytics viewer group is not offered it", () => {
    mocks.gate = { ...mocks.gate, isAdmin: false, isAnalyticsViewer: true, canViewInsights: true };
    renderPage();
    expect(screen.queryByRole("button", { name: "Export PDF" })).not.toBeInTheDocument();
  });

  it("asks for everything afresh with the filters on screen, and downloads a file named for the time", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getAllByRole("button", { name: "7 days" })[0]);
    await user.click(screen.getByRole("button", { name: "Export PDF" }));
    expect(await screen.findByText("PDF downloaded.")).toBeInTheDocument();
    const [page, filtersFor] = mocks.exportData.mock.calls[0] as [InsightsFilters, (id: string) => InsightsFilters];
    expect(page.period.kind).toBe("7d");
    expect(filtersFor("content").period.kind).toBe("7d");
    const [model, snapshot] = mocks.savePdf.mock.calls[0] as [{ fileName: string; blocks: { kind: string; text?: string }[] }, { cssWidth: number }];
    expect(model.fileName).toMatch(/^flight-deck-insights-\d{4}-\d{2}-\d{2}-\d{4}\.pdf$/);
    expect(model.blocks[0]).toEqual({ kind: "title", text: "Details" });
    expect(snapshot.cssWidth).toBe(1000);
  });

  it("takes the picture of a copy of the page, with a header and a numbered marker on every card, and leaves the page itself alone", async () => {
    let copyText = "";
    let liveDuring = "";
    mocks.capture.mockImplementation(async (root: HTMLElement) => {
      copyText = root.textContent ?? "";
      liveDuring = Array.from(document.body.children).filter((c) => !c.contains(root)).map((c) => c.textContent).join(" ");
      return { canvas: document.createElement("canvas"), cssWidth: 1000, cssHeight: 800 };
    });
    renderPage();
    await userEvent.setup().click(screen.getByRole("button", { name: "Export PDF" }));
    expect(await screen.findByText("PDF downloaded.")).toBeInTheDocument();
    expect(copyText).toContain("Flight Deck Insights – Snapshot");
    expect(copyText).toContain("Exported by Ann Lee (ann@x.com)");
    expect(copyText).toContain("Internal use only. This file contains names and email addresses of Choreo Labs staff.");
    expect(copyText).toContain("Markers like [1] point to the matching entry in the Details section at the end of this file.");
    for (let n = 1; n <= 11; n += 1) expect(copyText).toContain(`[${n}]`);
    expect(copyText).not.toContain("[12]");
    expect(liveDuring).not.toContain("Preparing the PDF");
    expect(screen.queryByText("Flight Deck Insights – Snapshot")).not.toBeInTheDocument();
    expect(screen.queryByText("[1]")).not.toBeInTheDocument();
    expect(document.body.textContent).not.toContain("Flight Deck Insights – Snapshot");
  });

  it("can be used while the file is made: only the Export button waits", async () => {
    let release: () => void = () => undefined;
    mocks.capture.mockImplementation(() => new Promise((resolve) => { release = () => resolve({ canvas: document.createElement("canvas"), cssWidth: 1000, cssHeight: 800 }); }));
    renderPage();
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Export PDF" }));
    expect(await screen.findByRole("button", { name: "Exporting…" })).toBeDisabled();
    await user.click(screen.getAllByRole("button", { name: "7 days" })[0]);
    expect(screen.getAllByRole("button", { name: "7 days" })[0]).toHaveAttribute("aria-pressed", "true");
    release();
    expect(await screen.findByText("PDF downloaded.")).toBeInTheDocument();
  });

  it("opens up the lists that scroll inside their cards in the copy, so every row is in the picture, and leaves the page's own alone", async () => {
    const seen: { overflow: string; maxHeight: string }[] = [];
    mocks.capture.mockImplementation(async (root: HTMLElement) => {
      root.querySelectorAll<HTMLElement>("[data-export-expand]").forEach((el) => seen.push({ overflow: el.style.overflow, maxHeight: el.style.maxHeight }));
      return { canvas: document.createElement("canvas"), cssWidth: 1000, cssHeight: 800 };
    });
    renderPage();
    const lists = () => Array.from(document.querySelectorAll<HTMLElement>("[data-export-expand]"));
    const count = lists().length;
    expect(count).toBeGreaterThan(0);
    await userEvent.setup().click(screen.getByRole("button", { name: "Export PDF" }));
    expect(await screen.findByText("PDF downloaded.")).toBeInTheDocument();
    expect(seen).toHaveLength(count);
    expect(seen.every((s) => s.overflow === "visible" && s.maxHeight === "none")).toBe(true);
    expect(lists().every((el) => el.style.overflow === "" && el.style.maxHeight === "")).toBe(true);
  });

  it("asks for the lists as the cards are ranked on screen", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getAllByRole("button", { name: "By people" })[0]);
    await user.click(screen.getByRole("button", { name: "Export PDF" }));
    expect(await screen.findByText("PDF downloaded.")).toBeInTheDocument();
    const sorts = mocks.exportData.mock.calls[0][2] as { content?: string };
    expect(sorts.content).toBe("uniqueViews");
    const [model] = mocks.savePdf.mock.calls[0] as [{ blocks: { kind: string; text?: string }[] }];
    expect(model.blocks.some((b) => b.text === "Ranked by: people.")).toBe(true);
  });

  it("does not stay stuck on Exporting when the copy of the page cannot be made", async () => {
    mocks.makeCopy.mockImplementationOnce(() => {
      throw new Error("clone failed");
    });
    renderPage();
    await userEvent.setup().click(screen.getByRole("button", { name: "Export PDF" }));
    expect(await screen.findByText(/Couldn't create the PDF, so nothing was downloaded/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Export PDF" })).toBeEnabled();
    expect(mocks.savePdf).not.toHaveBeenCalled();
  });

  it("does not export while a table is cut off by a narrow window, and says so", async () => {
    mocks.cutOff = true;
    renderPage();
    await userEvent.setup().click(screen.getByRole("button", { name: "Export PDF" }));
    expect(await screen.findByText(/Some tables are cut off because the window is too narrow/)).toBeInTheDocument();
    expect(mocks.exportData).not.toHaveBeenCalled();
    expect(mocks.savePdf).not.toHaveBeenCalled();
  });

  it("says nothing was downloaded when it failed, and lets the person try again", async () => {
    const user = userEvent.setup();
    mocks.exportData.mockRejectedValueOnce(new Error("down"));
    renderPage();
    await user.click(screen.getByRole("button", { name: "Export PDF" }));
    expect(await screen.findByText(/Couldn't create the PDF, so nothing was downloaded/)).toBeInTheDocument();
    expect(mocks.savePdf).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Export PDF" })).toBeEnabled();
    await user.click(screen.getByRole("button", { name: "Export PDF" }));
    expect(await screen.findByText("PDF downloaded.")).toBeInTheDocument();
  });

  it("reports a file that couldn't be written as a failure too", async () => {
    mocks.savePdf.mockRejectedValueOnce(new Error("disk"));
    renderPage();
    await userEvent.setup().click(screen.getByRole("button", { name: "Export PDF" }));
    expect(await screen.findByText(/nothing was downloaded/)).toBeInTheDocument();
  });
});
