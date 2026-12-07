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

import { Box } from "@wso2/oxygen-ui";
import { sanitizeNoteHtml } from "../util/richText";

export default function NoteHtml({ html }: { html: string }) {
  const clean = sanitizeNoteHtml(html);
  if (!clean) return null;
  return (
    <Box
      data-testid="note-html"
      // The text is cleaned by DOMPurify to a short allow-list of tags, styles and links just above.
      dangerouslySetInnerHTML={{ __html: clean }}
      sx={{ typography: "body2", overflowWrap: "anywhere", "& p": { m: 0, mb: "0.5em" }, "& ul, & ol": { m: 0, mb: "0.5em", pl: 3 }, "& blockquote": { m: 0, mb: "0.5em", pl: 1.5, borderLeft: 3, borderColor: "divider", color: "text.secondary" }, "& code, & pre": { fontFamily: "monospace", fontSize: "0.9em" }, "& a": { color: "primary.main" } }}
    />
  );
}
