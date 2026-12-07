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

import { describe, expect, it } from "vitest";
import { BUTTON_ICON, BUTTON_ICON_NAMES, downloadUrlOf, webLinkOf } from "./buttonActions";

describe("webLinkOf", () => {
  it("opens web addresses only", () => {
    expect(webLinkOf("https://example.com/a?b=1")).toBe("https://example.com/a?b=1");
    expect(webLinkOf(" http://example.com ")).toBe("http://example.com/");
    for (const bad of ["ftp://example.com/x", "smtp://example.com", "javascript:alert(1)", "data:text/html,hi", "example.com", "", null, undefined]) expect(webLinkOf(bad)).toBeNull();
  });
});

describe("downloadUrlOf", () => {
  it("turns a Drive file into its download address, whichever way it is written", () => {
    const want = "https://drive.google.com/uc?export=download&id=F1";
    expect(downloadUrlOf("https://drive.google.com/file/d/F1/view?usp=sharing")).toBe(want);
    expect(downloadUrlOf("https://drive.google.com/open?id=F1")).toBe(want);
    expect(downloadUrlOf("https://drive.google.com/uc?id=F1")).toBe(want);
  });
  it("turns Docs, Sheets and Slides into their export: a PDF, or xlsx for a sheet", () => {
    expect(downloadUrlOf("https://docs.google.com/document/d/D1/edit")).toBe("https://docs.google.com/document/d/D1/export?format=pdf");
    expect(downloadUrlOf("https://docs.google.com/spreadsheets/d/S1/edit#gid=0")).toBe("https://docs.google.com/spreadsheets/d/S1/export?format=xlsx");
    expect(downloadUrlOf("https://docs.google.com/presentation/d/P1/edit")).toBe("https://docs.google.com/presentation/d/P1/export?format=pdf");
  });
  it("leaves any other address as it is, and a Google one it can't read", () => {
    expect(downloadUrlOf("https://example.com/file.pdf")).toBe("https://example.com/file.pdf");
    expect(downloadUrlOf("https://drive.google.com/drive/folders/X")).toBe("https://drive.google.com/drive/folders/X");
    expect(downloadUrlOf("https://docs.google.com/forms/d/X/edit")).toBe("https://docs.google.com/forms/d/X/edit");
    expect(downloadUrlOf("not a link")).toBe("not a link");
  });
});

describe("the icons", () => {
  it("has a glyph for every icon but none", () => {
    expect(BUTTON_ICON.none).toBeNull();
    for (const n of BUTTON_ICON_NAMES.filter((x) => x !== "none")) expect(BUTTON_ICON[n]).toBeTruthy();
  });
});
