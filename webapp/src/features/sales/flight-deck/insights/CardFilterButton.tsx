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

import { useState } from "react";
import { Box, Button, IconButton, Popover, Stack, Tooltip, Typography } from "@wso2/oxygen-ui";
import { FilterIcon } from "@wso2/oxygen-ui-icons-react";
import type { CardScope } from "./cardScope";
import FilterFields from "./FilterFields";

export default function CardFilterButton({ scope, name }: { scope: CardScope; name: string }) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  return (
    <>
      <Tooltip title={scope.own ? "This card has its own filter" : "Filter this card separately"}>
        <IconButton size="small" aria-label={`Filter ${name} separately`} color={scope.own ? "primary" : "default"} onClick={(e) => setAnchor(e.currentTarget)}>
          <FilterIcon size={16} aria-hidden />
        </IconButton>
      </Tooltip>
      <Popover open={anchor !== null} anchorEl={anchor} onClose={() => setAnchor(null)} anchorOrigin={{ vertical: "bottom", horizontal: "right" }} transformOrigin={{ vertical: "top", horizontal: "right" }}>
        <Box sx={{ p: 2, width: { xs: 300, sm: 400 } }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>{name}</Typography>
          <Typography variant="caption" color="text.secondary" component="div" sx={{ mb: 1.5 }}>Only this card uses these filters. The rest of the page keeps the page filters.</Typography>
          <Box sx={{ "& > .MuiStack-root": { flexDirection: "column", flexWrap: "nowrap" }, "& .MuiAutocomplete-root, & .MuiFormControl-root": { width: "100%", maxWidth: "none" } }}>
            <FilterFields value={scope.filters} onChange={(f) => scope.setOwn(f)} routes={scope.routes.options} routesLoading={scope.routes.loading} routesFailed={scope.routes.failed} />
          </Box>
          <Stack direction="row" spacing={1} sx={{ justifyContent: "flex-end", mt: 1.5 }}>
            <Button size="small" disabled={!scope.own} onClick={() => scope.setOwn(null)}>Use the page filter</Button>
            <Button size="small" variant="contained" onClick={() => setAnchor(null)}>Done</Button>
          </Stack>
        </Box>
      </Popover>
    </>
  );
}
