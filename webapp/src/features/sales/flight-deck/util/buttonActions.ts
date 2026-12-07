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

import type { LucideIcon } from "@wso2/oxygen-ui-icons-react";
import { BookOpenIcon, FileTextIcon, LinkIcon, NewspaperIcon, PlayCircleIcon, PresentationIcon } from "@wso2/oxygen-ui-icons-react";

export const BUTTON_ICON_NAMES = ["none", "link", "record", "document", "presentation", "brochure", "article"] as const;

export const BUTTON_ICON: Record<string, LucideIcon | null> = {
  none: null,
  link: LinkIcon,
  record: PlayCircleIcon,
  document: FileTextIcon,
  presentation: PresentationIcon,
  brochure: BookOpenIcon,
  article: NewspaperIcon,
};

/** The address a button opens: only a web address (http or https), or null. Others (ftp, smtp, script) never open. */
export function webLinkOf(link: string | null | undefined): string | null {
  try {
    const url = new URL((link ?? "").trim());
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

const FILE_ID = /^[a-zA-Z0-9_-]+$/;

/** The download address: Google Drive, Docs, Sheets and Slides links become their export address; others are used as is. */
export function downloadUrlOf(link: string): string {
  let url: URL;
  try {
    url = new URL(link);
  } catch {
    return link;
  }
  if (url.protocol !== "https:") return link;
  if (url.hostname === "drive.google.com") {
    const id = url.pathname.match(/^\/(?:a\/[^/]+\/)?file\/(?:u\/\d+\/)?d\/([a-zA-Z0-9_-]+)/)?.[1] ?? (url.pathname === "/open" || url.pathname === "/uc" ? url.searchParams.get("id") : null);
    return id && FILE_ID.test(id) ? `https://drive.google.com/uc?export=download&id=${id}` : link;
  }
  if (url.hostname === "docs.google.com") {
    const m = url.pathname.match(/^\/(document|spreadsheets|presentation)\/d\/([a-zA-Z0-9_-]+)/);
    if (!m) return link;
    const format = m[1] === "spreadsheets" ? "xlsx" : "pdf";
    return `https://docs.google.com/${m[1]}/d/${m[2]}/export?format=${format}`;
  }
  return link;
}
