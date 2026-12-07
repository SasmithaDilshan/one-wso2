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

import { Link } from "react-router";
import { Alert, Box, Button, Card, CardActionArea, Skeleton, Stack, Typography } from "@wso2/oxygen-ui";
import { LayersIcon } from "@wso2/oxygen-ui-icons-react";
import { FlightScene, type Accent, type Scene } from "../flight/art";
import { SectionTitle } from "../flight/kit";
import { riseIn } from "../flight/motion";
import { useOpenContent } from "../api/useContentActions";
import { useProducts } from "../api/useFlightDeckPages";
import { flightDeckPagePath } from "../flightDeckPaths";

const LOOKS: { scene: Scene; accent: Accent }[] = [
  { scene: "launch", accent: "orange" },
  { scene: "hud", accent: "indigo" },
  { scene: "break", accent: "teal" },
  { scene: "deck", accent: "sky" },
  { scene: "radar", accent: "violet" },
];

export default function ProductsSection() {
  const { products, isError, refetch } = useProducts();
  const openLink = useOpenContent("library");
  return (
    <Box component="section" aria-labelledby="lib-products" sx={{ mb: 5 }}>
      <SectionTitle id="lib-products" title="Products" sub="Everything for one product, with its Sales Journey" />
      {isError ? (
        <Alert severity="warning" action={<Button color="inherit" size="small" onClick={() => void refetch()}>Retry</Button>}>Couldn&apos;t load the products.</Alert>
      ) : !products ? (
        <Box aria-busy="true" aria-label="Loading products" sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", md: "repeat(3, minmax(0, 1fr))", lg: "repeat(5, minmax(0, 1fr))" }, gap: 2 }}>
          {[0, 1, 2, 3, 4].map((k) => <Skeleton key={k} variant="rectangular" height={210} sx={{ borderRadius: "20px" }} />)}
        </Box>
      ) : products.length === 0 ? (
        <Typography variant="body2" color="text.secondary">No products found under Flight Deck&apos;s Products page.</Typography>
      ) : (
        <Box role="list" aria-label="Products" sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", md: "repeat(3, minmax(0, 1fr))", lg: "repeat(5, minmax(0, 1fr))" }, gap: 2 }}>
          {products.map((p, n) => {
            const look = LOOKS[n % LOOKS.length];
            const body = (
              <>
                <Box sx={{ position: "relative", height: 150 }}>
                  <FlightScene scene={look.scene} accent={look.accent} pick={p.key} />
                </Box>
                <Stack direction="row" spacing={1.25} sx={{ p: 1.75, alignItems: "center" }}>
                  <Box sx={{ width: 36, height: 36, borderRadius: "10px", display: "grid", placeItems: "center", color: "light-dark(#B45309, #FFB547)", bgcolor: "action.hover", flexShrink: 0 }}>
                    <LayersIcon size={18} aria-hidden />
                  </Box>
                  <Typography sx={{ fontWeight: 700, fontSize: 15, lineHeight: 1.2, overflowWrap: "anywhere" }}>{p.label}</Typography>
                </Stack>
              </>
            );
            return (
              <Box key={p.key} role="listitem">
                <Card variant="outlined" sx={{ height: "100%", borderRadius: "20px", overflow: "hidden", transition: "transform 200ms ease, box-shadow 200ms ease", "&:hover": { transform: "translateY(-4px)", boxShadow: "0 22px 40px -24px rgba(13,26,51,.55)" }, ...riseIn(n) }}>
                  {p.kind === "page" ? (
                    <CardActionArea component={Link} to={flightDeckPagePath(p.path)} aria-label={p.label} sx={{ height: "100%" }}>{body}</CardActionArea>
                  ) : (
                    <CardActionArea onClick={() => openLink(p.content)} aria-label={`${p.label} (opens in a new tab)`} sx={{ height: "100%" }}>{body}</CardActionArea>
                  )}
                </Card>
              </Box>
            );
          })}
        </Box>
      )}
    </Box>
  );
}
