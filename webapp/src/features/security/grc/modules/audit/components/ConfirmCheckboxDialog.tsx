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

import {
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Typography,
} from "@wso2/oxygen-ui";
import { useState, type JSX } from "react";

interface ConfirmCheckboxDialogProps {
  open: boolean;
  title: string;
  message: string;
  checkboxLabel: string;
  confirmLabel: string;
  onConfirm: () => void;
  onClose: () => void;
}

/**
 * "Are you sure?" gate for irreversible phase actions (Approve / Submit).
 * Confirm stays disabled until the checkbox is ticked. The dialog body is a
 * child that only mounts while open, so the tick resets on every open and a
 * previous confirmation never carries over.
 */
export default function ConfirmCheckboxDialog(props: ConfirmCheckboxDialogProps): JSX.Element {
  return (
    <Dialog open={props.open} onClose={props.onClose} maxWidth="xs" fullWidth>
      <ConfirmBody {...props} />
    </Dialog>
  );
}

function ConfirmBody({
  title,
  message,
  checkboxLabel,
  confirmLabel,
  onConfirm,
  onClose,
}: ConfirmCheckboxDialogProps): JSX.Element {
  const [checked, setChecked] = useState(false);
  // The dialog body stays mounted through its exit transition, so without this
  // a second click in that window would fire onConfirm again.
  const [confirmed, setConfirmed] = useState(false);
  return (
    <>
      <DialogTitle sx={{ fontWeight: 700 }}>{title}</DialogTitle>
      <DialogContent>
        <Typography variant="body2" sx={{ mb: 1.5 }}>{message}</Typography>
        <FormControlLabel
          sx={{ ml: 0 }}
          control={<Checkbox size="small" checked={checked} onChange={(e) => setChecked(e.target.checked)} />}
          label={<Typography variant="body2">{checkboxLabel}</Typography>}
        />
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose} variant="outlined">Cancel</Button>
        <Button
          variant="contained"
          disabled={!checked || confirmed}
          onClick={() => {
            setConfirmed(true);
            onConfirm();
            onClose();
          }}
        >
          {confirmLabel}
        </Button>
      </DialogActions>
    </>
  );
}
