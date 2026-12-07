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

import { Autocomplete, Button, TextField } from "@wso2/oxygen-ui";
import type { FlightDeckRoute } from "../api/flightDeckTypes";
import { matchLabels, pageChoices } from "./pageAdmin";

export default function PagePicker({ tree, value, onChange, loading, failed, onRetry, error, help, repeat }: { tree: readonly FlightDeckRoute[] | undefined; value: string; onChange: (path: string) => void; loading?: boolean; /** The pages could not be loaded, so an empty list means nothing was read. */ failed?: boolean; onRetry?: () => void; error?: string; help: string; repeat?: string }) {
  const choices = pageChoices(tree);
  // Only a page list that loaded can say a saved page is missing; after a failed load it is kept as it is.
  const options = value && !choices.some((o) => o.path === value) ? [...choices, { path: value, label: failed ? value : `${value} (not found)`, hidden: false }] : choices;
  const retryNote = <>Couldn&apos;t load the pages. <Button size="small" onClick={onRetry}>Retry</Button></>;
  const selected = options.find((o) => o.path === value) ?? null;
  return (
    <Autocomplete
      size="small"
      options={options}
      value={selected}
      loading={loading}
      disabled={loading}
      getOptionLabel={(o) => o.label}
      isOptionEqualToValue={(a, b) => a.path === b.path}
      groupBy={(o) => o.label.split(" › ")[0].replace(" (hidden)", "")}
      getOptionDisabled={(o) => o.hidden && o.path !== value}
      filterOptions={(all, { inputValue }) => matchLabels(all, inputValue)}
      noOptionsText={failed ? retryNote : "No page matches that."}
      onChange={(_, option) => onChange(option?.path ?? "")}
      renderInput={(params) => (
        <TextField {...params} label="Page or folder" placeholder="Type to search, or choose" error={Boolean(error)} color={repeat && !error ? "warning" : undefined} focused={repeat && !error ? true : undefined} helperText={error ?? (failed ? retryNote : (repeat ?? help))} />
      )}
    />
  );
}
