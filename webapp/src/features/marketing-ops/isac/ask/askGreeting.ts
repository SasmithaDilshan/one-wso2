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

type PartOfDay = "morning" | "afternoon" | "evening";

const GREETINGS: { when?: PartOfDay; line: (n: string) => string }[] = [
  { when: "morning", line: (n) => `Morning${n ? `, ${n}` : ""}. Who's warming up today?` },
  { when: "morning", line: (n) => `Good morning${n ? `, ${n}` : ""}. Which accounts are leaning in?` },
  { when: "afternoon", line: (n) => `Afternoon${n ? `, ${n}` : ""}. Which signals should we chase?` },
  { when: "evening", line: (n) => `Evening${n ? `, ${n}` : ""}. What should the pipeline know by tomorrow?` },
  { line: (n) => `${n ? `${n}, who's` : "Who's"} showing intent today?` },
  { line: (n) => `Which accounts are heating up${n ? `, ${n}` : ""}?` },
  { line: (n) => `Let's find your next hot account${n ? `, ${n}` : ""}.` },
  { line: (n) => `${n ? `${n}, where` : "Where"} should we look for buyers?` },
];

export const EXAMPLES = [
  "Top 20 hot accounts in APAC evaluating APIs",
  "Net-new banks with decision-stage intent",
  "CTOs and VPs of Engineering at fintech companies",
];

export function partOfDay(d = new Date()): PartOfDay {
  const h = d.getHours();
  return h < 12 ? "morning" : h < 17 ? "afternoon" : "evening";
}

/** A greeting that fits the time of day, picked at random. */
export function pickGreeting(now = new Date(), random = Math.random): (name: string) => string {
  const pool = GREETINGS.filter((g) => !g.when || g.when === partOfDay(now));
  return pool[Math.floor(random() * pool.length)].line;
}
