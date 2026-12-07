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
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.setConfig({ testTimeout: 30_000 });

const mocks = vi.hoisted(() => ({ section: {} as Record<string, unknown>, fetchNextPage: vi.fn(), refetch: vi.fn() }));
vi.mock("../api/useFlightDeckHome", () => ({
  BOARD_PAGE_SIZE: 12,
  usePinnedIds: () => ({ data: [] }),
  useBoardSection: () => mocks.section,
}));
vi.mock("./ContentCard", () => ({ default: ({ item }: { item: { description: string } }) => <div>{item.description}</div> }));

import BoardPanel from "./BoardPanel";

const card = { contentId: 1, description: "Pricing deck" };
const section = (over: Record<string, unknown>) => ({
  data: { pages: [{ items: [card], hasMore: false }] },
  isPending: false,
  isError: false,
  isFetchNextPageError: false,
  isRefetchError: false,
  hasNextPage: false,
  isFetchingNextPage: false,
  fetchNextPage: mocks.fetchNextPage,
  refetch: mocks.refetch,
  ...over,
});
const open = async () => {
  const user = userEvent.setup();
  render(<BoardPanel id="essentials" title="Essentials" icon={null} emptyTitle="Nothing" emptyText="Nothing yet" index={0} onOpen={vi.fn()} onTogglePin={vi.fn()} onToggleLike={vi.fn()} />);
  await user.click(screen.getByRole("button", { name: /Essentials/ }));
  return user;
};

beforeEach(() => {
  mocks.fetchNextPage.mockReset();
  mocks.refetch.mockReset();
});

describe("retrying a section that couldn't load more", () => {
  it("asks for the next page again when that is what failed", async () => {
    mocks.section = section({ isError: true, isFetchNextPageError: true, hasNextPage: true });
    const user = await open();
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(screen.getByText("Couldn't load more.")).toBeInTheDocument();
    expect(mocks.fetchNextPage).toHaveBeenCalledTimes(1);
    expect(mocks.refetch).not.toHaveBeenCalled();
  });

  it("loads the pages it has again when a refresh of them is what failed, even with no next page", async () => {
    mocks.section = section({ isError: true, isRefetchError: true, hasNextPage: false });
    const user = await open();
    expect(screen.getByText("Pricing deck")).toBeInTheDocument();
    expect(screen.getByText("Couldn't refresh this list.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(mocks.refetch).toHaveBeenCalledTimes(1);
    expect(mocks.fetchNextPage).not.toHaveBeenCalled();
  });
});
