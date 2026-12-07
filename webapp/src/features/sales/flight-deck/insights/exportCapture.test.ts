import { afterEach, describe, expect, it, vi } from "vitest";
import { hasCutOffTable, makeExportCopy, pageBackground, pixelRatioFor, withTimeout } from "./exportCapture";
import { markerNumbers } from "./exportView";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("how sharp the picture is", () => {
  it("is twice the screen's size for a page of ordinary size, and no more", () => {
    expect(pixelRatioFor(1200, 2000)).toBe(2);
  });
  it("is lowered so a very tall page still fits in a canvas, and never below half", () => {
    expect(pixelRatioFor(1200, 20000)).toBeCloseTo(0.8, 5);
    expect(pixelRatioFor(1200, 100000)).toBe(0.5);
  });
  it("is lowered so the whole picture stays within the area a canvas can hold", () => {
    expect(pixelRatioFor(4000, 4000)).toBe(1);
  });
  it("is 1 when the size is not known", () => {
    expect(pixelRatioFor(0, 0)).toBe(1);
  });
});

describe("the colour behind the page", () => {
  it("is the nearest parent's that has one", () => {
    document.body.innerHTML = '<div style="background-color: rgb(10, 20, 30)"><div id="inner"><span id="leaf"></span></div></div>';
    expect(pageBackground(document.getElementById("leaf"))).toBe("rgb(10, 20, 30)");
  });
  it("is white when nothing has one", () => {
    document.body.innerHTML = '<div id="x"></div>';
    expect(pageBackground(document.getElementById("x"))).toBe("#ffffff");
  });
});

describe("a table that would be cut off", () => {
  const box = (scrollWidth: number, overflowX: string, className = "") => {
    document.body.innerHTML = `<div id="root"><div id="t" class="${className}" style="overflow-x: ${overflowX}"></div></div>`;
    const t = document.getElementById("t") as HTMLElement;
    Object.defineProperty(t, "scrollWidth", { configurable: true, value: scrollWidth });
    Object.defineProperty(t, "clientWidth", { configurable: true, value: 100 });
    return document.getElementById("root") as HTMLElement;
  };
  it("is found when something that scrolls sideways is wider than its box", () => {
    expect(hasCutOffTable(box(300, "auto"))).toBe(true);
    expect(hasCutOffTable(box(300, "visible", "MuiTableContainer-root"))).toBe(true);
  });
  it("is not found when it fits, or does not scroll sideways", () => {
    expect(hasCutOffTable(box(100, "auto"))).toBe(false);
    expect(hasCutOffTable(box(300, "visible"))).toBe(false);
  });
});

describe("the numbers on the cards", () => {
  it("count from 1 in page order, with time spent only when it is shown", () => {
    expect(markerNumbers(false)).toMatchObject({ views: 1, visitors: 2, actions: 3, average: 4, trend: 5, content: 6, leaders: 7, regions: 8, heatmap: 9, peak: 10, searches: 11 });
    expect(markerNumbers(true)).toMatchObject({ views: 1, visitors: 2, time: 3, actions: 4, searches: 12 });
  });
});

describe("the page's copy for the picture", () => {
  const header = { exportedBy: "Ann Lee", exportedAt: "Dec 1, 2026, 02:05 PM (GMT+05:30)", filterLines: ["Period: Nov 25, 2026 – today", "Page: All pages"] };
  const build = () => {
    document.body.innerHTML = `
      <div id="page" style="background-color: rgb(1, 2, 3)">
        <div id="people-label"><input id="who" placeholder="Everyone" /></div>
        <button data-export-hide>Export PDF</button>
        <div data-export-id="views" style="position: relative">Total views</div>
        <div data-export-id="trend" style="position: relative">Metrics over time</div>
        <div data-export-id="time" style="position: relative">Time spent</div>
        <div data-export-expand style="overflow: auto; max-height: 100px">rows</div>
      </div>`;
    const page = document.getElementById("page") as HTMLElement;
    (document.getElementById("who") as HTMLInputElement).value = "Ann";
    return page;
  };

  it("is kept off screen, and is taken away again, with the page left exactly as it was", () => {
    const page = build();
    const before = page.outerHTML;
    const copy = makeExportCopy(page, { views: 1, trend: 2 }, header);
    expect(copy.root.parentElement?.style.left).toBe("-100000px");
    expect(document.body.contains(copy.root)).toBe(true);
    expect(page.outerHTML).toBe(before);
    copy.discard();
    expect(document.body.contains(copy.root)).toBe(false);
  });

  it("starts with the header: who made it, the warning and the filters", () => {
    const copy = makeExportCopy(build(), {}, header);
    const text = copy.root.firstElementChild?.textContent ?? "";
    expect(text).toContain("Flight Deck Insights – Snapshot");
    expect(text).toContain("Exported by Ann Lee on Dec 1, 2026, 02:05 PM (GMT+05:30).");
    expect(text).toContain("Internal use only.");
    expect(text).toContain("Period: Nov 25, 2026 – today");
    expect(text).toContain("Markers like [1] point to the matching entry in the Details section");
  });

  it("numbers each card that has a number, and none that has not", () => {
    const copy = makeExportCopy(build(), { views: 1, trend: 2 }, header);
    expect(copy.root.querySelector('[data-export-id="views"]')?.textContent).toContain("[1]");
    expect(copy.root.querySelector('[data-export-id="trend"]')?.textContent).toContain("[2]");
    expect(copy.root.querySelector('[data-export-id="time"]')?.textContent).not.toContain("[");
  });

  it("leaves out what is marked to be hidden, and opens the lists that scroll", () => {
    const copy = makeExportCopy(build(), {}, header);
    expect(copy.root.querySelector("[data-export-hide]")).toBeNull();
    const list = copy.root.querySelector<HTMLElement>("[data-export-expand]");
    expect(list?.style.overflow).toBe("visible");
    expect(list?.style.maxHeight).toBe("none");
  });

  it("keeps what was typed, drops a placeholder the picture would draw over the label, and holds no id twice", () => {
    const copy = makeExportCopy(build(), {}, header);
    const input = copy.root.querySelector("input") as HTMLInputElement;
    expect(input.getAttribute("value")).toBe("Ann");
    expect(input.hasAttribute("placeholder")).toBe(false);
    expect(copy.root.querySelector("[id]")).toBeNull();
    expect(document.querySelectorAll("#who")).toHaveLength(1);
  });
});

describe("a picture that takes too long", () => {
  it("gives its answer when it comes in time, and fails when it does not", async () => {
    vi.useFakeTimers();
    await expect(withTimeout(Promise.resolve("done"), 1000)).resolves.toBe("done");
    const slow = withTimeout(new Promise<string>(() => undefined), 1000);
    const failed = expect(slow).rejects.toThrow("Timed out");
    await vi.advanceTimersByTimeAsync(1001);
    await failed;
    vi.useRealTimers();
  });
});
