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

/**
 * Novera's answer as plain text, for Copy: the Markdown Novera writes in is
 * removed so the pasted text has no stray symbols. "**Submit**" → "Submit",
 * "[NDA Generator](/legal/nda)" → "NDA Generator", "### Steps" → "Steps", and
 * ``` fences go. List markers ("1.", "-") and line breaks are kept.
 */
export function answerPlainText(markdown: string): string {
  let inCode = false;
  const lines: string[] = [];
  for (const line of markdown.replace(/\r\n/g, "\n").split("\n")) {
    if (/^\s*```/.test(line)) {
      inCode = !inCode;
      continue;
    }
    // Inside a code block every line is copied as written ("# install", "**x**").
    lines.push(
      inCode
        ? line
        : line
            .replace(/^(\s*)#{1,4}\s+/, "$1")
            .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, "$1")
            .replace(/\*\*([^*]+)\*\*/g, "$1"),
    );
  }
  return lines.join("\n").trim();
}
