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

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import NoveraChatWindow from "./NoveraChatWindow";

// Novera's availability and answers, set per test.
const novera = vi.hoisted(() => ({
  available: true,
  checking: false,
  ask: vi.fn(),
}));
vi.mock("./api/useNovera", () => ({
  useNoveraAvailability: () => ({ available: novera.available, checking: novera.checking }),
  useNoveraChat: () => ({ mutateAsync: novera.ask }),
}));

function Where() {
  return <span data-testid="where">{useLocation().pathname}</span>;
}

function renderChat(initial?: { question: string; nonce: number }) {
  const view = (init?: { question: string; nonce: number }) => (
    <MemoryRouter initialEntries={["/novera"]}>
      <Routes>
        <Route path="*" element={<><NoveraChatWindow open onClose={vi.fn()} initial={init} /><Where /></>} />
      </Routes>
    </MemoryRouter>
  );
  const result = render(view(initial));
  return { ...result, rerenderWith: (init?: { question: string; nonce: number }) => result.rerender(view(init)) };
}

// Wide screens show history beside the chat; jsdom has no matchMedia of its own.
const setWide = (matches: boolean) => {
  // Only the width query follows `matches`: "(pointer: coarse)" would make it a touch screen.
  window.matchMedia = ((media: string) => ({
    matches: matches && media.includes("width"),
    media,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
};

const composer = () => screen.getByRole("textbox", { name: "Message Novera" });

beforeEach(() => {
  localStorage.clear();
  novera.available = true;
  novera.checking = false;
  novera.ask.mockReset();
});
afterEach(() => {
  delete (window as { matchMedia?: unknown }).matchMedia;
});

describe("NoveraChatWindow: a conversation", () => {
  it("asks, shows the answer, and sends follow-ups in the same session", async () => {
    novera.ask
      .mockResolvedValueOnce({ answer: "First answer.", sessionId: "s1", outOfScope: false })
      .mockResolvedValueOnce({ answer: "Second answer.", outOfScope: false });
    renderChat();
    const user = userEvent.setup();
    await user.type(composer(), "First question{Enter}");
    expect(await screen.findByText("First answer.")).toBeInTheDocument();
    expect(novera.ask).toHaveBeenLastCalledWith({ question: "First question", sessionId: undefined });
    expect(screen.getByText("First question", { selector: "#novera-chat-title" })).toBeInTheDocument();

    await user.type(composer(), "Second question{Enter}");
    expect(await screen.findByText("Second answer.")).toBeInTheDocument();
    // The follow-up carries Novera's session; an answer without one keeps it.
    expect(novera.ask).toHaveBeenLastCalledWith({ question: "Second question", sessionId: "s1" });
  });

  it("a failed request shows its error in the chat", async () => {
    novera.ask.mockRejectedValueOnce(new Error("Novera is down"));
    renderChat();
    await userEvent.setup().type(composer(), "Question{Enter}");
    expect(await screen.findByText(/Novera is down|went wrong|try again/i)).toBeInTheDocument();
  });

  it("an empty draft, or a second question while one is on its way, sends nothing", async () => {
    novera.ask.mockReturnValue(new Promise(() => {}));
    renderChat();
    const user = userEvent.setup();
    await user.type(composer(), "   {Enter}");
    expect(novera.ask).not.toHaveBeenCalled();
    await user.type(composer(), "One{Enter}");
    await user.type(composer(), "Two{Enter}");
    expect(novera.ask).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Thinking…")).toBeInTheDocument();
  });

  it("a starter question starts a chat", async () => {
    novera.ask.mockResolvedValueOnce({ answer: "Here's how.", outOfScope: false });
    renderChat();
    await userEvent.setup().click(screen.getByRole("button", { name: /apply for a loan/ }));
    expect(await screen.findByText("Here's how.")).toBeInTheDocument();
  });

  it("a link in an answer opens that One WSO2 page", async () => {
    novera.ask.mockResolvedValueOnce({ answer: "Open [Leave](/me/leave).", outOfScope: false });
    renderChat();
    const user = userEvent.setup();
    await user.type(composer(), "Leave?{Enter}");
    await user.click(await screen.findByRole("button", { name: "Leave" }));
    expect(screen.getByTestId("where")).toHaveTextContent("/me/leave");
  });
});

describe("NoveraChatWindow: a question from the search", () => {
  it("waits while Novera's availability is being checked, then asks it", async () => {
    novera.checking = true;
    novera.available = false;
    novera.ask.mockResolvedValue({ answer: "Answered.", outOfScope: false });
    const { rerenderWith } = renderChat({ question: "From the search", nonce: 1 });
    expect(novera.ask).not.toHaveBeenCalled();
    novera.checking = false;
    novera.available = true;
    rerenderWith({ question: "From the search", nonce: 1 });
    expect(await screen.findByText("Answered.")).toBeInTheDocument();
    expect(novera.ask).toHaveBeenCalledWith({ question: "From the search", sessionId: undefined });
  });

  it("a question over the length limit waits in the composer instead of being sent", () => {
    renderChat({ question: "x".repeat(2100), nonce: 1 });
    expect(composer()).toHaveValue("x".repeat(2100));
    expect(novera.ask).not.toHaveBeenCalled();
    expect(screen.getByText(/too long to send/)).toBeInTheDocument();
  });

  it("when Novera isn't available, leaves the question in the composer", () => {
    novera.available = false;
    renderChat({ question: "From the search", nonce: 1 });
    expect(composer()).toHaveValue("From the search");
    expect(novera.ask).not.toHaveBeenCalled();
  });
});

describe("NoveraChatWindow: history", () => {
  it("wide screens: hide and show it again; pick a chat; delete the open one", async () => {
    setWide(true);
    // History is per account; with no account known yet it starts from memory,
    // so the chats are made here.
    novera.ask.mockResolvedValue({ answer: "ok", outOfScope: false });
    renderChat();
    const user = userEvent.setup();
    await user.type(composer(), "Leave question{Enter}");
    await screen.findByText("ok");
    await user.click(within(screen.getByRole("navigation", { name: "Chat history" })).getByRole("button", { name: "New chat" }));
    expect(screen.getByText("New chat", { selector: "#novera-chat-title" })).toBeInTheDocument();

    const nav = screen.getByRole("navigation", { name: "Chat history" });
    await user.click(within(nav).getByRole("button", { name: "Leave question" }));
    expect(screen.getByText("Leave question", { selector: "#novera-chat-title" })).toBeInTheDocument();

    await user.click(within(nav).getByRole("button", { name: "Delete chat: Leave question" }));
    expect(screen.getByText("New chat", { selector: "#novera-chat-title" })).toBeInTheDocument();
    expect(within(nav).getByText("Your chats will appear here.")).toBeInTheDocument();

    await user.click(within(nav).getByRole("button", { name: "Hide chat history" }));
    await user.click(screen.getByRole("button", { name: "Show chat history" }));
    expect(screen.getByRole("navigation", { name: "Chat history" })).toBeInTheDocument();
  });

  it("small screens: history opens over the chat, and hides again", async () => {
    setWide(false);
    renderChat();
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Show chat history" }));
    const nav = screen.getByRole("navigation", { name: "Chat history" });
    await user.click(within(nav).getByRole("button", { name: "Hide chat history" }));
    expect(screen.queryByRole("navigation", { name: "Chat history" })).not.toBeInTheDocument();
  });

  it("deleting another chat keeps the open one", async () => {
    setWide(true);
    novera.ask.mockResolvedValue({ answer: "ok", outOfScope: false });
    renderChat();
    const user = userEvent.setup();
    await user.type(composer(), "First{Enter}");
    await screen.findByText("ok");
    await user.click(within(screen.getByRole("navigation", { name: "Chat history" })).getByRole("button", { name: "New chat" }));
    await user.type(composer(), "Second{Enter}");
    await waitFor(() => expect(screen.getAllByText("ok")).toHaveLength(1));
    const nav = screen.getByRole("navigation", { name: "Chat history" });
    await user.click(within(nav).getByRole("button", { name: "Delete chat: First" }));
    expect(screen.getByText("Second", { selector: "#novera-chat-title" })).toBeInTheDocument();
  });
});

describe("NoveraChatWindow: close button", () => {
  it("shows its tooltip again on hover after the opening hint", async () => {
    renderChat();
    const user = userEvent.setup();
    // While its tooltip shows, MUI names the button after the tooltip, so find it by its own label.
    const close = document.querySelector<HTMLElement>('[aria-label="Close Novera and go back to One WSO2"]')!;
    // The opening hint is showing; leaving and coming back keeps the tooltip working.
    await user.unhover(close);
    await user.hover(close);
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Close Novera");
  });
});
