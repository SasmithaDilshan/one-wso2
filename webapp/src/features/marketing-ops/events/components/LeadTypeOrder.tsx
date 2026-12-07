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
import { Alert, Box, Button, IconButton, Tooltip, Typography } from "@wso2/oxygen-ui";
import { ArrowDownIcon, ArrowUpIcon } from "@wso2/oxygen-ui-icons-react";
import type { MemberStatus } from "../eventsTypes";
import { storedOrder } from "../lib/leadTypeOrder";
import { primaryBtn, quietBtn } from "./eventsStyles";

// Settings → Events: which lead type wins, as a list an admin puts in order.
//
// It decides two things when a list goes into Salesforce: someone on two lists of one
// event (Booth and Session) goes in as the one higher here, and a campaign membership
// only ever moves up this list. It used to be read from the score; scoring belongs to
// Pardot and may leave Settings, so the order is kept on its own.

export default function LeadTypeOrder({
  statuses,
  onSave,
}: {
  statuses: MemberStatus[];
  /** Every status by name, top first. */
  onSave: (names: string[]) => Promise<void>;
}) {
  const baseline = storedOrder(statuses);
  // null: showing what is stored. A status added or removed while editing is followed:
  // gone ones drop out, new ones go last, as the server puts them.
  const [draft, setDraft] = useState<string[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const order = draft
    ? [...draft.filter((n) => baseline.includes(n)), ...baseline.filter((n) => !draft.includes(n))]
    : baseline;
  const dirty = order.some((n, i) => n !== baseline[i]);
  const byName = new Map(statuses.map((s) => [s.name, s]));

  const move = (i: number, by: -1 | 1) => {
    const next = [...order];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    setDraft(next);
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      await onSave(order);
      setDraft(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "That didn't save.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Box sx={{ mt: 4, pt: 3, borderTop: "1px solid", borderColor: "divider", maxWidth: 800 }}>
      <Typography sx={{ fontSize: 14, fontWeight: 700, mb: 0.5 }}>Which lead type wins</Typography>
      <Typography sx={{ fontSize: 13, color: "text.secondary", mb: 1.5 }}>
        Someone on two lists of one event, say Booth and Session, goes into the campaign once, as the
        lead type higher here. Someone already in the campaign only moves up this list: a person at
        Session stays there when a Booth list comes in later. The score plays no part.
      </Typography>

      {error && (
        <Alert severity="error" sx={{ fontSize: 12.5, mb: 1.5 }}>
          {error}
        </Alert>
      )}

      <Box
        component="ol"
        aria-label="Lead types, the one that wins first"
        sx={{ listStyle: "none", m: 0, p: 0, border: "1px solid", borderColor: "divider", borderRadius: 1.5 }}
      >
        {order.map((name, i) => {
          const s = byName.get(name);
          return (
            <Box
              component="li"
              key={name}
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 1.5,
                px: 1.5,
                py: 0.75,
                borderTop: i ? "1px solid" : "none",
                borderColor: "divider",
              }}
            >
              <Typography sx={{ width: 22, fontSize: 13, fontWeight: 700, color: "text.secondary" }}>
                {i + 1}
              </Typography>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography sx={{ fontSize: 13.5, fontWeight: 600 }}>
                  {name}
                  {s && !s.enabled && (
                    <Typography component="span" sx={{ fontSize: 12, color: "text.disabled", ml: 0.75 }}>
                      (retired)
                    </Typography>
                  )}
                </Typography>
                <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
                  {s?.sf_member_status
                    ? `Campaign status “${s.sf_member_status}”`
                    : "No Salesforce member status yet"}
                </Typography>
              </Box>
              <Tooltip arrow title={i ? `Move ${name} up` : ""}>
                <span>
                  <IconButton size="small" aria-label={`Move ${name} up`} disabled={!i || saving} onClick={() => move(i, -1)}>
                    <ArrowUpIcon size={15} />
                  </IconButton>
                </span>
              </Tooltip>
              <Tooltip arrow title={i < order.length - 1 ? `Move ${name} down` : ""}>
                <span>
                  <IconButton
                    size="small"
                    aria-label={`Move ${name} down`}
                    disabled={i === order.length - 1 || saving}
                    onClick={() => move(i, 1)}
                  >
                    <ArrowDownIcon size={15} />
                  </IconButton>
                </span>
              </Tooltip>
            </Box>
          );
        })}
      </Box>

      <Box sx={{ display: "flex", gap: 1, mt: 1.5 }}>
        <Button variant="contained" size="small" sx={primaryBtn} disabled={!dirty || saving} onClick={() => void save()}>
          {saving ? "Saving…" : "Save order"}
        </Button>
        {dirty && (
          <Button size="small" sx={quietBtn} disabled={saving} onClick={() => setDraft(null)}>
            Discard
          </Button>
        )}
      </Box>
    </Box>
  );
}
