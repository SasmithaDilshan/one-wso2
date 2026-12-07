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
import type { JSX } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import { emptyDraftForm, type DraftFormValues } from "@features/sales/cado2/quotes/form/draftForm";
import PaymentTermsCard from "./PaymentTermsCard";

function Held(): JSX.Element {
  const days = useWatch<DraftFormValues, "netTermsDays">({ name: "netTermsDays" });
  return <output aria-label="Held">{days || "none"}</output>;
}

function Harness(): JSX.Element {
  const form = useForm<DraftFormValues>({ defaultValues: emptyDraftForm() });
  return (
    <FormProvider {...form}>
      <PaymentTermsCard />
      <Held />
    </FormProvider>
  );
}

// D86: the payment terms, on Products & Pricing.
describe("Payment Terms card", () => {
  it("offers 30, 45, 60 or 90 days, or See Special Terms (D186)", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    expect(screen.getByRole("region", { name: "Payment Terms" })).toBeInTheDocument();
    await user.click(screen.getByRole("combobox", { name: /Payment terms/ }));
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([
      "30 days",
      "45 days",
      "60 days",
      "90 days",
      "See Special Terms",
    ]);
    await user.click(screen.getByRole("option", { name: "45 days" }));
    expect(screen.getByLabelText("Held")).toHaveTextContent("45");
    expect(screen.queryByText(/Describe the payment terms/)).toBeNull();
  });

  it("points See Special Terms at the Legal step", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("combobox", { name: /Payment terms/ }));
    await user.click(screen.getByRole("option", { name: "See Special Terms" }));
    expect(screen.getByLabelText("Held")).toHaveTextContent("SPECIAL_TERMS");
    expect(screen.getByText("Describe the payment terms in the special terms, on the Legal step.")).toBeInTheDocument();
  });
});
