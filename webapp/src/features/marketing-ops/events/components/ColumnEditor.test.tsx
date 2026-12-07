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

import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { FieldDef } from "../eventsTypes";
import ColumnEditor from "./ColumnEditor";

const area = (data_type: FieldDef["data_type"], picklist: string[]): FieldDef => ({
  header_label: "Area of interest",
  field_name: "Area",
  data_type,
  pattern: null,
  picklist,
  mandatory: false,
});

// A pick list turned into a multi-select keeps its values, as the type menu does.
const renderTypeChange = (picklist: string[]) =>
  render(
    <ColumnEditor
      fields={[area("multipicklist", picklist)]}
      baseline={[area("picklist", picklist)]}
      onChange={vi.fn()}
      onSave={vi.fn()}
      onDiscard={vi.fn()}
    />,
  );

describe("ColumnEditor multi-select values", () => {
  it("refuses a value a cell would split, comma included", () => {
    renderTypeChange(["APIM", "Research, Dev", "IAM|IS"]);
    expect(
      screen.getByText("“Area”: a value can't contain “;”, “,” or “|” (“Research, Dev”, “IAM|IS”)."),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Save" })).toHaveProperty("disabled", true);
  });

  it("keeps plain values valid", () => {
    renderTypeChange(["APIM", "IAM"]);
    expect(screen.queryByText(/can't contain/)).toBeNull();
    expect(screen.getByRole("button", { name: "Save" })).toHaveProperty("disabled", false);
  });
});
