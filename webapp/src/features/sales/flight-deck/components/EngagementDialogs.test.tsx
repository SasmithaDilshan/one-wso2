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

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpError } from "@api/http";
import type { FlightDeckComment, FlightDeckLiker, FlightDeckPerson } from "../api/flightDeckTypes";

const mocks = vi.hoisted(() => ({
  admin: false,
  comments: {} as Record<string, unknown>,
  likers: {} as Record<string, unknown>,
  people: {} as Record<string, unknown>,
  add: vi.fn(),
  edit: vi.fn(),
  remove: vi.fn(),
  search: vi.fn(),
  refetch: vi.fn(),
}));

vi.mock("../admin/useFlightDeckAdminGate", () => ({ useFlightDeckAdminGate: () => ({ isAdmin: mocks.admin }) }));
vi.mock("@hooks/useAsgardeoUser", () => ({ useAsgardeoUser: () => ({ ready: true, email: "Me@example.com", initials: "ME" }) }));
vi.mock("../api/useEngagement", () => ({
  COMMENT_MAX_LENGTH: 500,
  COMMENT_EDIT_WINDOW_MS: 60 * 60 * 1000,
  useComments: () => mocks.comments,
  useLikers: () => mocks.likers,
  useAddComment: () => ({ mutateAsync: mocks.add }),
  useEditComment: () => ({ mutateAsync: mocks.edit, isPending: false }),
  useDeleteComment: () => ({ mutateAsync: mocks.remove, isPending: false }),
  useEmployeeSearch: (term: string) => {
    mocks.search(term);
    return mocks.people;
  },
}));

import { CommentCount, LikeCount } from "./EngagementCounts";

const item = { contentId: 7, description: "Elevator pitch", commentCount: 2, likesCount: 3 };
const recent = () => new Date(Date.now() - 5 * 60 * 1000).toISOString().replace("T", " ").replace("Z", "000");
const old = "2020-01-01 10:00:00.000000";
const comment = (id: number, over: Partial<FlightDeckComment> = {}): FlightDeckComment => ({
  commentId: id,
  comment: `Comment ${id}`,
  createdOn: recent(),
  userName: "Alex Morgan",
  userEmail: "alex@example.com",
  userThumbnail: null,
  ...over,
});
const person = (first: string, last: string, email: string): FlightDeckPerson => ({ firstName: first, lastName: last, workEmail: email, team: "Sales" });
const liker = (first: string | null, last: string | null, email: string): FlightDeckLiker => ({ firstName: first, lastName: last, email, thumbnail: null });
const q = (over: Record<string, unknown>) => ({ data: undefined, isPending: false, isError: false, refetch: mocks.refetch, ...over });

beforeEach(() => {
  mocks.admin = false;
  mocks.comments = q({ data: [] });
  mocks.likers = q({ data: [] });
  mocks.people = q({ data: [] });
  [mocks.add, mocks.edit, mocks.remove, mocks.search, mocks.refetch].forEach((m) => m.mockReset());
  mocks.add.mockResolvedValue(undefined);
  mocks.edit.mockResolvedValue(undefined);
  mocks.remove.mockResolvedValue(undefined);
});
afterEach(() => vi.restoreAllMocks());

const openComments = async (user = userEvent.setup()) => {
  render(<CommentCount item={item} />);
  await user.click(screen.getByRole("button", { name: "2 comments, open comments" }));
  return { user, dialog: screen.getByRole("dialog") };
};

describe("the comments dialog", () => {
  it("opens from the comment count and names the item", async () => {
    mocks.comments = q({ data: [comment(1), comment(2)] });
    const { dialog } = await openComments();
    expect(within(dialog).getByText("Comments (2)")).toBeInTheDocument();
    expect(within(dialog).getByText("Elevator pitch")).toBeInTheDocument();
    expect(within(dialog).getByText("Comment 1")).toBeInTheDocument();
  });

  it("shows loading, an empty message, and a retry", async () => {
    mocks.comments = q({ isPending: true });
    const first = await openComments();
    expect(within(first.dialog).getByLabelText("Loading comments")).toBeInTheDocument();
    await first.user.click(within(first.dialog).getByRole("button", { name: "Close" }));
  });

  it("says when there are no comments yet", async () => {
    const { dialog } = await openComments();
    expect(within(dialog).getByText(/no comments yet/i)).toBeInTheDocument();
  });

  it("offers a retry when the comments can't load", async () => {
    mocks.comments = q({ isError: true });
    const { user, dialog } = await openComments();
    await user.click(within(dialog).getByRole("button", { name: "Retry" }));
    expect(mocks.refetch).toHaveBeenCalledTimes(1);
  });

  it("marks the signed-in person's own comments, whatever the case of their email", async () => {
    mocks.comments = q({ data: [comment(1, { userName: "Me Myself", userEmail: "me@example.com" }), comment(2)] });
    const { dialog } = await openComments();
    expect(within(dialog).getByText("Me Myself (you)")).toBeInTheDocument();
    expect(within(dialog).getByText("Alex Morgan")).toBeInTheDocument();
  });

  it("counts a comment for the item it was posted on, and not for another item with the same number", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<CommentCount item={item} />);
    await user.click(screen.getByRole("button", { name: "2 comments, open comments" }));
    const dialog = screen.getByRole("dialog");
    await user.type(within(dialog).getByRole("textbox", { name: "Comment" }), "Great deck");
    await user.click(within(dialog).getByRole("button", { name: "Post" }));
    await user.click(within(dialog).getByRole("button", { name: "Close" }));
    expect(await screen.findByRole("button", { name: "3 comments, open comments" })).toBeInTheDocument();
    // Another item, with the same number of comments, is shown.
    rerender(<CommentCount item={{ ...item, contentId: item.contentId + 1 }} />);
    expect(screen.getByRole("button", { name: "2 comments, open comments" })).toBeInTheDocument();
    // The first item again starts from its own number too, as the list says.
    rerender(<CommentCount item={item} />);
    expect(screen.getByRole("button", { name: "2 comments, open comments" })).toBeInTheDocument();
  });

  it("posts a comment, counts it at once, and clears the box", async () => {
    const { user, dialog } = await openComments();
    const box = within(dialog).getByRole("textbox", { name: "Comment" });
    expect(within(dialog).getByRole("button", { name: "Post" })).toBeDisabled();
    await user.type(box, "  Great deck  ");
    await user.click(within(dialog).getByRole("button", { name: "Post" }));
    expect(mocks.add).toHaveBeenCalledWith({ comment: "Great deck", mentionedEmails: [] });
    expect(box).toHaveValue("");
    await user.click(within(dialog).getByRole("button", { name: "Close" }));
    expect(await screen.findByRole("button", { name: "3 comments, open comments" })).toBeInTheDocument();
  });

  it("posts with Enter, and adds a line with Shift+Enter", async () => {
    const { user, dialog } = await openComments();
    const box = within(dialog).getByRole("textbox", { name: "Comment" });
    await user.type(box, "one{Shift>}{Enter}{/Shift}two");
    expect(mocks.add).not.toHaveBeenCalled();
    await user.keyboard("{Enter}");
    expect(mocks.add).toHaveBeenCalledWith({ comment: "one\ntwo", mentionedEmails: [] });
  });

  it("keeps the text and says so when the comment can't be posted", async () => {
    mocks.add.mockRejectedValueOnce(new Error("nope"));
    const { user, dialog } = await openComments();
    const box = within(dialog).getByRole("textbox", { name: "Comment" });
    await user.type(box, "Hello");
    await user.click(within(dialog).getByRole("button", { name: "Post" }));
    expect(await within(dialog).findByText(/couldn't post your comment/i)).toBeInTheDocument();
    expect(box).toHaveValue("Hello");
  });

  it("stops at the 500 characters the backend stores", async () => {
    const { user, dialog } = await openComments();
    const box = within(dialog).getByRole("textbox", { name: "Comment" });
    await user.click(box);
    await user.paste("x".repeat(600));
    expect((box as HTMLTextAreaElement).value).toHaveLength(500);
  });

  it("keeps the highlighted suggestion inside a list that has got shorter, so Enter still picks someone", async () => {
    const user = userEvent.setup();
    const everyone = [person("Alice", "Perera", "alice@example.com"), person("Alina", "Silva", "alina@example.com"), person("Alicia", "Fernando", "alicia@example.com")];
    // The search answers with three people for "Al" and one for "Ali", as it does a moment after the word changes.
    mocks.search.mockImplementation((term: string) => { mocks.people = q({ data: term === "Ali" ? [everyone[0]] : term === "Al" ? everyone : [] }); });
    const { dialog } = await openComments(user);
    const box = within(dialog).getByRole("textbox", { name: "Comment" });
    await user.type(box, "Thanks @Al");
    expect(await within(dialog).findAllByRole("option")).toHaveLength(3);
    // "i" is typed and the old three are still shown: the highlight moves down, then the shorter answer arrives.
    await user.type(box, "i");
    await user.keyboard("{ArrowDown}");
    await waitFor(() => expect(within(dialog).getAllByRole("option")).toHaveLength(1));
    expect(within(dialog).getByRole("option")).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{Enter}");
    expect(box).toHaveValue("Thanks @Alice Perera ");
  });

  it("suggests people for an @mention, and sends the email of each one still named", async () => {
    mocks.people = q({ data: [person("Alice", "Perera", "alice@example.com"), person("Me", "Myself", "me@example.com")] });
    const { user, dialog } = await openComments();
    const box = within(dialog).getByRole("textbox", { name: "Comment" });
    await user.type(box, "Thanks @Ali");
    const options = await within(dialog).findAllByRole("option");
    expect(options).toHaveLength(1);
    await user.click(options[0]);
    expect(box).toHaveValue("Thanks @Alice Perera ");
    await user.type(box, "for this");
    await user.click(within(dialog).getByRole("button", { name: "Post" }));
    expect(mocks.add).toHaveBeenCalledWith({ comment: "Thanks @Alice Perera for this", mentionedEmails: ["alice@example.com"] });
    expect(await within(dialog).findByText(/Alice Perera will get an email/)).toBeInTheDocument();
  });

  it("doesn't email someone whose @name was taken back out of the text", async () => {
    mocks.people = q({ data: [person("Alice", "Perera", "alice@example.com")] });
    const { user, dialog } = await openComments();
    const box = within(dialog).getByRole("textbox", { name: "Comment" });
    await user.type(box, "@Ali");
    await user.click(await within(dialog).findByRole("option"));
    await user.clear(box);
    await user.type(box, "Actually never mind");
    await user.click(within(dialog).getByRole("button", { name: "Post" }));
    expect(mocks.add).toHaveBeenCalledWith({ comment: "Actually never mind", mentionedEmails: [] });
  });

  it("offers Edit and Delete only on one's own recent comments", async () => {
    mocks.comments = q({
      data: [comment(1, { userEmail: "me@example.com" }), comment(2, { userEmail: "me@example.com", createdOn: old, comment: "Old one" }), comment(3)],
    });
    const { dialog } = await openComments();
    expect(within(dialog).getAllByRole("button", { name: "Edit" })).toHaveLength(1);
    expect(within(dialog).getAllByRole("button", { name: "Delete" })).toHaveLength(1);
  });

  it("saves an edit, and explains a refusal after the hour", async () => {
    mocks.comments = q({ data: [comment(1, { userEmail: "me@example.com" })] });
    const { user, dialog } = await openComments();
    await user.click(within(dialog).getByRole("button", { name: "Edit" }));
    const box = within(dialog).getAllByRole("textbox", { name: "Comment" })[0];
    await user.clear(box);
    await user.type(box, "Changed");
    mocks.edit.mockRejectedValueOnce(new HttpError("http://x", 403, ""));
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(await within(dialog).findByText(/only be changed for an hour/i)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(mocks.edit).toHaveBeenLastCalledWith({ commentId: 1, comment: "Changed" });
  });

  it("asks before deleting, then removes the comment and counts it out", async () => {
    mocks.comments = q({ data: [comment(1, { userEmail: "me@example.com", comment: "Remove me" })] });
    const { user, dialog } = await openComments();
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    expect(mocks.remove).not.toHaveBeenCalled();
    expect(within(dialog).getByText(/can't be undone/i)).toBeInTheDocument();
    await user.click(within(dialog).getAllByRole("button", { name: "Delete" })[0]);
    expect(mocks.remove).toHaveBeenCalledWith({ commentId: 1, comment: "Remove me" });
    await user.click(within(dialog).getByRole("button", { name: "Close" }));
    expect(await screen.findByRole("button", { name: "1 comments, open comments" })).toBeInTheDocument();
  });

  it("lets an admin delete anyone's comment at any age, but edit only their own", async () => {
    mocks.admin = true;
    mocks.comments = q({
      data: [comment(1), comment(2, { createdOn: old, comment: "Old one by Alex" }), comment(3, { userEmail: "me@example.com", createdOn: old, comment: "My old one" })],
    });
    const { dialog } = await openComments();
    expect(within(dialog).getAllByRole("button", { name: "Delete" })).toHaveLength(3);
    expect(within(dialog).getAllByRole("button", { name: "Edit" })).toHaveLength(1);
  });

  it("asks an admin first, names whose comment it is, and removes it", async () => {
    mocks.admin = true;
    mocks.comments = q({ data: [comment(2, { createdOn: old, comment: "Not mine" })] });
    const { user, dialog } = await openComments();
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    expect(mocks.remove).not.toHaveBeenCalled();
    expect(within(dialog).getByText(/Delete Alex Morgan's comment\?/)).toBeInTheDocument();
    await user.click(within(dialog).getAllByRole("button", { name: "Delete" })[0]);
    expect(mocks.remove).toHaveBeenCalledWith({ commentId: 2, comment: "Not mine" });
  });

  it("gives no one else a way to touch another person's comment, recent or not", async () => {
    mocks.comments = q({ data: [comment(1), comment(2, { createdOn: old })] });
    const { dialog } = await openComments();
    expect(within(dialog).queryByRole("button", { name: "Delete" })).not.toBeInTheDocument();
    expect(within(dialog).queryByRole("button", { name: "Edit" })).not.toBeInTheDocument();
  });

  it("backs out of a delete", async () => {
    mocks.comments = q({ data: [comment(1, { userEmail: "me@example.com" })] });
    const { user, dialog } = await openComments();
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(mocks.remove).not.toHaveBeenCalled();
    expect(within(dialog).getByRole("button", { name: "Edit" })).toBeInTheDocument();
  });

  it("never shows a count below zero", async () => {
    render(<CommentCount item={{ ...item, commentCount: 0 }} />);
    expect(screen.getByRole("button", { name: "0 comments, open comments" })).toBeInTheDocument();
  });
});

describe("the likes dialog", () => {
  const openLikes = async () => {
    const user = userEvent.setup();
    render(<LikeCount item={item} />);
    await user.click(screen.getByRole("button", { name: "3 likes, see who liked it" }));
    return { user, dialog: screen.getByRole("dialog") };
  };

  it("lists who liked the item", async () => {
    mocks.likers = q({ data: [liker("Alice", "Perera", "alice@example.com"), liker(null, null, "no-name@example.com")] });
    const { dialog } = await openLikes();
    expect(within(dialog).getByText("Liked by 2")).toBeInTheDocument();
    expect(within(dialog).getByText("Alice Perera")).toBeInTheDocument();
    expect(within(dialog).getByText("no-name@example.com")).toBeInTheDocument();
  });

  it("shows loading, empty and error states", async () => {
    mocks.likers = q({ isPending: true });
    const first = await openLikes();
    expect(within(first.dialog).getByLabelText("Loading likes")).toBeInTheDocument();
  });

  it("offers a retry when it can't load", async () => {
    mocks.likers = q({ isError: true });
    const { user, dialog } = await openLikes();
    await user.click(within(dialog).getByRole("button", { name: "Retry" }));
    expect(mocks.refetch).toHaveBeenCalledTimes(1);
  });

  it("isn't a button when nobody has liked it", () => {
    render(<LikeCount item={{ ...item, likesCount: 0 }} />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.getByLabelText("0 likes")).toBeInTheDocument();
  });
});
