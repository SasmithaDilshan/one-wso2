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
import { Alert, Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, MenuItem, Stack, TextField } from "@wso2/oxygen-ui";
import type { FlightDeckTestimonial } from "../api/flightDeckTypes";
import { BLANK_TESTIMONIAL_FORM, formFromTestimonial, LINK_LABELS, TESTIMONIAL_NAME_MAX, TESTIMONIAL_SUBTITLE_MAX, testimonialChanged, testimonialPayload, validateTestimonialForm, type TestimonialForm } from "./testimonialAdmin";
import { serverReason } from "./serverReason";
import { useCreateTestimonial, useUpdateTestimonial } from "./useStructureAdmin";

export default function TestimonialDialog({ testimonial, onClose, onDone }: { testimonial: FlightDeckTestimonial | null; onClose: () => void; onDone: (message: string) => void }) {
  const mode = testimonial ? "edit" : "add";
  const original = testimonial ? formFromTestimonial(testimonial) : null;
  const [form, setForm] = useState<TestimonialForm>(original ?? BLANK_TESTIMONIAL_FORM);
  const [showErrors, setShowErrors] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const create = useCreateTestimonial();
  const update = useUpdateTestimonial();
  const errors = showErrors ? validateTestimonialForm(form) : {};
  const busy = create.isPending || update.isPending;
  const canSave = !busy && (mode === "add" || (original !== null && testimonialChanged(original, form)));
  const set = (patch: Partial<TestimonialForm>) => setForm((f) => ({ ...f, ...patch }));
  // A customer saved with other words keeps them until it is changed.
  const labels = original && original.linkLabel && !LINK_LABELS.includes(original.linkLabel) ? [original.linkLabel, ...LINK_LABELS] : LINK_LABELS;

  const save = async () => {
    setShowErrors(true);
    setProblem(null);
    if (Object.keys(validateTestimonialForm(form)).length > 0) return;
    try {
      if (!testimonial) {
        await create.mutateAsync(testimonialPayload(form));
        onDone("Customer added.");
      } else {
        await update.mutateAsync({ id: testimonial.id, payload: testimonialPayload(form) });
        onDone("Changes saved.");
      }
      onClose();
    } catch (error) {
      setProblem(serverReason(error, mode === "add" ? "Couldn't add the customer. Try again." : "Couldn't save the changes. Try again."));
    }
  };

  return (
    <Dialog open onClose={busy ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle>{mode === "add" ? "Add customer" : "Edit customer"}</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2} sx={{ pt: 0.5 }}>
          <TextField size="small" label="Company name" value={form.name} onChange={(e) => set({ name: e.target.value })} error={Boolean(errors.name)} helperText={errors.name ?? `${form.name.trim().length}/${TESTIMONIAL_NAME_MAX}`} required />
          <TextField size="small" label="Logo link" value={form.logoUrl} onChange={(e) => set({ logoUrl: e.target.value })} error={Boolean(errors.logoUrl)} helperText={errors.logoUrl} placeholder="https://" required />
          <TextField size="small" label="Subtitle (optional)" value={form.subTitle} onChange={(e) => set({ subTitle: e.target.value })} error={Boolean(errors.subTitle)} helperText={errors.subTitle ?? `${form.subTitle.trim().length}/${TESTIMONIAL_SUBTITLE_MAX}`} />
          <TextField select size="small" label="Words on the link" value={form.linkLabel} onChange={(e) => set({ linkLabel: e.target.value })} error={Boolean(errors.linkLabel)} helperText={errors.linkLabel} required>
            {labels.map((l) => <MenuItem key={l} value={l}>{l}</MenuItem>)}
          </TextField>
          <TextField size="small" label="Website link" value={form.websiteUrl} onChange={(e) => set({ websiteUrl: e.target.value })} error={Boolean(errors.websiteUrl)} helperText={errors.websiteUrl} placeholder="https://" required />
          <FormControlLabel control={<Checkbox checked={form.isShareable} onChange={(e) => set({ isShareable: e.target.checked })} />} label="Allow this testimonial to be shared externally" />
          {problem && <Alert severity="error">{problem}</Alert>}
          {mode === "edit" && !canSave && !busy && !problem && <Box component="span" sx={{ typography: "caption", color: "text.secondary" }}>Nothing has changed yet.</Box>}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={busy}>Cancel</Button>
        <Button variant="contained" onClick={() => void save()} disabled={!canSave}>{busy ? "Saving…" : mode === "add" ? "Add customer" : "Save changes"}</Button>
      </DialogActions>
    </Dialog>
  );
}
