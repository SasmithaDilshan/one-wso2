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
// KIND, either express or implied. See the License for the
// specific language governing permissions and limitations

import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HowLineIsChosen, InfoTip } from "./BudgetHelp";
import { FIGURE_HELP } from "./figureHelp";

describe("InfoTip", () => {
  it.each(Object.entries(FIGURE_HELP))("is reachable by keyboard and explains %s", async (figure, text) => {
    render(<InfoTip figure={figure as keyof typeof FIGURE_HELP} />);
    await userEvent.tab();
    const button = screen.getByRole("button", { name: /^What is / });
    expect(button).toHaveFocus();
    await userEvent.hover(button);
    expect(await screen.findByRole("tooltip")).toHaveTextContent(text);
  });
});

describe("HowLineIsChosen", () => {
  it("is not underlined, and links to the budget guide only when an https address is set", async () => {
    const { rerender } = render(<HowLineIsChosen docsUrl="https://docs.example/budgets" />);
    const button = screen.getByRole("button", { name: "How is the line chosen?" });
    expect(button).not.toHaveStyle({ textDecoration: "underline" });
    await userEvent.click(button);
    const link = await screen.findByRole("link", { name: "Read the budget guide" });
    expect(link).toHaveAttribute("href", "https://docs.example/budgets");
    expect(link).toHaveAttribute("target", "_blank");
    rerender(<HowLineIsChosen docsUrl="javascript:alert(1)" />);
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("explains the process in plain steps, with the conversion note", async () => {
    render(<HowLineIsChosen />);
    await userEvent.click(screen.getByRole("button", { name: "How is the line chosen?" }));
    const dialog = await screen.findByRole("dialog");
    expect(dialog.querySelectorAll("li")).toHaveLength(4);
    expect(dialog).toHaveTextContent("Every allocation type is linked to a budget line.");
    expect(dialog).toHaveTextContent("If the line's budget is already used up, a special approval is also needed from the designated approvers.");
    expect(dialog).not.toHaveTextContent(/super admin/i);
    expect(dialog).toHaveTextContent("Costs are converted to USD at NetSuite's rate on the day the trip is allocated.");
  });
});
