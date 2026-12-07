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

import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ExportModel } from "./exportModel";

const mocks = vi.hoisted(() => ({
  texts: [] as string[],
  tables: [] as { head: string[][]; body: string[][] }[],
  pages: [] as { size: unknown; kind: "first" | "added" }[],
  images: [] as { w: number; h: number }[],
  saved: vi.fn(),
}));

vi.mock("jspdf", () => ({
  default: class {
    internal = { pageSize: { getWidth: () => 595, getHeight: () => 842 } };
    lastAutoTable = { finalY: 100 };
    constructor(opts: { format: unknown }) {
      mocks.pages.push({ size: opts.format, kind: "first" });
    }
    setFont() {}
    setFontSize() {}
    setTextColor() {}
    splitTextToSize(text: string) {
      return [text];
    }
    text(t: string | string[]) {
      mocks.texts.push(Array.isArray(t) ? t.join(" ") : t);
    }
    addPage(size: unknown) {
      mocks.pages.push({ size, kind: "added" });
    }
    addImage(_data: string, _type: string, _x: number, _y: number, w: number, h: number) {
      mocks.images.push({ w, h });
    }
    getNumberOfPages() {
      return mocks.pages.length;
    }
    setPage() {}
    output() {
      return new ArrayBuffer(8);
    }
  },
}));
vi.mock("jspdf-autotable", () => ({ default: (_doc: unknown, opts: { head: string[][]; body: string[][] }) => mocks.tables.push({ head: opts.head, body: opts.body }) }));
vi.mock("@utils/saveFile", () => ({ saveBlob: (...a: unknown[]) => mocks.saved(...a) }));

import { saveInsightsPdf } from "./exportPdf";

const model: ExportModel = {
  fileName: "flight-deck-insights-2026-12-01-1405.pdf",
  blocks: [
    { kind: "title", text: "Details" },
    { kind: "text", text: "Internal use only", tone: "warn" },
    { kind: "heading", text: "[1] Total views" },
    { kind: "table", head: ["Measure", "Value"], rows: [["Total views", "1,234"]], right: [1] },
    { kind: "text", text: "Nothing else" },
  ],
};

const picture = (height: number) => {
  const canvas = document.createElement("canvas");
  canvas.width = 1000;
  canvas.height = height;
  return { canvas, cssWidth: 1000, cssHeight: height };
};

beforeEach(() => {
  mocks.texts.length = 0;
  mocks.tables.length = 0;
  mocks.pages.length = 0;
  mocks.images.length = 0;
  mocks.saved.mockReset();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ drawImage: vi.fn() } as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue("data:image/jpeg;base64,AAAA");
});

describe("writing the file", () => {
  it("puts the picture of the page first, as wide as the screen was, then the Details as text and tables, and saves it under its name", async () => {
    await saveInsightsPdf(model, picture(800));
    expect(mocks.pages[0]).toEqual({ size: [750, 600], kind: "first" });
    expect(mocks.images).toEqual([{ w: 750, h: 600 }]);
    expect(mocks.pages[1]).toEqual({ size: "a4", kind: "added" });
    expect(mocks.texts).toEqual(expect.arrayContaining(["Details", "Internal use only", "[1] Total views", "Nothing else", "Details, page 1 of 1"]));
    expect(mocks.tables).toEqual([{ head: [["Measure", "Value"]], body: [["Total views", "1,234"]] }]);
    const [blob, name] = mocks.saved.mock.calls[0] as [Blob, string];
    expect(name).toBe("flight-deck-insights-2026-12-01-1405.pdf");
    expect(blob.type).toBe("application/pdf");
  });

  it("cuts a very long picture into several pages, none taller than 14400 pt", async () => {
    await saveInsightsPdf(model, picture(50000));
    expect(mocks.images).toHaveLength(3);
    expect(mocks.images.every((i) => i.h <= 14400 && i.w === 750)).toBe(true);
    expect(mocks.images.reduce((sum, i) => sum + i.h, 0)).toBeCloseTo(37500, 0);
  });

  it("still writes the Details when there is no picture", async () => {
    await saveInsightsPdf(model, null);
    expect(mocks.images).toHaveLength(0);
    expect(mocks.pages[0]).toEqual({ size: "a4", kind: "first" });
    expect(mocks.texts).toContain("Details, page 1 of 1");
    expect(mocks.saved).toHaveBeenCalledTimes(1);
  });
});
