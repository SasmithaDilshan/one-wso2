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
import { RiskPrivilege } from "../../privileges";
import { ActionFooter, ActionPlanCard, RegisterDetails, type ActionPlanWithSteps } from "./RiskDetailDrawer";
import { aggregatedRisk, riskDetail, standardRisk } from "./riskDetailFixture";
import { canCancelRisk, riskRoles } from "./utils";

// Heavy children of the drawer reach for the network; these tests only render
// the pieces below, which do not.
vi.mock("@features/security/grc/shim/useAuthApiClient", () => ({ useAuthApiClient: () => vi.fn() }));
vi.mock("@features/security/grc/shim/apiConfig", () => ({ BACKEND_BASE_URL: "http://backend.test" }));

describe("RegisterDetails", () => {
  it("shows a Managed Services risk's customer, deployment type, products and environments", () => {
    render(<RegisterDetails detail={riskDetail({ environments: ["PRODUCTION", "NON_PRODUCTION", "DR"] })} />);
    expect(screen.getByText("Managed Services Details")).toBeInTheDocument();
    expect(screen.getByText("Bank One Sub (BANKONESUB)")).toBeInTheDocument();
    expect(screen.getByText("Private Cloud")).toBeInTheDocument();
    expect(screen.getByText("API Manager")).toBeInTheDocument();
    // A deactivated product still shows on the risk that carries it.
    expect(screen.getByText("Identity Server")).toBeInTheDocument();
    for (const env of ["Production", "Non-Production", "DR"]) expect(screen.getByText(env)).toBeInTheDocument();
  });

  it("shows an Aggregated risk's platforms", () => {
    render(<RegisterDetails detail={aggregatedRisk()} />);
    expect(screen.getByText("Platform")).toBeInTheDocument();
    expect(screen.getByText("Choreo")).toBeInTheDocument();
    expect(screen.queryByText("Customer")).not.toBeInTheDocument();
  });

  it("says so when an Aggregated risk has no platform recorded", () => {
    render(<RegisterDetails detail={{ ...aggregatedRisk(), platforms: [] }} />);
    expect(screen.getByText("No platform recorded.")).toBeInTheDocument();
  });

  it("shows nothing for a Standard risk", () => {
    const { container } = render(<RegisterDetails detail={standardRisk()} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("canCancelRisk", () => {
  it("allows cancelling while awaiting the first owner approval", () => {
    expect(canCancelRisk("PENDING_RISK_OWNER_APPROVAL", null)).toBe(true);
  });

  it("allows cancelling a rejected risk only if no owner has ever approved it", () => {
    expect(canCancelRisk("PENDING_REVISION", null)).toBe(true);
    expect(canCancelRisk("PENDING_REVISION", "")).toBe(true);
    expect(canCancelRisk("PENDING_REVISION", "2026-09-01T10:00:00Z")).toBe(false);
  });

  it("allows nothing once the risk is live", () => {
    for (const status of ["APPROVED", "PENDING_COMPLIANCE_REVIEW", "CLOSED", "PENDING_AMENDMENT"]) {
      expect(canCancelRisk(status, null)).toBe(false);
    }
  });
});

describe("ActionFooter in PENDING_REVISION", () => {
  const actions = {
    onEdit: vi.fn(),
    onCancel: vi.fn(),
    onResubmit: vi.fn(),
  } as unknown as Parameters<typeof ActionFooter>[0]["actions"];

  const footer = (props: { ownerFirstApprovedAt: string | null; privileges?: string[]; isAssigner?: boolean }) =>
    render(
      <ActionFooter
        status="PENDING_REVISION"
        ownerFirstApprovedAt={props.ownerFirstApprovedAt}
        actions={actions}
        disabled={false}
        can={(p) =>
          (props.privileges ?? [RiskPrivilege.UpdateRisk, RiskPrivilege.SubmitRisk, RiskPrivilege.CancelRisk]).includes(
            p,
          )
        }
        actionPlans={[]}
        isOverdue={false}
        isRiskOwner={false}
        isRiskAssigner={props.isAssigner ?? true}
        isManagementApprover={false}
        hasOpenEscalation={false}
      />,
    );

  it("offers Cancel Risk next to Edit and Resubmit when the risk was never owner-approved", () => {
    footer({ ownerFirstApprovedAt: null });
    expect(screen.getByRole("button", { name: "Cancel Risk" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Edit Risk" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Resubmit" })).toBeInTheDocument();
  });

  it("does not offer it once an owner has approved the risk", () => {
    footer({ ownerFirstApprovedAt: "2026-09-01T10:00:00Z" });
    expect(screen.queryByRole("button", { name: "Cancel Risk" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Resubmit" })).toBeInTheDocument();
  });

  it("does not offer it without the cancel privilege, or to someone who is not the assigner", () => {
    const { unmount } = footer({
      ownerFirstApprovedAt: null,
      privileges: [RiskPrivilege.UpdateRisk, RiskPrivilege.SubmitRisk],
    });
    expect(screen.queryByRole("button", { name: "Cancel Risk" })).not.toBeInTheDocument();
    unmount();
    footer({ ownerFirstApprovedAt: null, isAssigner: false });
    expect(screen.queryByRole("button", { name: "Cancel Risk" })).not.toBeInTheDocument();
  });
});

describe("ActionFooter in APPROVED: Assess Risk", () => {
  const actions = { onEdit: vi.fn(), onAssess: vi.fn() } as unknown as Parameters<typeof ActionFooter>[0]["actions"];

  const footer = (props: { isOwner: boolean; isAssigner: boolean; privileges?: string[] }) =>
    render(
      <ActionFooter
        status="APPROVED"
        ownerFirstApprovedAt="2026-09-01T10:00:00Z"
        actions={actions}
        disabled={false}
        can={(p) => (props.privileges ?? [RiskPrivilege.AssessRisk]).includes(p)}
        actionPlans={[]}
        isOverdue={false}
        isRiskOwner={props.isOwner}
        isRiskAssigner={props.isAssigner}
        isManagementApprover={false}
        hasOpenEscalation={false}
      />,
    );

  it("is offered to the risk's owner and to its assigner", () => {
    const { unmount } = footer({ isOwner: true, isAssigner: false });
    expect(screen.getByRole("button", { name: "Assess Risk" })).toBeInTheDocument();
    unmount();
    footer({ isOwner: false, isAssigner: true });
    expect(screen.getByRole("button", { name: "Assess Risk" })).toBeInTheDocument();
  });

  it("is hidden from someone who holds RISK_ASSESS but is neither", () => {
    footer({ isOwner: false, isAssigner: false });
    expect(screen.queryByRole("button", { name: "Assess Risk" })).not.toBeInTheDocument();
  });

  it("is hidden without the privilege, even for the owner", () => {
    footer({ isOwner: true, isAssigner: true, privileges: [] });
    expect(screen.queryByRole("button", { name: "Assess Risk" })).not.toBeInTheDocument();
  });
});

describe("riskRoles", () => {
  const risk = { owner_id: 11, assigner_id: 10 };

  it("matches the caller against the risk's owner and assigner", () => {
    expect(riskRoles(risk, 11, false)).toEqual({ isRiskOwner: true, isRiskAssigner: false });
    expect(riskRoles(risk, 10, false)).toEqual({ isRiskOwner: false, isRiskAssigner: true });
    expect(riskRoles(risk, 99, false)).toEqual({ isRiskOwner: false, isRiskAssigner: false });
  });

  it("lets the compliance-admin override stand in for both", () => {
    expect(riskRoles(risk, 99, true)).toEqual({ isRiskOwner: true, isRiskAssigner: true });
  });

  it("is neither with no risk loaded", () => {
    expect(riskRoles(null, 11, false)).toEqual({ isRiskOwner: false, isRiskAssigner: false });
  });
});

describe("ActionFooter in ESCALATED", () => {
  const actions = { onCommentEscalation: vi.fn() } as unknown as Parameters<typeof ActionFooter>[0]["actions"];

  const footer = (props: { privileges: string[]; hasOpenEscalation?: boolean }) =>
    render(
      <ActionFooter
        status="ESCALATED"
        ownerFirstApprovedAt={null}
        actions={actions}
        disabled={false}
        can={(p) => props.privileges.includes(p)}
        actionPlans={[]}
        isOverdue
        isRiskOwner
        isRiskAssigner
        isManagementApprover
        hasOpenEscalation={props.hasOpenEscalation ?? true}
      />,
    );

  it("offers Review Escalation to a compliance admin", () => {
    footer({ privileges: [RiskPrivilege.ComplianceApproveRisk] });
    expect(screen.getByRole("button", { name: "Review Escalation" })).toBeInTheDocument();
  });

  it("hides it from everyone else, even the risk's own management approver", () => {
    footer({ privileges: [RiskPrivilege.ManagementApproveRisk, RiskPrivilege.ViewRisks] });
    expect(screen.queryByRole("button", { name: "Review Escalation" })).not.toBeInTheDocument();
  });

  it("hides it when no escalation is open", () => {
    footer({ privileges: [RiskPrivilege.ComplianceApproveRisk], hasOpenEscalation: false });
    expect(screen.queryByRole("button", { name: "Review Escalation" })).not.toBeInTheDocument();
  });
});

describe("ActionFooter in APPROVED: Submit for Approval", () => {
  const actions = { onComplete: vi.fn() } as unknown as Parameters<typeof ActionFooter>[0]["actions"];
  const donePlan = { id: 1, status: "COMPLETED" } as unknown as ActionPlanWithSteps;

  const footer = (props: { assigner: boolean; privileges?: string[]; plans?: ActionPlanWithSteps[] }) =>
    render(
      <ActionFooter
        status="APPROVED"
        ownerFirstApprovedAt="2026-09-01T10:00:00Z"
        actions={actions}
        disabled={false}
        can={(p) => (props.privileges ?? [RiskPrivilege.CompleteRisk]).includes(p)}
        actionPlans={props.plans ?? [donePlan]}
        isOverdue={false}
        isRiskOwner={false}
        isRiskAssigner={props.assigner}
        isManagementApprover={false}
        hasOpenEscalation={false}
      />,
    );

  it("is offered to any assigner in the register, not only the one named on the risk", () => {
    footer({ assigner: false });
    expect(screen.getByRole("button", { name: "Submit for Approval" })).toBeInTheDocument();
  });

  it("is hidden without RISK_COMPLETE", () => {
    footer({ assigner: true, privileges: [] });
    expect(screen.queryByRole("button", { name: "Submit for Approval" })).not.toBeInTheDocument();
  });

  it("is hidden until an action plan is completed", () => {
    footer({ assigner: true, plans: [] });
    expect(screen.queryByRole("button", { name: "Submit for Approval" })).not.toBeInTheDocument();
  });
});

describe("ActionPlanCard completion", () => {
  const plan = {
    id: 5,
    risk_id: 1,
    action_owner_id: 20,
    description: "Patch servers",
    status: "IN_PROGRESS",
    completed_date: null,
    plan_type: "STANDARD",
    created_by: null,
    steps: [{ id: 9, plan_id: 5, step_no: 1, description: "Apply patch", status: "PENDING", completed_date: null }],
  } as ActionPlanWithSteps;

  const card = (props: { userId: number; canManagePlans: boolean; riskStatus?: string }) =>
    render(
      <ActionPlanCard
        riskId={1}
        plan={plan}
        evidence={[]}
        currentUserId={props.userId}
        canManagePlans={props.canManagePlans}
        disabled={false}
        riskStatus={props.riskStatus ?? "APPROVED"}
        userNames={new Map()}
        onCompleteStep={vi.fn()}
        onCompletePlan={vi.fn()}
        onEvidenceUploaded={vi.fn()}
        onEvidenceDeleted={vi.fn()}
      />,
    );

  it("lets the plan's action owner mark a step done", () => {
    card({ userId: 20, canManagePlans: false });
    expect(screen.getByRole("button", { name: "Mark Done" })).toBeInTheDocument();
  });

  it("lets an assigner mark a step done on a plan owned by someone else", () => {
    card({ userId: 10, canManagePlans: true });
    expect(screen.getByRole("button", { name: "Mark Done" })).toBeInTheDocument();
  });

  it("hides it from anyone who is neither the owner nor allowed to manage plans", () => {
    card({ userId: 10, canManagePlans: false });
    expect(screen.queryByRole("button", { name: "Mark Done" })).not.toBeInTheDocument();
  });

  it("hides it from an assigner once the risk is no longer being remediated", () => {
    card({ userId: 10, canManagePlans: true, riskStatus: "PENDING_OWNER_COMPLETION_APPROVAL" });
    expect(screen.queryByRole("button", { name: "Mark Done" })).not.toBeInTheDocument();
  });
});

describe("ActionPlanCard: Complete Action Plan", () => {
  const donePlan = {
    id: 5,
    risk_id: 1,
    action_owner_id: 20,
    description: "Patch servers",
    status: "IN_PROGRESS",
    completed_date: null,
    plan_type: "STANDARD",
    created_by: null,
    steps: [{ id: 9, plan_id: 5, step_no: 1, description: "Apply patch", status: "COMPLETED", completed_date: null }],
  } as ActionPlanWithSteps;

  const evidence = [
    {
      id: 1,
      risk_id: 1,
      action_plan_id: 5,
      file_name: "proof.png",
      file_path: "p",
      note: "",
      evidence_type: "FINAL_APPROVAL_ATTACHMENT",
      created_by: "u",
      created_at: "2026-12-03T10:00:00Z",
    },
  ] as unknown as Parameters<typeof ActionPlanCard>[0]["evidence"];

  const card = (props: {
    userId: number;
    canManagePlans: boolean;
    evidence?: typeof evidence;
    riskStatus?: string;
  }) =>
    render(
      <ActionPlanCard
        riskId={1}
        plan={donePlan}
        evidence={props.evidence ?? []}
        currentUserId={props.userId}
        canManagePlans={props.canManagePlans}
        disabled={false}
        riskStatus={props.riskStatus ?? "APPROVED"}
        userNames={new Map()}
        onCompleteStep={vi.fn()}
        onCompletePlan={vi.fn()}
        onEvidenceUploaded={vi.fn()}
        onEvidenceDeleted={vi.fn()}
      />,
    );

  it("is disabled for an assigner who is not the owner until completion evidence is attached", () => {
    card({ userId: 10, canManagePlans: true });
    expect(screen.getByRole("button", { name: "Complete Action Plan" })).toBeDisabled();
  });

  it("is enabled for an assigner who is not the owner once evidence is attached", () => {
    card({ userId: 10, canManagePlans: true, evidence });
    expect(screen.getByRole("button", { name: "Complete Action Plan" })).toBeEnabled();
  });

  it("is hidden from someone who is neither the owner nor allowed to manage plans", () => {
    card({ userId: 10, canManagePlans: false, evidence });
    expect(screen.queryByRole("button", { name: "Complete Action Plan" })).not.toBeInTheDocument();
  });

  it("is hidden once the risk is no longer being remediated", () => {
    card({ userId: 10, canManagePlans: true, evidence, riskStatus: "PENDING_OWNER_COMPLETION_APPROVAL" });
    expect(screen.queryByRole("button", { name: "Complete Action Plan" })).not.toBeInTheDocument();
  });
});
