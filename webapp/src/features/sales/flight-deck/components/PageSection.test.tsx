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
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { FlightDeckSection } from "../api/flightDeckTypes";

vi.mock("../api/useContentActions", () => ({ useContentActions: () => ({}) }));
vi.mock("../api/useFlightDeckHome", () => ({ usePinnedIds: () => ({ data: [] }), BOARD_PAGE_SIZE: 12 }));
const mocks = vi.hoisted(() => ({ contents: {} as Record<string, unknown>, fetchNextPage: vi.fn(), refetch: vi.fn(), crop: vi.fn() }));
vi.mock("../util/cropImage", () => ({ croppedImageUrl: mocks.crop }));
vi.mock("../api/useFlightDeckPages", () => ({ useSectionContents: () => mocks.contents }));
vi.mock("./ContentCard", () => ({ default: () => null }));

import PageSection from "./PageSection";

const banner = (imageUrl: string): FlightDeckSection => ({ sectionId: 1, title: "Banner", sectionType: "image", sectionOrder: 1, imageUrl });
const renderBanner = (imageUrl: string) => <PageSection section={banner(imageUrl)} onOpen={vi.fn()} onProblem={vi.fn()} />;
const picture = (container: HTMLElement) => container.querySelector("img");
const sectionOfCards = (over: Record<string, unknown>) => ({ data: { pages: [{ items: [{ contentId: 1, description: "Deck" }], hasMore: false }] }, isPending: false, isError: false, isFetchNextPageError: false, hasNextPage: false, isFetchingNextPage: false, fetchNextPage: mocks.fetchNextPage, refetch: mocks.refetch, ...over });

beforeEach(() => {
  mocks.contents = { data: undefined, isPending: true, isError: false };
  mocks.fetchNextPage.mockReset();
  mocks.refetch.mockReset();
  mocks.crop.mockReset();
  mocks.crop.mockResolvedValue("data:image/jpeg;base64,CUT");
});

describe("a banner whose picture fails", () => {
  it("hides the picture that failed, and shows a replacement picture when the section gets one", () => {
    const { container, rerender } = render(renderBanner("https://example.com/old.jpg"));
    expect(picture(container)?.getAttribute("src")).toBe("https://example.com/old.jpg");
    fireEvent.error(picture(container) as HTMLImageElement);
    expect(picture(container)).toBeNull();
    rerender(renderBanner("https://example.com/new.jpg"));
    expect(picture(container)?.getAttribute("src")).toBe("https://example.com/new.jpg");
  });

  it("keeps a failed picture hidden when the same address comes back", () => {
    const { container, rerender } = render(renderBanner("https://example.com/old.jpg"));
    fireEvent.error(picture(container) as HTMLImageElement);
    rerender(renderBanner("https://example.com/old.jpg"));
    expect(picture(container)).toBeNull();
  });
});

describe("a section of contents whose list couldn't be loaded in full", () => {
  const contentsSection = (): FlightDeckSection => ({ sectionId: 2, title: "Decks", sectionType: "section", sectionOrder: 2 });
  const show = () => render(<PageSection section={contentsSection()} onOpen={vi.fn()} onProblem={vi.fn()} />);

  it("asks for the next page again when that is what failed", async () => {
    mocks.contents = sectionOfCards({ isError: true, isFetchNextPageError: true, hasNextPage: true });
    show();
    expect(screen.getByText("Couldn't load more.")).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: "Retry" }));
    expect(mocks.fetchNextPage).toHaveBeenCalledTimes(1);
    expect(mocks.refetch).not.toHaveBeenCalled();
  });

  it("refreshes the loaded pages when a refresh is what failed, even with no next page", async () => {
    mocks.contents = sectionOfCards({ isError: true, isRefetchError: true, hasNextPage: false });
    show();
    expect(screen.getByText("Couldn't refresh this list.")).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: "Retry" }));
    expect(mocks.refetch).toHaveBeenCalledTimes(1);
    expect(mocks.fetchNextPage).not.toHaveBeenCalled();
  });
});

describe("a banner whose picture is cropped", () => {
  const withCrop = (crop?: { x: number; y: number; width: number; height: number }): FlightDeckSection => ({ sectionId: 3, title: "Banner", sectionType: "image", sectionOrder: 3, imageUrl: "https://example.com/a.jpg", customSectionTheme: crop ? { cropSizing: crop } : {} });
  const view = (section: FlightDeckSection) => <PageSection section={section} onOpen={vi.fn()} onProblem={vi.fn()} />;

  it("shows the cut picture, and the original again when the crop is taken away", async () => {
    const { container, rerender } = render(view(withCrop({ x: 1, y: 2, width: 30, height: 20 })));
    await waitFor(() => expect(picture(container)?.getAttribute("src")).toBe("data:image/jpeg;base64,CUT"));
    rerender(view(withCrop()));
    expect(picture(container)?.getAttribute("src")).toBe("https://example.com/a.jpg");
  });

  it("shows the original, not the old cut, until the new crop has been cut", async () => {
    let finish: (url: string) => void = () => undefined;
    const { container, rerender } = render(view(withCrop({ x: 1, y: 2, width: 30, height: 20 })));
    await waitFor(() => expect(picture(container)?.getAttribute("src")).toBe("data:image/jpeg;base64,CUT"));
    mocks.crop.mockReturnValueOnce(new Promise<string>((resolve) => { finish = resolve; }));
    rerender(view(withCrop({ x: 5, y: 5, width: 40, height: 20 })));
    expect(picture(container)?.getAttribute("src")).toBe("https://example.com/a.jpg");
    finish("data:image/jpeg;base64,NEWCUT");
    await waitFor(() => expect(picture(container)?.getAttribute("src")).toBe("data:image/jpeg;base64,NEWCUT"));
  });
});
