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

import type { JSX } from "react";
import { Chip, Stack } from "@wso2/oxygen-ui";
import { usePeopleFaces } from "../api/usePeopleFaces";
import { PersonAvatar } from "../components/PersonChip";

/** The holders of a budget line, named from the people directory by their work email ("—" when there are none). */
export default function BudgetHolders({ emails }: { readonly emails: readonly string[] }): JSX.Element {
  const faceOf = usePeopleFaces();
  if (emails.length === 0) return <>—</>;
  return (
    <Stack direction="row" spacing={0.5} sx={{ flexWrap: "wrap", rowGap: 0.5 }}>
      {emails.map((e) => {
        const face = faceOf(e);
        const name = face.fullName ?? e;
        return <Chip key={e} size="small" variant="outlined" title={e} avatar={<PersonAvatar name={name} photo={face.photo} size={20} />} label={name} />;
      })}
    </Stack>
  );
}
