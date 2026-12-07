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
import { BLANK_TESTIMONIAL_FORM, formFromTestimonial, LINK_LABELS, testimonialChanged, testimonialPayload, validateTestimonialForm } from "./testimonialAdmin";

const ok = { ...BLANK_TESTIMONIAL_FORM, name: "Acme Bank", logoUrl: "https://x.com/logo.png", websiteUrl: "https://acme.example.com", linkLabel: LINK_LABELS[0] };

describe("validateTestimonialForm", () => {
  it("refuses a link that starts with https:// but isn't a whole address, for both links", () => {
    for (const bad of ["https://?", "https://[bad]", "https://", "https://a b.com", "http://x.com", "https:acme.example.com/logo.png", "https:/acme.example.com"]) {
      const errors = validateTestimonialForm({ ...BLANK_TESTIMONIAL_FORM, name: "Acme", linkLabel: LINK_LABELS[0], logoUrl: bad, websiteUrl: bad });
      expect(errors.logoUrl, bad).toMatch(/https:\/\//);
      expect(errors.websiteUrl, bad).toMatch(/https:\/\//);
    }
    expect(validateTestimonialForm({ ...BLANK_TESTIMONIAL_FORM, name: "Acme", linkLabel: LINK_LABELS[0], logoUrl: " https://cdn.example.com/a.png ", websiteUrl: "https://acme.example.com/story?x=1" })).toEqual({});
  });

  it("accepts a good form", () => expect(validateTestimonialForm(ok)).toEqual({}));
  it("asks for everything Flight Deck does", () => {
    expect(validateTestimonialForm(BLANK_TESTIMONIAL_FORM)).toEqual({ name: "Company name is required.", logoUrl: "Logo link is required.", websiteUrl: "Website link is required.", linkLabel: "Choose the words on the link." });
  });
  it("keeps to Flight Deck's limits", () => {
    expect(validateTestimonialForm({ ...ok, name: "A" }).name).toMatch(/at least 2/);
    expect(validateTestimonialForm({ ...ok, name: "A".repeat(101) }).name).toBe("Company name is too long.");
    expect(validateTestimonialForm({ ...ok, subTitle: "s".repeat(201) }).subTitle).toBe("Subtitle is too long.");
  });
  it("only takes https links, since people open them", () => {
    expect(validateTestimonialForm({ ...ok, logoUrl: "http://x.com/a.png" }).logoUrl).toMatch(/https/);
    expect(validateTestimonialForm({ ...ok, websiteUrl: "javascript:alert(1)" }).websiteUrl).toMatch(/https/);
  });
});

describe("the payload", () => {
  it("sends every field, with no subtitle as null", () => {
    expect(testimonialPayload({ ...ok, name: " Acme Bank ", subTitle: "  " })).toEqual({ name: "Acme Bank", logoUrl: "https://x.com/logo.png", subTitle: null, websiteUrl: "https://acme.example.com", linkLabel: LINK_LABELS[0], isShareable: true });
  });
});

describe("testimonialChanged", () => {
  const t = { id: 1, name: "Acme", logoUrl: "https://x.com/l.png", subTitle: null, websiteUrl: "https://a.com", linkLabel: LINK_LABELS[1], isShareable: false };
  it("is false for the same customer, even with stray spaces, and true for any change", () => {
    const original = formFromTestimonial(t);
    expect(testimonialChanged(original, { ...original, name: " Acme " })).toBe(false);
    expect(testimonialChanged(original, { ...original, name: "Acme 2" })).toBe(true);
    expect(testimonialChanged(original, { ...original, isShareable: true })).toBe(true);
  });
  it("reads a customer with missing parts as empty, and shareable by default", () => {
    expect(formFromTestimonial({ ...t, subTitle: null, isShareable: undefined })).toMatchObject({ subTitle: "", isShareable: true });
  });
});
