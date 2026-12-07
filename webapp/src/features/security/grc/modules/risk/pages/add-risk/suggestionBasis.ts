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
import type { AddRiskFormValues, AIActionPlanSuggestion, AICategorySuggestion, AILikelihoodSuggestion } from "./types";

// An AI suggestion is only a record of what the model said about particular
// inputs. If those inputs change afterwards, the suggestion no longer
// describes the risk being saved, and sending it would log a wrong
// accepted/overridden history. Each suggestion therefore carries a `basis`:
// a fingerprint of the inputs it was made from. At save time the suggestion is
// sent only if the current inputs still produce the same fingerprint.

const text = (s: string | null | undefined): string => (s ?? "").trim();
const ids = (v: number[] | undefined): number[] => [...(v ?? [])].sort((a, b) => a - b);

export function categoryBasis(title: string, description: string, complianceReferences: number[] | undefined): string {
  return JSON.stringify([text(title), text(description), ids(complianceReferences)]);
}

export function likelihoodBasis(
  title: string,
  description: string,
  impactDescription: string | null | undefined,
  complianceReferences: number[] | undefined,
  category: number | "" | null | undefined,
  sourceRegister: number | "" | null | undefined,
): string {
  return JSON.stringify([
    text(title),
    text(description),
    text(impactDescription),
    ids(complianceReferences),
    category ?? "",
    sourceRegister ?? "",
  ]);
}

export function actionPlanBasis(
  title: string,
  description: string,
  category: number | "" | null | undefined,
  complianceReferences: number[] | undefined,
  treatmentStrategy: string | null | undefined,
): string {
  return JSON.stringify([text(title), text(description), category ?? "", ids(complianceReferences), text(treatmentStrategy)]);
}

// True while a suggestion still describes the inputs on screen. The guidance
// shown next to a suggestion is hidden once it stops matching, so it never
// explains text the user has since edited. Saving applies the same rule.
export function suggestionIsCurrent(suggestion: { basis: string } | null | undefined, currentBasis: string): boolean {
  return !!suggestion && suggestion.basis === currentBasis;
}

// A plan suggestion counts as "used" only if the user clicked "Use this
// suggestion" AND the description they are saving is still that text. Editing
// or clearing it afterwards makes it an override.
export function actionPlanStillUsed(suggestion: Pick<AIActionPlanSuggestion, "description" | "used">, savedDescription: string): boolean {
  return suggestion.used && text(suggestion.description) === text(savedDescription);
}

export interface SuggestionsToSend {
  category: AICategorySuggestion | null;
  likelihood: AILikelihoodSuggestion | null;
  actionPlan: AIActionPlanSuggestion | null;
}

// The suggestions that still describe the form being submitted. Stale ones are
// dropped, so nothing is recorded for them.
export function suggestionsToSend(data: AddRiskFormValues): SuggestionsToSend {
  const category =
    data.aiCategorySuggestion &&
    data.aiCategorySuggestion.basis === categoryBasis(data.riskTitle, data.riskDescription, data.complianceReferences)
      ? data.aiCategorySuggestion
      : null;

  const likelihood =
    data.aiLikelihoodSuggestion &&
    data.aiLikelihoodSuggestion.basis ===
      likelihoodBasis(
        data.riskTitle,
        data.riskDescription,
        data.impactDescription,
        data.complianceReferences,
        data.riskCategory,
        data.sourceRegister,
      )
      ? data.aiLikelihoodSuggestion
      : null;

  const plan = data.aiActionPlanSuggestion;
  const actionPlan =
    plan &&
    plan.basis ===
      actionPlanBasis(data.riskTitle, data.riskDescription, data.riskCategory, data.complianceReferences, data.treatmentStrategy)
      ? { ...plan, used: actionPlanStillUsed(plan, data.actionPlanDescription) }
      : null;

  return { category, likelihood, actionPlan };
}

// Latest-request tracking per suggestion kind. Keyed by the form's control so
// it outlives the step component: a response that lands after the step was
// left and re-entered still finds out a newer request exists.
const latestRequests = new WeakMap<object, Map<string, number>>();

export function startSuggestionRequest(owner: object, kind: string): number {
  let kinds = latestRequests.get(owner);
  if (!kinds) {
    kinds = new Map();
    latestRequests.set(owner, kinds);
  }
  const id = (kinds.get(kind) ?? 0) + 1;
  kinds.set(kind, id);
  return id;
}

export function isLatestSuggestionRequest(owner: object, kind: string, id: number): boolean {
  return latestRequests.get(owner)?.get(kind) === id;
}
