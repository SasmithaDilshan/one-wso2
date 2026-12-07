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

import type { FlightDeckTestimonial } from "../api/flightDeckTypes";

export const TESTIMONIAL_NAME_MIN = 2;
export const TESTIMONIAL_NAME_MAX = 100;
export const TESTIMONIAL_SUBTITLE_MAX = 200;

export const LINK_LABELS: readonly string[] = [
  "Visit the Customer Spotlight Playlist",
  "Visit the Customer Story Slide",
  "Read the Customer Case Study",
  "Explore the Case study and Customer Spotlight story",
];

export interface TestimonialForm {
  name: string;
  logoUrl: string;
  subTitle: string;
  websiteUrl: string;
  linkLabel: string;
  isShareable: boolean;
}

export const BLANK_TESTIMONIAL_FORM: TestimonialForm = { name: "", logoUrl: "", subTitle: "", websiteUrl: "", linkLabel: "", isShareable: true };

export function formFromTestimonial(t: FlightDeckTestimonial): TestimonialForm {
  return { name: t.name ?? "", logoUrl: t.logoUrl ?? "", subTitle: t.subTitle ?? "", websiteUrl: t.websiteUrl ?? "", linkLabel: t.linkLabel ?? "", isShareable: t.isShareable ?? true };
}

/** A whole address that can be opened: it must parse as one, not just start with https://. */
const isHttps = (value: string) => {
  const text = value.trim();
  // Written out as https://, since "https:name.com" would be read as a path on the page it is shown on.
  if (/\s/.test(text) || !/^https:\/\//i.test(text)) return false;
  try {
    return new URL(text).protocol === "https:";
  } catch {
    return false;
  }
};

export type TestimonialErrors = Partial<Record<"name" | "logoUrl" | "subTitle" | "websiteUrl" | "linkLabel", string>>;

/** The two links are opened by people, so they must be https. */
export function validateTestimonialForm(form: TestimonialForm): TestimonialErrors {
  const errors: TestimonialErrors = {};
  const name = form.name.trim();
  if (name === "") errors.name = "Company name is required.";
  else if (name.length < TESTIMONIAL_NAME_MIN) errors.name = `Company name must be at least ${TESTIMONIAL_NAME_MIN} characters.`;
  else if (name.length > TESTIMONIAL_NAME_MAX) errors.name = "Company name is too long.";
  if (form.logoUrl.trim() === "") errors.logoUrl = "Logo link is required.";
  else if (!isHttps(form.logoUrl)) errors.logoUrl = "A logo link must start with https://";
  if (form.subTitle.trim().length > TESTIMONIAL_SUBTITLE_MAX) errors.subTitle = "Subtitle is too long.";
  if (form.websiteUrl.trim() === "") errors.websiteUrl = "Website link is required.";
  else if (!isHttps(form.websiteUrl)) errors.websiteUrl = "A website link must start with https://";
  if (form.linkLabel.trim() === "") errors.linkLabel = "Choose the words on the link.";
  return errors;
}

/** What POST and PATCH /testimonials take: Flight Deck sends every field both times. */
export function testimonialPayload(form: TestimonialForm): Record<string, unknown> {
  return {
    name: form.name.trim(),
    logoUrl: form.logoUrl.trim(),
    subTitle: form.subTitle.trim() || null,
    websiteUrl: form.websiteUrl.trim(),
    linkLabel: form.linkLabel.trim(),
    isShareable: form.isShareable,
  };
}

export function testimonialChanged(original: TestimonialForm, form: TestimonialForm): boolean {
  return (Object.keys(original) as (keyof TestimonialForm)[]).some((k) => (typeof original[k] === "string" ? String(original[k]).trim() !== String(form[k]).trim() : original[k] !== form[k]));
}
