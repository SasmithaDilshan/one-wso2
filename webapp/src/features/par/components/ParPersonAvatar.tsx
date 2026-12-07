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

import { useState, type ReactNode } from "react";
import { Avatar, Box, type SxProps, type Theme } from "@wso2/oxygen-ui";

// A person's photo in PAR, over their initials (`children`). The initials show until the photo has loaded,
// and stay when there's none, it fails, or it never comes; Avatar's own `src` would leave an empty circle
// while a photo loads. The name is always beside it, so screen readers skip it.
export default function ParPersonAvatar({
  src,
  variant,
  sx,
  className,
  children,
}: {
  src: string | undefined;
  variant?: "circular" | "rounded" | "square";
  sx?: SxProps<Theme>;
  /** A Chip's `avatar` sizes it through the class it adds. */
  className?: string;
  children: ReactNode;
}) {
  return (
    <Avatar aria-hidden className={className} variant={variant} sx={sx}>
      {children}
      <ParPersonPhoto src={src} />
    </Avatar>
  );
}

// The photo alone, laid over whatever avatar it's put in (which must clip and be positioned, as Avatar is),
// for an avatar that comes with its own component, such as a ComplexSelect item's. It's a plain lazy image,
// so a long list only fetches the ones in view, and `no-referrer` because the photos are Google-hosted and
// can refuse a request that names the page.
export function ParPersonPhoto({ src }: { src: string | undefined }) {
  // Each address gets its own attempt, so one that failed before is tried again when it comes back.
  return src ? <Photo key={src} src={src} /> : null;
}

function Photo({ src }: { src: string }) {
  const [state, setState] = useState<"loading" | "loaded" | "failed">("loading");
  if (state === "failed") return null;
  return (
    <Box
      component="img"
      src={src}
      alt=""
      referrerPolicy="no-referrer"
      loading="lazy"
      onLoad={() => setState("loaded")}
      onError={() => setState("failed")}
      sx={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        objectFit: "cover",
        opacity: state === "loaded" ? 1 : 0,
        transition: "opacity 150ms",
      }}
    />
  );
}
