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
import {
  normalizeHeader,
  parseControlCsv,
  type ParsedCsvControl,
} from "./createAuditCsv";

const HEADER = "control_number,description,evidence_requirement";

function ok(text: string): ParsedCsvControl[] {
  const r = parseControlCsv(text);
  if (typeof r === "string") throw new Error(`expected rows, got error: ${r}`);
  return r;
}

describe("normalizeHeader", () => {
  it.each([
    ["control_number", "control_number"],
    ["Control Number", "control_number"],
    ["requirement_type (DESIGN/OE)", "requirement_type"],
    ["control_type,", "control_type"],
    ["Team ", "team"],
    ["Process-Owner", "process_owner"],
    ["Control Type (CONFIG/NON_CONFIG).", "control_type"],
    ["Control Number (ID).", "control_number"],
    ["  requirement_type (DESIGN/OE) ,", "requirement_type"],
    ["Add to Library?", "add_to_library"],
  ])("%j -> %j", (input, expected) => {
    expect(normalizeHeader(input)).toBe(expected);
  });
});

describe("parseControlCsv", () => {
  it("parses required columns and applies defaults for omitted optional ones", () => {
    const [row] = ok(`${HEADER}\nCA-1,Do the thing,Show evidence`);
    expect(row).toEqual({
      controlNumber: "CA-1",
      description: "Do the thing",
      requirementType: "DESIGN",
      controlType: "NON_CONFIG",
      scope: "COMMON",
      evidenceRequirement: "Show evidence",
      dueDate: "",
      population: null,
    });
  });

  it("keeps multi-line evidence_requirement in a single control with later columns aligned", () => {
    const text = `${HEADER},requirement_type,control_type\nAM-01,Inventory,"1. First\n2. Second, with comma",OE,CONFIG`;
    const rows = ok(text);
    expect(rows).toHaveLength(1);
    expect(rows[0].evidenceRequirement).toBe("1. First\n2. Second, with comma");
    expect(rows[0].requirementType).toBe("OE");
    expect(rows[0].controlType).toBe("CONFIG");
  });

  it("recognises headers with parenthetical notes, stray punctuation and any case", () => {
    const text = 'Control Number,Description,evidence_requirement,requirement_type (DESIGN/OE),"control_type,",Scope\nX-1,d,e,oe,config,Common';
    const [row] = ok(text);
    expect(row.requirementType).toBe("OE");
    expect(row.controlType).toBe("CONFIG");
    expect(row.scope).toBe("COMMON");
  });

  it.each([
    ["Design", "DESIGN"],
    ["design", "DESIGN"],
    ["OE", "OE"],
  ])("accepts requirement_type %j", (input, expected) => {
    const [row] = ok(`${HEADER},requirement_type\nX-1,d,e,${input}`);
    expect(row.requirementType).toBe(expected);
  });

  it.each([
    ["Config", "CONFIG"],
    ["NON-CONFIG", "NON_CONFIG"],
    ["non config", "NON_CONFIG"],
    ["NON_CONFIG", "NON_CONFIG"],
  ])("accepts control_type %j", (input, expected) => {
    const [row] = ok(`${HEADER},control_type\nX-1,d,e,${input}`);
    expect(row.controlType).toBe(expected);
  });

  it("falls back to defaults for blank optional cells", () => {
    const [row] = ok(`${HEADER},requirement_type,control_type,scope\nX-1,d,e,,,`);
    expect(row.requirementType).toBe("DESIGN");
    expect(row.controlType).toBe("NON_CONFIG");
    expect(row.scope).toBe("COMMON");
  });

  it("treats any non-common scope, such as a product name, as PRODUCT_SPECIFIC", () => {
    const rows = ok(`${HEADER},scope\nX-1,d,e,Asgardeo\nX-2,d,e,product specific\nX-3,d,e,Common`);
    expect(rows.map((r) => r.scope)).toEqual(["PRODUCT_SPECIFIC", "PRODUCT_SPECIFIC", "COMMON"]);
  });

  it("builds a population only for OE rows", () => {
    const text = `${HEADER},requirement_type,population_description,population_due_date,population_comments\nA-1,d,e,OE,pop desc,2026-05-01,note\nA-2,d,e,DESIGN,ignored,2026-05-01,ignored`;
    const [oe, design] = ok(text);
    expect(oe.population).toEqual({ description: "pop desc", dueDate: "2026-05-01", comments: "note" });
    expect(design.population).toBeNull();
  });

  it("leaves a blank due_date empty for the caller to default", () => {
    const rows = ok(`${HEADER},due_date\nA-1,d,e,\nA-2,d,e,2026-03-01`);
    expect(rows.map((r) => r.dueDate)).toEqual(["", "2026-03-01"]);
  });

  it("ignores unsupported columns (Process Owner, Auditor POC, Team, Add to Library)", () => {
    const rows = ok(`${HEADER},Process Owner,Auditor POC,Team,Add to Library\nA-1,d,e,Bob,Eve,DigiOps,yes`);
    expect(rows).toHaveLength(1);
    expect(rows[0].controlNumber).toBe("A-1");
  });

  it("skips rows missing control_number or description", () => {
    const rows = ok(`${HEADER}\n,no number,e\nA-1,,e\nA-2,ok,e`);
    expect(rows.map((r) => r.controlNumber)).toEqual(["A-2"]);
  });

  it("returns an error for an unknown requirement_type quoting the original text, with the row number", () => {
    expect(parseControlCsv(`${HEADER},requirement_type\nA-1,d,e,DESIGN\nA-2,d,e,Software`)).toBe(
      'Row 3: requirement_type must be DESIGN or OE, got "Software"',
    );
  });

  it("rejects a file whose last quoted cell is never closed instead of importing a merged record", () => {
    const text = `${HEADER}\nC1,First,Ev1\nC2,Second,"Ev2\nC3,Third,Ev3`;
    expect(parseControlCsv(text)).toBe(
      "A quoted field is never closed (missing closing quote).",
    );
  });

  it("picks up control_type from a header with a trailing period after the note", () => {
    const [row] = ok("control_number,description,evidence_requirement,Control Type (CONFIG/NON_CONFIG).\nX-1,d,e,Config");
    expect(row.controlType).toBe("CONFIG");
  });

  it("returns an error for an unknown control_type", () => {
    expect(parseControlCsv(`${HEADER},control_type\nA-1,d,e,Manual`)).toBe(
      'Row 2: control_type must be CONFIG or NON_CONFIG, got "Manual"',
    );
  });

  it("returns an error listing missing required columns", () => {
    expect(parseControlCsv("control_number,description\nA-1,d")).toBe(
      "Missing required columns: evidence_requirement",
    );
  });

  it("returns an error when there is no data row", () => {
    expect(parseControlCsv(HEADER)).toBe("CSV must have a header row and at least one data row.");
    expect(parseControlCsv("")).toBe("CSV must have a header row and at least one data row.");
  });

  it("returns an error when no row has both a control number and description", () => {
    expect(parseControlCsv(`${HEADER}\n,,only evidence`)).toBe("No valid rows found in CSV.");
  });
});
