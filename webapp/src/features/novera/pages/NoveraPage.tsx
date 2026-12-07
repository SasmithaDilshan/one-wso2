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

import { useEffect, useRef, useState, type JSX } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import { useDocumentTitle } from "@hooks/useDocumentTitle";
import NoveraChatWindow from "../NoveraChatWindow";

/** The URL query parameter holding the open chat: /novera?chat=<id>. */
const CHAT_PARAM = "chat";

/**
 * Router state for /novera: the question the search hands to Novera.
 *
 * Only router state, never the URL. A question in the URL (?q=…) would be sent
 * the moment any link to it is opened (from an email, Slack or a document),
 * with the reader's token and stored as their own message: an outsider could
 * choose a prompt that runs as someone else. Router state is set only by
 * navigation inside One WSO2 (the search), which no outside link can do; a
 * ?q= in the URL is ignored.
 */
export interface NoveraPageState {
  q?: string;
}

/**
 * Novera full screen (/novera): the chat covers the whole window; closing it
 * (✕ or Esc) goes back to where you were. Reached from the Novera button in the
 * top bar, or from the search, which hands over its question in router state
 * (see NoveraPageState); that question is asked in a new chat, once.
 */
export default function NoveraPage(): JSX.Element {
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  useDocumentTitle("Novera");
  const state = location.state as NoveraPageState | null;
  const q = typeof state?.q === "string" ? state.q.trim() : "";
  const [initial, setInitial] = useState<{ question: string; nonce: number } | undefined>();
  const [seenKey, setSeenKey] = useState<string | null>(null);

  // A question arrives with one navigation (one location key) and is asked once
  // (set while rendering, as React recommends for state that follows a prop).
  if (q && seenKey !== location.key) {
    setSeenKey(location.key);
    setInitial((prev) => ({ question: q, nonce: (prev?.nonce ?? 0) + 1 }));
  }

  // The open chat is in the URL (?chat=<id>), so Back from a page an answer
  // linked to, a reload, or a bookmark returns to it. Changing chats replaces
  // the entry rather than adding one. The ref holds the chat last asked for, so
  // dropping the question below (which also replaces the entry, in the same
  // commit) keeps it.
  const urlChat = params.get(CHAT_PARAM);
  const wantedChat = useRef(urlChat);
  const pathWith = (chat: string | null) => ({
    pathname: location.pathname,
    search: chat ? `?${CHAT_PARAM}=${encodeURIComponent(chat)}` : "",
  });
  const changeChat = (id: string | null) => {
    wantedChat.current = id;
    navigate(pathWith(id), { replace: true, state: null });
  };

  // Then drop the question from the history entry, so a reload or Back does not
  // ask it again.
  useEffect(() => {
    if (q) navigate(pathWith(wantedChat.current), { replace: true, state: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs when a question arrives
  }, [q]);

  // Closing goes back to the One WSO2 page you came from, or to the One WSO2
  // home when Novera was opened directly (no page to go back to).
  //
  // Whether it was opened directly is read once, on the first render, before
  // the question is dropped from the entry: that replace gives the entry a new
  // location key without adding a page behind it, so checking the key at close
  // time would treat an entry opened directly as "came from a page", and
  // navigate(-1) would have nowhere to go, leaving Novera open.
  //
  // After a sign-in the entry isn't the first by key either: AuthGuard replaces
  // the sign-in callback ("/") with /novera, giving it a new key. React Router's
  // position in the browser history (`idx`, kept on a replace) is still 0 then,
  // and Back would lead into the sign-in provider's pages, so that counts as
  // opened directly too.
  const [openedDirectly] = useState(() => {
    const idx = (window.history.state as { idx?: unknown } | null)?.idx;
    return location.key === "default" || idx === 0;
  });
  const close = () => {
    if (openedDirectly) navigate("/");
    else navigate(-1);
  };

  return <NoveraChatWindow open initial={initial} onClose={close} chatId={urlChat} onChatChange={changeChat} />;
}
