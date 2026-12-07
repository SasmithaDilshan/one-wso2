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
// under the License.

import type { EngagementTypeId } from "../api/engagementTypes";

/** Who is notified about an engagement of an allocation type: the Allocations group, the reporting lead of the person who raised it, or no one. */
export type NotifyChoice = "ALLOCATIONS" | "LEAD" | "NONE";

/** What is stored: Yes, No, or empty. */
export type NotifyStored = "Yes" | "No" | "" | undefined;

const LABEL: Readonly<Record<NotifyChoice, string>> = { ALLOCATIONS: "Allocations group", LEAD: "Reporting lead", NONE: "No one" };
export const notifyLabel = (c: NotifyChoice): string => LABEL[c];

/** Internal Engagements (1) and Marketing Events (5): an empty value there notifies no one. */
export const notifiesNoOneWhenEmpty = (typeId: EngagementTypeId | number): boolean => typeId === 1 || typeId === 5;

/** Who is notified for a stored value: an empty one means the Allocations group, except for internal and marketing types where it means no one. */
export function notifyChoiceOf(stored: NotifyStored, typeId: EngagementTypeId | number): NotifyChoice {
  if (stored === "Yes") return "ALLOCATIONS";
  if (stored === "No") return "LEAD";
  return notifiesNoOneWhenEmpty(typeId) ? "NONE" : "ALLOCATIONS";
}

/** The choices for a type: all three for internal and marketing types, two for the others (an empty value already means the Allocations group). */
export const notifyOptions = (typeId: EngagementTypeId | number): readonly NotifyChoice[] => (notifiesNoOneWhenEmpty(typeId) ? ["ALLOCATIONS", "LEAD", "NONE"] : ["ALLOCATIONS", "LEAD"]);

/** What to send: the original stored value when the choice is what it already shows (so an empty one stays empty), else Yes, No or empty. */
export function notifyToStore(choice: NotifyChoice, original: NotifyStored, typeId: EngagementTypeId | number): NotifyStored {
  if (choice === notifyChoiceOf(original, typeId)) return original;
  return choice === "ALLOCATIONS" ? "Yes" : choice === "LEAD" ? "No" : "";
}
