import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ScrollToTop from "./ScrollToTop";

const scrollTo = vi.fn();
const setScroll = (y: number) => {
  Object.defineProperty(window, "scrollY", { configurable: true, value: y });
  act(() => void fireEvent.scroll(window));
};

afterEach(() => {
  setScroll(0);
  scrollTo.mockReset();
});

describe("the scroll to top button", () => {
  it("is not there at the top of the page, and shows once the page is scrolled down", () => {
    render(<ScrollToTop />);
    expect(screen.queryByRole("button", { name: "Scroll to top" })).not.toBeInTheDocument();
    setScroll(50);
    expect(screen.queryByRole("button", { name: "Scroll to top" })).not.toBeInTheDocument();
    setScroll(300);
    expect(screen.getByRole("button", { name: "Scroll to top" })).toBeInTheDocument();
    setScroll(0);
    expect(screen.queryByRole("button", { name: "Scroll to top" })).not.toBeInTheDocument();
  });

  it("takes the page back to the top when pressed", async () => {
    window.scrollTo = scrollTo as unknown as typeof window.scrollTo;
    render(<ScrollToTop />);
    setScroll(500);
    await userEvent.setup().click(screen.getByRole("button", { name: "Scroll to top" }));
    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ top: 0 }));
  });
});
