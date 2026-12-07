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
import { contactsAnswer, csvDataRows, discoverAnswer, enrichAnswer, enrichCredits, toSavePayload } from "./askUpload";

describe("uploads", () => {
  it("counts data rows, and caps the cost at the rows ISAC enriches", () => {
    expect(csvDataRows("email\na@x.com\r\n\nb@x.com\n")).toBe(2);
    expect(csvDataRows("email")).toBe(0);
    expect([enrichCredits(3), enrichCredits(500)]).toEqual([6, 40]);
  });

  it("describes an enriched list, naming its download after the file", () => {
    const { text, block } = enrichAnswer("leads.csv", {
      kind: "enriched_people",
      total: 3,
      items: [{ email: "a@x.com" }, { email: "b@x.com" }, { email: "c@x.com" }],
      summary: { enriched: 2, no_match: 1, skipped: 0, values_added: 9, fields_added: ["job_title", "country"], by_provider: { apollo: 2 } },
      note: "Only the first 20 rows were enriched.",
    });
    expect(text).toContain("Enriched **2** of 3 rows from **leads.csv**, adding **9** values. 1 had no match.");
    expect(text).toContain("Filled in: job_title, country. Sources: apollo (2 rows).");
    expect(text).toContain("_Only the first 20 rows were enriched._");
    expect(block).toMatchObject({ tool: "enrich_csv", kind: "enriched_people", total: 3, filename: "leads-enriched.csv" });
  });

  it("says who ISAC holds at an account list, and where no one is", () => {
    const { text, choice } = contactsAnswer("accounts.csv", {
      total: 3,
      items: [{ id: 1 }, { id: 2 }, { id: 3 }],
      accounts: [
        { name: "Acme", people: 3, discovered: 1 },
        { name: "Globex", people: 0 },
      ],
      rejected: [{ line: 4, value: "", reason: "no name or domain" }],
    });
    expect(text).toContain("We already have **2** in Salesforce and **1** found earlier in ZoomInfo or Apollo at **1** of 2 accounts from **accounts.csv**.");
    expect(text).toContain("No one on record at: Globex.");
    expect(text).toContain("Skipped 1 row: line 4 (no name or domain).");
    expect(choice).toMatchObject({ file: "accounts.csv", total: 3 });
    expect(contactsAnswer("a.csv", { total: 0, items: [], accounts: [{ name: "Acme", people: 0 }] }).text).toBe(
      "We don't have anyone on record at the 1 account in **a.csv**.",
    );
  });

  it("describes a people search, naming what couldn't be found or revealed", () => {
    const { text, filename } = discoverAnswer("accounts.csv", {
      items: [{ id: 1 }, { id: 2 }],
      accounts: [
        { name: "Acme", status: "ok", people: 2, in_isac: false },
        { name: "Globex", status: "ok", people: 0, in_isac: true },
        { name: "Initech", status: "over_budget", people: 0, in_isac: true },
      ],
    });
    expect(text).toContain("Found 2 people in ZoomInfo and Apollo");
    expect(text).toContain("Tick up to 10 and choose Reveal");
    expect(text).toContain("Nothing found for: Globex.");
    expect(text).toContain("Not in ISAC, so they can't be revealed here yet: Acme.");
    expect(filename).toBe("accounts-new-contacts.csv");
  });

  it("saves a discovered person with their provider and flags", () => {
    expect(toSavePayload({ first_name: "Kim", provider: "zoominfo", external_id: "z1", has_email: 1, seniority: "vp" })).toMatchObject({
      first_name: "Kim",
      source: "zoominfo",
      external_id: "z1",
      has_email: true,
      has_phone: false,
      seniority: "vp",
      linkedin_url: null,
    });
  });
});
