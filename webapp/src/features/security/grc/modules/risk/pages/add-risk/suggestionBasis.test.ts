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
  actionPlanBasis,
  actionPlanStillUsed,
  suggestionIsCurrent,
  startSuggestionRequest,
  isLatestSuggestionRequest,
  categoryBasis,
  likelihoodBasis,
  suggestionsToSend,
} from "./suggestionBasis";
import type { AddRiskFormValues } from "./types";

function form(over: Partial<AddRiskFormValues> = {}): AddRiskFormValues {
  const base = {
    riskTitle: "Title",
    riskDescription: "Description",
    impactDescription: "Impact",
    complianceReferences: [2, 1],
    riskCategory: 7,
    sourceRegister: 3,
    treatmentStrategy: "MITIGATE",
    actionPlanDescription: "Patch the host",
    aiCategorySuggestion: null,
    aiLikelihoodSuggestion: null,
    aiActionPlanSuggestion: null,
  };
  return { ...base, ...over } as unknown as AddRiskFormValues;
}

const category = (basis: string) => ({ categoryId: 7, reason: "r", confidence: "high" as const, basis });
const likelihood = (basis: string) => ({ score: 2 as const, reason: "r", confidence: "high" as const, basis });
const plan = (basis: string, used: boolean) => ({
  description: "Patch the host",
  reason: "r",
  confidence: "high" as const,
  used,
  basis,
});

const catBasis = categoryBasis("Title", "Description", [1, 2]);
const likBasis = likelihoodBasis("Title", "Description", "Impact", [1, 2], 7, 3);
const planBasis = actionPlanBasis("Title", "Description", 7, [1, 2], "MITIGATE");

describe("suggestionsToSend", () => {
  it("keeps suggestions whose inputs are unchanged, ignoring reference order and padding", () => {
    const out = suggestionsToSend(
      form({
        riskTitle: "  Title ",
        aiCategorySuggestion: category(catBasis),
        aiLikelihoodSuggestion: likelihood(likBasis),
        aiActionPlanSuggestion: plan(planBasis, true),
      }),
    );
    expect(out.category).not.toBeNull();
    expect(out.likelihood).not.toBeNull();
    expect(out.actionPlan?.used).toBe(true);
  });

  it("drops every suggestion when the title or description changed", () => {
    const out = suggestionsToSend(
      form({
        riskDescription: "Edited after suggesting",
        aiCategorySuggestion: category(catBasis),
        aiLikelihoodSuggestion: likelihood(likBasis),
        aiActionPlanSuggestion: plan(planBasis, true),
      }),
    );
    expect(out).toEqual({ category: null, likelihood: null, actionPlan: null });
  });

  it("drops the likelihood suggestion when the category or impact changed", () => {
    expect(suggestionsToSend(form({ riskCategory: 8, aiLikelihoodSuggestion: likelihood(likBasis) })).likelihood).toBeNull();
    expect(
      suggestionsToSend(form({ impactDescription: "Other", aiLikelihoodSuggestion: likelihood(likBasis) })).likelihood,
    ).toBeNull();
  });

  it("drops the plan suggestion when the treatment strategy changed", () => {
    expect(
      suggestionsToSend(form({ treatmentStrategy: "ACCEPT", aiActionPlanSuggestion: plan(planBasis, false) })).actionPlan,
    ).toBeNull();
  });

  it("marks the plan as not used once the saved description no longer matches", () => {
    const edited = suggestionsToSend(
      form({ actionPlanDescription: "Something else", aiActionPlanSuggestion: plan(planBasis, true) }),
    );
    expect(edited.actionPlan?.used).toBe(false);
    const cleared = suggestionsToSend(form({ actionPlanDescription: "", aiActionPlanSuggestion: plan(planBasis, true) }));
    expect(cleared.actionPlan?.used).toBe(false);
  });

  it("never reports used when the button was not clicked, even if the text matches", () => {
    expect(suggestionsToSend(form({ aiActionPlanSuggestion: plan(planBasis, false) })).actionPlan?.used).toBe(false);
  });
});

describe("actionPlanStillUsed", () => {
  it("compares trimmed text", () => {
    expect(actionPlanStillUsed({ description: "A b", used: true }, "  A b ")).toBe(true);
    expect(actionPlanStillUsed({ description: "A b", used: true }, "A c")).toBe(false);
  });
});

describe("suggestionIsCurrent", () => {
  it("is true only while the inputs still match the suggestion's basis", () => {
    expect(suggestionIsCurrent(category(catBasis), categoryBasis("  Title ", "Description", [2, 1]))).toBe(true);
    expect(suggestionIsCurrent(category(catBasis), categoryBasis("Title", "Edited description", [1, 2]))).toBe(false);
    expect(suggestionIsCurrent(category(catBasis), categoryBasis("Title", "Description", [1]))).toBe(false);
    expect(suggestionIsCurrent(likelihood(likBasis), likelihoodBasis("Title", "Description", "Impact", [1, 2], 8, 3))).toBe(false);
  });

  it("is false when there is no suggestion", () => {
    expect(suggestionIsCurrent(null, catBasis)).toBe(false);
    expect(suggestionIsCurrent(undefined, catBasis)).toBe(false);
  });
});

describe("suggestion request tracking", () => {
  it("treats only the newest request of a kind as latest", () => {
    const owner = {};
    const first = startSuggestionRequest(owner, "likelihood");
    const second = startSuggestionRequest(owner, "likelihood");
    expect(isLatestSuggestionRequest(owner, "likelihood", first)).toBe(false);
    expect(isLatestSuggestionRequest(owner, "likelihood", second)).toBe(true);
  });

  it("tracks kinds and form owners independently", () => {
    const a = {};
    const b = {};
    const id = startSuggestionRequest(a, "category");
    startSuggestionRequest(a, "likelihood");
    startSuggestionRequest(b, "category");
    expect(isLatestSuggestionRequest(a, "category", id)).toBe(true);
  });
});
