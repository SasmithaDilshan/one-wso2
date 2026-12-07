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

import { useCallback, useEffect, useRef, useState } from "react";
import { Box, Fab, Tooltip } from "@wso2/oxygen-ui";
import { ArrowUpIcon } from "@wso2/oxygen-ui-icons-react";

const SHOW_AFTER_PX = 100;

function scrollParentOf(el: HTMLElement | null): HTMLElement | null {
  for (let node = el?.parentElement ?? null; node && node !== document.body && node !== document.documentElement; node = node.parentElement) {
    const { overflowY } = window.getComputedStyle(node);
    if ((overflowY === "auto" || overflowY === "scroll" || overflowY === "overlay") && node.scrollHeight > node.clientHeight) return node;
  }
  return null;
}

export default function ScrollToTop() {
  const anchor = useRef<HTMLSpanElement>(null);
  const [visible, setVisible] = useState(false);

  const offset = useCallback(() => {
    const parent = scrollParentOf(anchor.current);
    return parent ? parent.scrollTop : window.scrollY;
  }, []);

  useEffect(() => {
    const update = () => setVisible(offset() > SHOW_AFTER_PX);
    update();
    // Scroll events do not bubble, so listening while they go down (capture) hears the content area as well as the window.
    window.addEventListener("scroll", update, true);
    return () => window.removeEventListener("scroll", update, true);
  }, [offset]);

  const goTop = () => {
    const behavior: ScrollBehavior = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
    const parent = scrollParentOf(anchor.current);
    if (parent) parent.scrollTo({ top: 0, behavior });
    else window.scrollTo({ top: 0, behavior });
  };

  return (
    <>
      <Box component="span" ref={anchor} aria-hidden sx={{ position: "absolute", width: 0, height: 0 }} />
      {visible && (
        <Tooltip title="Back to the top" placement="left">
          <Fab size="small" color="primary" data-export-hide aria-label="Scroll to top" onClick={goTop} sx={{ position: "fixed", right: 24, bottom: 56, zIndex: (theme) => theme.zIndex.speedDial }}>
            <ArrowUpIcon size={18} />
          </Fab>
        </Tooltip>
      )}
    </>
  );
}
