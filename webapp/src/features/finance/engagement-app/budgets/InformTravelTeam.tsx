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

import { useState, type JSX } from "react";
import { Alert, Button } from "@wso2/oxygen-ui";
import { describeError } from "@api/errors";
import { eaError } from "../api/engagementHttp";
import { useInformTravelTeam } from "../api/budgetApi";

/** "Inform Travel Team": tells them once, then says so. A refused request (`sent` false) shows the server's message, or that the email was not sent, in a warning. */
export function InformTravelTeam({ allocationTypeId, engagementId }: { readonly allocationTypeId: string; readonly engagementId?: string }): JSX.Element {
  const inform = useInformTravelTeam();
  const [done, setDone] = useState<{ readonly text: string; readonly refused: boolean }>();
  const [error, setError] = useState<unknown>();
  if (done) return <Alert severity={done.refused ? "warning" : "success"}>{done.text}</Alert>;
  return (
    <>
      {error ? <Alert severity="error">{describeError(eaError(error))}</Alert> : null}
      <Button
        size="small"
        variant="outlined"
        sx={{ alignSelf: "flex-start" }}
        disabled={inform.isPending}
        onClick={() => {
          setError(undefined);
          inform.mutate(
            { allocationTypeId, engagementId },
            {
              onSuccess: (r) =>
                setDone(
                  r?.sent === false
                    ? { text: r.message || "The email to the Travel Team was not sent.", refused: true }
                    : { text: "The Travel Team has been informed. You are copied on the email.", refused: false },
                ),
              onError: setError,
            },
          );
        }}
      >
        {inform.isPending ? "Informing…" : "Inform Travel Team"}
      </Button>
    </>
  );
}
