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
import { render, screen } from "@testing-library/react";
import Markdown from "./Markdown";

describe("Markdown", () => {
  it("shows a lone pipe line as text instead of failing", () => {
    render(<Markdown text="| Company |" />);
    expect(screen.getByText("| Company |")).toBeInTheDocument();
  });

  it("keeps a lone pipe line followed by more text", () => {
    render(<Markdown text={"| Company |\nThree matched."} />);
    expect(screen.getByText("| Company |")).toBeInTheDocument();
    expect(screen.getByText("Three matched.")).toBeInTheDocument();
  });

  it("draws a complete table", () => {
    render(<Markdown text={"| Company | Intent |\n|---|---|\n| Acme | 52 |"} />);
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "Acme" })).toBeInTheDocument();
  });

  it("renders bold, bullets and only http(s) links", () => {
    render(<Markdown text={"**Hot** accounts\n- [Acme](https://acme.example)\n- [bad](javascript:alert(1))"} />);
    expect(screen.getByText("Hot").tagName).toBe("STRONG");
    expect(screen.getByRole("link", { name: "Acme" })).toHaveAttribute("href", "https://acme.example");
    expect(screen.queryByRole("link", { name: "bad" })).not.toBeInTheDocument();
  });
});
