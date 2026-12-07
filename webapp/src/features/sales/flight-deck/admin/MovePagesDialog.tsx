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

import { useState } from "react";
import { Alert, Autocomplete, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField, Typography } from "@wso2/oxygen-ui";
import type { FlightDeckRoute } from "../api/flightDeckTypes";
import { descendantsMovingWith, matchLabels, movedAddress, movePayload, moveProblems, moveTargets, type MoveTarget, type PageRow } from "./pageAdmin";
import { serverReason } from "./serverReason";
import { useMovePages } from "./useStructureAdmin";

/** Moving changes addresses, so the dialog says that old bookmarks and saved links stop working. */
export default function MovePagesDialog({ pages, tree, onClose, onDone }: { pages: readonly PageRow[]; tree: readonly FlightDeckRoute[] | undefined; onClose: () => void; onDone: (message: string) => void }) {
  const [picked, setTarget] = useState<MoveTarget | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const move = useMovePages();
  const options = moveTargets(tree, pages);
  // A destination that has left the page list is dropped, so the box empties and nothing can be sent to it.
  const target = picked ? (options.find((o) => o.id === picked.id) ?? null) : null;
  const problems = target ? moveProblems(pages, target, tree) : [];
  const busy = move.isPending;
  const many = pages.length > 1;

  const submit = async () => {
    if (!target || problems.length > 0) return;
    setProblem(null);
    try {
      await move.mutateAsync(movePayload(pages, target));
      onDone(many ? "Pages moved." : "Page moved.");
      onClose();
    } catch (error) {
      setProblem(serverReason(error, "Couldn't move it. Try again."));
    }
  };

  return (
    <Dialog open onClose={busy ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle>{many ? `Move ${pages.length} pages` : `Move “${pages[0]?.route.menuItem ?? ""}”`}</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2} sx={{ pt: 0.5 }}>
          <Autocomplete
            size="small"
            options={options}
            value={target}
            onChange={(_, option) => setTarget(option)}
            getOptionLabel={(o) => o.label}
            isOptionEqualToValue={(a, b) => a.id === b.id}
            filterOptions={(all, { inputValue }) => matchLabels(all, inputValue)}
            noOptionsText="No page matches that."
            renderInput={(params) => <TextField {...params} label="Move under" placeholder="Type to search, or choose" helperText="The top of the menu, or any page." />}
          />
          {target && (
            <Box component="ul" aria-label="What moves" sx={{ m: 0, pl: 2.5 }}>
              {pages.map((p) => (
                <Box component="li" key={p.route.routeId} sx={{ mb: 0.5, overflowWrap: "anywhere" }}>
                  <strong>{p.route.menuItem}</strong>
                  <Typography component="span" variant="body2" color="text.secondary"> {p.route.path} → {movedAddress(p, target)}</Typography>
                  {descendantsMovingWith(p, pages) > 0 && <Typography component="span" variant="caption" color="text.secondary"> (with the {descendantsMovingWith(p, pages)} {descendantsMovingWith(p, pages) === 1 ? "page" : "pages"} under it)</Typography>}
                </Box>
              ))}
            </Box>
          )}
          {target && problems.map((m) => <Alert key={m} severity="error">{m}</Alert>)}
          {target && problems.length === 0 && <Alert severity="warning">Moving changes these addresses, and those of the pages under them. Links people saved to the old addresses will stop working.</Alert>}
          {problem && <Alert severity="error">{problem}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={busy}>Cancel</Button>
        <Button variant="contained" onClick={() => void submit()} disabled={busy || !target || problems.length > 0}>{busy ? "Moving…" : many ? "Move pages" : "Move page"}</Button>
      </DialogActions>
    </Dialog>
  );
}
