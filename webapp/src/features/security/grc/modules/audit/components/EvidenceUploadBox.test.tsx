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
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import EvidenceUploadBox from "./EvidenceUploadBox";

const { mutations, hook } = vi.hoisted(() => ({
  mutations: { evidence: vi.fn(), append: vi.fn(), population: vi.fn() },
  hook: (mutate: () => void) => () => ({ mutate, isPending: false, isError: false, error: null }),
}));
vi.mock("@features/security/grc/modules/audit/api/useSubmitEvidence", () => ({ useSubmitEvidence: hook(mutations.evidence) }));
vi.mock("@features/security/grc/modules/audit/api/useAddEvidenceFiles", () => ({ useAddEvidenceFiles: hook(mutations.append) }));
vi.mock("@features/security/grc/modules/audit/api/useSubmitPopulation", () => ({ useSubmitPopulation: hook(mutations.population) }));
vi.mock("@features/security/grc/modules/audit/hooks/useAuditPrivileges", () => ({
  useAuditPrivileges: () => ({ can: () => false }),
}));

type Props = Partial<React.ComponentProps<typeof EvidenceUploadBox>>;

async function renderBox(props: Props) {
  const user = userEvent.setup();
  const { container } = render(
    <EvidenceUploadBox
      auditId={1}
      controlId={2}
      hint="hint"
      buttonLabel="Submit Evidence"
      onSubmitted={vi.fn()}
      {...props}
    />,
  );
  const input = container.querySelector('input[type="file"]') as HTMLInputElement;
  await user.upload(input, new File(["x"], "evidence.pdf", { type: "application/pdf" }));
  return user;
}

beforeEach(() => {
  Object.values(mutations).forEach((m) => m.mockReset());
});

describe("EvidenceUploadBox confirmation", () => {
  it("opens the confirmation without submitting, then submits once on confirm", async () => {
    const user = await renderBox({});
    await user.click(screen.getByRole("button", { name: "Submit Evidence" }));
    expect(mutations.evidence).not.toHaveBeenCalled();

    await user.click(screen.getByRole("checkbox", { name: "I confirm I want to proceed" }));
    // The dialog's button is rendered last (portal), after the page's own.
    await user.click(screen.getAllByRole("button", { name: "Submit Evidence" }).at(-1)!);
    expect(mutations.evidence).toHaveBeenCalledTimes(1);
  });

  it("does not submit when the confirmation is cancelled", async () => {
    const user = await renderBox({});
    await user.click(screen.getByRole("button", { name: "Submit Evidence" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(mutations.evidence).not.toHaveBeenCalled();
  });

  it("asks to confirm a population submission", async () => {
    const user = await renderBox({ phase: "population", buttonLabel: "Submit Population" });
    await user.click(screen.getByRole("button", { name: "Submit Population" }));
    expect(screen.getByRole("checkbox", { name: "I confirm I want to proceed" })).toBeInTheDocument();
    expect(mutations.population).not.toHaveBeenCalled();
  });

  it("submits evidence 'Add Files' directly, without confirmation", async () => {
    const user = await renderBox({ evidenceMode: "append", buttonLabel: "Add Files" });
    await user.click(screen.getByRole("button", { name: "Add Files" }));
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(mutations.append).toHaveBeenCalledTimes(1);
  });

  it("submits population 'Add Files' directly when confirmSubmit is false", async () => {
    const user = await renderBox({ phase: "population", confirmSubmit: false, buttonLabel: "Add Files" });
    await user.click(screen.getByRole("button", { name: "Add Files" }));
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(mutations.population).toHaveBeenCalledTimes(1);
  });
});
