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

import { useEffect, useRef, useState, type JSX } from "react";
import { useLocation } from "react-router";
import { Box, Button, Typography } from "@wso2/oxygen-ui";
import { PlusIcon } from "@wso2/oxygen-ui-icons-react";
import { useNotifications } from "@context/notifications/NotificationsContext";
import { useSpecialApprovers, useSaveSpecialApprovers } from "../api/budgetApi";
import type { EmployeeOption } from "../api/engagementTypes";
import { usePeopleFaces } from "../api/usePeopleFaces";
import EaDialog, { ConfirmDialog } from "../components/EaDialog";
import EaTable, { type Column, tableState } from "../components/EaTable";
import { Empty, Failed } from "../components/ListCard";
import { PersonTwo } from "../components/PersonChip";
import PersonPicker from "../components/PersonPicker";

/** The most people the list can hold. */
const MAX_APPROVERS = 20;

/**
 * The special approvers: the people who approve an allocation when its line has nothing left.
 * Any one of them decides. Every change saves the whole list.
 */
export default function SpecialApproversSettings(): JSX.Element {
  const approvers = useSpecialApprovers();
  const save = useSaveSpecialApprovers();
  const notify = useNotifications();
  const faceOf = usePeopleFaces();
  const { hash } = useLocation();
  const top = useRef<HTMLDivElement>(null);
  // A link such as the readiness panel's brings this section into view.
  useEffect(() => {
    if (hash === "#special-approvers") top.current?.scrollIntoView?.({ block: "start" });
  }, [hash]);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  // After a save whose re-read failed the query still holds the old list, so nothing is built from it until a read succeeds.
  const emails = approvers.data ?? [];
  const full = emails.length >= MAX_APPROVERS;
  const columns: Column<string>[] = [
    { key: "person", label: "Person", render: (e) => <PersonTwo name={faceOf(e).fullName ?? e} email={e} sub={e} /> },
  ];
  return (
    <>
      <Box ref={top} id="special-approvers" sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2, mt: 3 }}>
        <Typography component="h2" sx={{ fontSize: 15, fontWeight: 600 }}>
          Special Approvers
        </Typography>
        <Button variant="contained" size="small" startIcon={<PlusIcon size={14} />} disabled={!approvers.data || approvers.isError || full || save.isPending} title={full ? `The list holds up to ${MAX_APPROVERS} people.` : approvers.isError ? "The list could not be read again, so it may be out of date. Retry first." : save.isPending ? "Saving the list." : undefined} onClick={() => setAdding(true)}>
          Add Special Approver
        </Button>
      </Box>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 1.5 }}>
        When an allocation would take a budget line over its budget, it needs a special approval. Any one of these people can give it. Without special approvers, such an allocation cannot be approved.
      </Typography>
      {approvers.isError ? (
        <Failed what="the special approvers" error={approvers.error} onRetry={() => void approvers.refetch()} retrying={approvers.isFetching} />
      ) : (
        <EaTable
          ariaLabel="Special approvers"
          columns={columns}
          rows={emails}
          rowKey={(e) => e}
          {...tableState(approvers)}
          actions={(e) => [{ label: "Remove", danger: true, disabled: save.isPending, onClick: () => setRemoving(e) }]}
          empty={<Empty title="No Special Approvers Yet" body="Add the people who give a special approval when an allocation would take a budget line over its budget." />}
        />
      )}
      {adding ? <AddApproverDialog emails={emails} onClose={() => setAdding(false)} /> : null}
      {removing ? (
        <ConfirmDialog
          title="Remove Special Approver"
          confirmLabel="Remove"
          busyLabel="Removing…"
          text={`Remove ${faceOf(removing).fullName ?? removing} from the special approvers? Allocations already waiting for a special approval stay open for the others.`}
          danger
          run={() => save.mutateAsync({ emails: emails.filter((e) => e !== removing) })}
          onDone={() => notify.showSuccess("Special approver removed")}
          onClose={() => setRemoving(null)}
        />
      ) : null}
    </>
  );
}

function AddApproverDialog({ emails, onClose }: { readonly emails: readonly string[]; readonly onClose: () => void }): JSX.Element {
  const save = useSaveSpecialApprovers();
  const notify = useNotifications();
  const [person, setPerson] = useState<EmployeeOption | null>(null);
  const [error, setError] = useState<unknown>();
  return (
    <EaDialog
      title="Add Special Approver"
      confirmLabel="Add"
      busy={save.isPending}
      error={error}
      onClose={onClose}
      onConfirm={() => {
        if (!person) return setError("Choose a person.");
        const email = person.email.trim().toLowerCase();
        if (emails.some((e) => e.toLowerCase() === email)) return setError("This person is already a special approver.");
        setError(undefined);
        save.mutate(
          { emails: [...emails, email] },
          {
            onSuccess: () => {
              notify.showSuccess("Special approver added");
              onClose();
            },
            onError: setError,
          },
        );
      }}
    >
      <PersonPicker label="Person" required value={person}
        onChange={(p) => {
          setPerson(p);
          setError(undefined);
        }}
      />
    </EaDialog>
  );
}
