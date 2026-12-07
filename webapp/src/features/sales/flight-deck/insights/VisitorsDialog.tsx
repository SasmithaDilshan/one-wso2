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

import { Avatar, Box, Dialog, DialogContent, DialogTitle, IconButton, List, ListItem, ListItemAvatar, ListItemText, Stack, Typography } from "@wso2/oxygen-ui";
import { XIcon } from "@wso2/oxygen-ui-icons-react";
import { formatCount } from "./insightsMath";
import type { Visitor } from "./insightsTypes";

export default function VisitorsDialog({ title, subtitle, visitors, count, onClose }: { title: string; subtitle: string; visitors: Visitor[]; count: number; onClose: () => void }) {
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="insights-visitors-title">
      <DialogTitle component="div" sx={{ pr: 6 }}>
        <Typography id="insights-visitors-title" component="h2" variant="h6" sx={{ fontWeight: 600 }} noWrap>{title}</Typography>
        <Typography variant="body2" color="text.secondary" noWrap>{subtitle}</Typography>
        <IconButton aria-label="Close" onClick={onClose} sx={{ position: "absolute", right: 12, top: 12 }}><XIcon size={18} aria-hidden /></IconButton>
      </DialogTitle>
      <DialogContent dividers sx={{ p: 0, maxHeight: 420 }}>
        <Stack sx={{ px: 2.5, py: 1.25 }}>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>{formatCount(count)} {count === 1 ? "person" : "people"}</Typography>
          {visitors.length < count && <Typography variant="caption" color="text.secondary">The list below has {formatCount(visitors.length)} of them.</Typography>}
        </Stack>
        {visitors.length === 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ px: 2.5, pb: 2 }}>No names to show.</Typography>
        ) : (
          <List dense disablePadding>
            {visitors.map((v) => (
              <ListItem key={v.email} divider>
                <ListItemAvatar sx={{ minWidth: 44 }}>
                  <Avatar sx={{ width: 30, height: 30, fontSize: 13 }}>{(v.name || v.email).charAt(0).toUpperCase()}</Avatar>
                </ListItemAvatar>
                <ListItemText primary={<Box component="span" sx={{ fontWeight: 600 }}>{v.name}</Box>} secondary={v.email} slotProps={{ primary: { noWrap: true }, secondary: { noWrap: true } }} />
              </ListItem>
            ))}
          </List>
        )}
      </DialogContent>
    </Dialog>
  );
}
