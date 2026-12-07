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

// The event date: the day the event ran. Required — it is every lead's opt-in timestamp
// and campaign activity date in Salesforce, and the year in the opt-in method; left out,
// Salesforce fills in a day of its own. Not in the future: a list is uploaded after the
// event has run.
//
// The server is the authority (automatic review refuses a list without one); this
// mirrors it so the field can say so as it is filled in.

/** Today in the uploader's own time zone, as yyyy-mm-dd — what a date input holds. */
export function localToday(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Why this can't be the event date, worded as the server words it; null when it can. */
export function eventDateProblem(value: string | null | undefined, today: string = localToday()): string | null {
  const v = (value ?? "").trim();
  if (!v) return "Add the event date — the day the event ran.";
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
  if (!m || !d || d.getMonth() !== Number(m[2]) - 1 || d.getDate() !== Number(m[3])) {
    return `“${v}” isn’t a date.`;
  }
  if (v > today) return "The event date is in the future. A list is uploaded after the event has run.";
  return null;
}
