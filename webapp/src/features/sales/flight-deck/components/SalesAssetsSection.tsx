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

import { Alert, Box, Button, Skeleton, Typography } from "@wso2/oxygen-ui";
import { FolderIcon } from "@wso2/oxygen-ui-icons-react";
import { QuickTile, SectionTitle } from "../flight/kit";
import { useSalesAssets } from "../api/useFlightDeckPages";
import { flightDeckPagePath } from "../flightDeckPaths";

const TINTS = ["#C026D3", "#14B8A6", "#0EA5E9", "#F43F5E", "#6366F1", "#8B5CF6", "#F59E0B", "#0284C7"];

export default function SalesAssetsSection() {
  const { assets, isError, refetch } = useSalesAssets();
  return (
    <Box component="section" aria-labelledby="lib-assets" sx={{ mb: 5 }}>
      <SectionTitle id="lib-assets" title="Browse by sales assets" />
      {isError ? (
        <Alert severity="warning" action={<Button color="inherit" size="small" onClick={() => void refetch()}>Retry</Button>}>Couldn&apos;t load the sales assets.</Alert>
      ) : !assets ? (
        <Box aria-busy="true" aria-label="Loading sales assets" sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", sm: "repeat(3, minmax(0, 1fr))", lg: "repeat(4, minmax(0, 1fr))" }, gap: 1.75 }}>
          {[0, 1, 2, 3].map((k) => <Skeleton key={k} variant="rectangular" height={76} sx={{ borderRadius: "18px" }} />)}
        </Box>
      ) : assets.length === 0 ? (
        <Typography variant="body2" color="text.secondary">No sales assets found in Flight Deck&apos;s navigation.</Typography>
      ) : (
        <Box role="list" aria-label="Sales assets" sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", sm: "repeat(3, minmax(0, 1fr))", lg: "repeat(4, minmax(0, 1fr))" }, gap: 1.75 }}>
          {assets.map((a, n) => (
            <Box key={a.routeId} role="listitem" sx={{ height: "100%" }}>
              <QuickTile row index={n} label={a.menuItem} icon={FolderIcon} tint={TINTS[n % TINTS.length]} to={flightDeckPagePath(a.path)} />
            </Box>
          ))}
        </Box>
      )}
    </Box>
  );
}
