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

import { saveBlob } from "@utils/saveFile";
import type { ExportModel } from "./exportModel";
import type { PageSnapshot } from "./exportCapture";

const PT_PER_PX = 0.75;
const MAX_PAGE_PT = 14400;

export async function saveInsightsPdf(model: ExportModel, snapshot: PageSnapshot | null): Promise<void> {
  const { default: jsPDF } = await import("jspdf");
  const { default: autoTable } = await import("jspdf-autotable");

  let doc: InstanceType<typeof jsPDF> | null = null;
  const orientationOf = (w: number, h: number) => (w > h ? "landscape" : "portrait");

  if (snapshot && snapshot.canvas.width > 0 && snapshot.canvas.height > 0) {
    const widthPt = snapshot.cssWidth * PT_PER_PX;
    const ratio = snapshot.canvas.width / snapshot.cssWidth;
    const sliceCanvasPx = Math.max(1, Math.floor(MAX_PAGE_PT / PT_PER_PX * ratio));
    for (let top = 0; top < snapshot.canvas.height; top += sliceCanvasPx) {
      const height = Math.min(sliceCanvasPx, snapshot.canvas.height - top);
      const slice = document.createElement("canvas");
      slice.width = snapshot.canvas.width;
      slice.height = height;
      slice.getContext("2d")?.drawImage(snapshot.canvas, 0, top, snapshot.canvas.width, height, 0, 0, snapshot.canvas.width, height);
      const heightPt = (height / ratio) * PT_PER_PX;
      if (!doc) doc = new jsPDF({ unit: "pt", format: [widthPt, heightPt], orientation: orientationOf(widthPt, heightPt) });
      else doc.addPage([widthPt, heightPt], orientationOf(widthPt, heightPt));
      doc.addImage(slice.toDataURL("image/jpeg", 0.92), "JPEG", 0, 0, widthPt, heightPt);
    }
  }

  const detailsFirst = doc ? doc.getNumberOfPages() + 1 : 1;
  if (doc) doc.addPage("a4", "portrait");
  else doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
  const pdf = doc;
  const margin = 40;
  const width = pdf.internal.pageSize.getWidth() - margin * 2;
  const bottom = pdf.internal.pageSize.getHeight() - 40;
  let y = margin;

  const room = (needed: number) => {
    if (y + needed > bottom) {
      pdf.addPage("a4", "portrait");
      y = margin;
    }
  };
  const paragraph = (text: string, size: number, colour: [number, number, number], bold = false, gap = 4) => {
    pdf.setFont("helvetica", bold ? "bold" : "normal");
    pdf.setFontSize(size);
    pdf.setTextColor(...colour);
    const lines = pdf.splitTextToSize(text, width) as string[];
    const height = lines.length * (size + 3);
    room(height + gap);
    pdf.text(lines, margin, y + size);
    y += height + gap;
  };

  for (const block of model.blocks) {
    if (block.kind === "title") paragraph(block.text, 18, [15, 23, 42], true, 6);
    else if (block.kind === "heading") {
      y += 8;
      room(40);
      paragraph(block.text, 13, [15, 23, 42], true, 4);
    } else if (block.kind === "text") paragraph(block.text, 9.5, block.tone === "warn" ? [185, 28, 28] : block.tone === "muted" ? [100, 116, 139] : [30, 41, 59], block.tone === "warn");
    else {
      autoTable(pdf, {
        head: [block.head],
        body: block.rows,
        startY: y,
        margin: { left: margin, right: margin },
        styles: block.compact ? { fontSize: 6.5, cellPadding: 1.5, overflow: "linebreak", halign: "center" } : { fontSize: 8.5, cellPadding: 3, overflow: "linebreak" },
        headStyles: { fillColor: [241, 245, 249], textColor: [51, 65, 85], fontStyle: "bold" },
        // A number column is never narrower than "1h 30m" or "12,345".
        columnStyles: Object.fromEntries((block.right ?? []).map((c) => [c, { halign: "right" as const, minCellWidth: 56 }])),
        didDrawPage: () => undefined,
      });
      y = (pdf as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
    }
  }

  const pages = pdf.getNumberOfPages();
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8);
  pdf.setTextColor(120);
  for (let page = detailsFirst; page <= pages; page += 1) {
    pdf.setPage(page);
    pdf.text(`Details, page ${page - detailsFirst + 1} of ${pages - detailsFirst + 1}`, pdf.internal.pageSize.getWidth() - margin, pdf.internal.pageSize.getHeight() - 20, { align: "right" });
  }
  saveBlob(new Blob([pdf.output("arraybuffer")], { type: "application/pdf" }), model.fileName);
}
