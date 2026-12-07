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

export interface PageSnapshot {
  canvas: HTMLCanvasElement;
  cssWidth: number;
  cssHeight: number;
}

const MAX_SIDE = 16000;
const MAX_AREA = 16_000_000;

/** How sharp the picture can be: between half and twice the screen's size, and never past what a canvas can hold. */
export function pixelRatioFor(width: number, height: number): number {
  if (!(width > 0) || !(height > 0)) return 1;
  return Math.max(0.5, Math.min(2, MAX_SIDE / Math.max(width, height), Math.sqrt(MAX_AREA / (width * height))));
}

export function pageBackground(el: HTMLElement | null): string {
  for (let node: HTMLElement | null = el; node; node = node.parentElement) {
    const colour = window.getComputedStyle(node).backgroundColor;
    if (colour && colour !== "transparent" && !/rgba\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*,\s*0\s*\)/.test(colour)) return colour;
  }
  return "#ffffff";
}

export function hasCutOffTable(root: HTMLElement): boolean {
  return Array.from(root.querySelectorAll<HTMLElement>("*")).some((el) => {
    if (el.scrollWidth <= el.clientWidth + 1) return false;
    const overflow = window.getComputedStyle(el).overflowX;
    return overflow === "auto" || overflow === "scroll" || el.classList.contains("MuiTableContainer-root");
  });
}

export interface ExportHeaderInfo {
  exportedBy: string;
  exportedAt: string;
  filterLines: string[];
}

const NOTE = "Internal use only. This file contains names and email addresses of Choreo Labs staff. Do not share it outside Choreo Labs.";

function line(text: string, style: Partial<CSSStyleDeclaration> = {}): HTMLElement {
  const el = document.createElement("div");
  el.textContent = text;
  Object.assign(el.style, { fontSize: "14px", lineHeight: "1.5", ...style });
  return el;
}

function exportHeader(info: ExportHeaderInfo): HTMLElement {
  const box = document.createElement("div");
  Object.assign(box.style, { border: "1px solid rgba(128,128,128,.4)", borderRadius: "14px", padding: "16px", marginBottom: "24px" });
  box.append(
    line("Flight Deck Insights – Snapshot", { fontSize: "24px", fontWeight: "700", lineHeight: "1.3" }),
    line(`Exported by ${info.exportedBy} on ${info.exportedAt}.`, { opacity: "0.75" }),
    line(NOTE, { color: "#ef4444", fontWeight: "700", marginTop: "4px" }),
    line("Filters applied to the whole page", { fontWeight: "700", marginTop: "8px" }),
    ...info.filterLines.map((text) => line(text)),
    line("Markers like [1] point to the matching entry in the Details section at the end of this file.", { fontSize: "12px", opacity: "0.7", marginTop: "8px" }),
  );
  return box;
}

export interface ExportCopy {
  root: HTMLElement;
  discard: () => void;
}

/** The page's copy for the picture, off screen and at the page's own width, so the page stays usable while the file is made. */
export function makeExportCopy(root: HTMLElement, numbers: Record<string, number>, header: ExportHeaderInfo): ExportCopy {
  const width = root.offsetWidth;
  const background = pageBackground(root);
  const clone = root.cloneNode(true) as HTMLElement;

  // What was typed is a property of a box, not something a copy carries.
  const live = Array.from(root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input, textarea"));
  const copied = Array.from(clone.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input, textarea"));
  copied.forEach((el, i) => {
    const original = live[i];
    if (!original) return;
    el.setAttribute("value", original.value);
    if (original instanceof HTMLInputElement && (original.type === "checkbox" || original.type === "radio")) {
      if (original.checked) el.setAttribute("checked", "");
      else el.removeAttribute("checked");
    }
    // The picture can't hide a placeholder behind a label the way the page does, so it would be drawn over it.
    el.removeAttribute("placeholder");
  });
  clone.querySelectorAll("[data-export-hide]").forEach((el) => el.remove());
  clone.querySelectorAll<HTMLElement>("[data-export-expand]").forEach((el) => {
    el.style.setProperty("overflow", "visible", "important");
    el.style.setProperty("max-height", "none", "important");
  });
  // Two copies of an id would be one too many while the copy is in the document.
  clone.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));

  clone.querySelectorAll<HTMLElement>("[data-export-id]").forEach((card) => {
    const n = numbers[card.getAttribute("data-export-id") ?? ""];
    if (!n) return;
    const mark = document.createElement("span");
    mark.textContent = `[${n}]`;
    Object.assign(mark.style, { position: "absolute", right: "10px", bottom: "6px", fontSize: "11px", fontWeight: "700", lineHeight: "1.6", padding: "0 6px", border: "1px solid rgba(128,128,128,.5)", borderRadius: "4px", background, opacity: "0.9" });
    card.append(mark);
  });
  clone.insertBefore(exportHeader(header), clone.firstChild);

  const holder = document.createElement("div");
  holder.setAttribute("aria-hidden", "true");
  Object.assign(holder.style, { position: "fixed", left: "-100000px", top: "0", width: `${width}px`, pointerEvents: "none", background });
  clone.style.width = `${width}px`;
  holder.append(clone);
  document.body.append(holder);
  return { root: clone, discard: () => holder.remove() };
}

/** The promise's answer, or a failure if it takes longer than this: a picture that never finishes must not hold the page. */
export function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Timed out")), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

export async function capturePage(root: HTMLElement): Promise<PageSnapshot> {
  const { toCanvas } = await import("html-to-image");
  // The page's own fonts have to be loaded, or the picture is laid out in another font and its labels wrap differently.
  await document.fonts?.ready;
  const cssWidth = root.offsetWidth;
  const cssHeight = root.scrollHeight;
  const canvas = await toCanvas(root, {
    pixelRatio: pixelRatioFor(cssWidth, cssHeight),
    backgroundColor: pageBackground(root),
  });
  return { canvas, cssWidth, cssHeight };
}
