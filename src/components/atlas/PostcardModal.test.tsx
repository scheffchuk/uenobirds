// @vitest-environment jsdom
import * as React from "react";
import { act } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createRoot, type Root } from "react-dom/client";
import { NextIntlClientProvider } from "next-intl";
import en from "../../../messages/en.json";
import { PostcardModal } from "./PostcardModal";

const backSpy = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ back: backSpy }),
  usePathname: () => "/en/atlas/anas-acuta",
}));

let roots: Array<{ root: Root; container: HTMLDivElement }> = [];

afterEach(() => {
  for (const { root, container } of roots) {
    act(() => root.unmount());
    container.remove();
  }
  roots = [];
  backSpy.mockReset();
});

function renderModal(onClose?: () => void) {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  roots.push({ root, container });

  act(() => {
    root.render(
      <NextIntlClientProvider locale="en" messages={en}>
        <PostcardModal onClose={onClose}>
          <div>Species postcard body</div>
        </PostcardModal>
      </NextIntlClientProvider>,
    );
  });

  return container;
}

describe("PostcardModal", () => {
  it("renders accessible dialog semantics, closes on Escape, and restores prior focus", () => {
    const trigger = document.createElement("button");
    document.body.append(trigger);
    trigger.focus();

    const container = renderModal();
    const dialog = container.querySelector("dialog");
    expect(dialog?.hasAttribute("open")).toBe(true);
    expect(dialog?.getAttribute("aria-modal")).toBe("true");
    expect(document.body.style.overflow).toBe("hidden");

    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
    expect(backSpy).toHaveBeenCalledTimes(1);

    const entry = roots.pop()!;
    act(() => entry.root.unmount());
    entry.container.remove();
    expect(document.activeElement).toBe(trigger);
    trigger.remove();
  });

  it("closes when clicking the backdrop or the mobile header close button", () => {
    const onClose = vi.fn();
    const container = renderModal(onClose);

    const backdrop = container.querySelector<HTMLElement>(
      '[data-testid="postcard-backdrop"]',
    )!;
    act(() => {
      backdrop.click();
    });
    expect(onClose).toHaveBeenCalledTimes(1);

    const closeBtn = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Close species postcard"]',
    );
    expect(closeBtn).not.toBeNull();
    // Hidden on desktop (md+) via its mobile-only sheet header container
    expect(closeBtn?.parentElement?.className).toContain("md:hidden");
    act(() => {
      closeBtn?.click();
    });
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("dismisses when dragged past threshold and ignores click after a cancelled short drag", () => {
    const onClose = vi.fn();
    const container = renderModal(onClose);
    const handle = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Drag down or press to close postcard"]',
    )!;

    // Short drag < 80px followed by synthetic click should NOT dismiss
    act(() => {
      handle.dispatchEvent(
        new MouseEvent("pointerdown", { clientY: 100, bubbles: true }),
      );
      handle.dispatchEvent(
        new MouseEvent("pointermove", { clientY: 140, bubbles: true }),
      );
      handle.dispatchEvent(
        new MouseEvent("pointerup", { clientY: 140, bubbles: true }),
      );
      handle.click();
    });
    expect(onClose).not.toHaveBeenCalled();

    // Drag >= 80px dismisses cleanly
    act(() => {
      handle.dispatchEvent(
        new MouseEvent("pointerdown", { clientY: 100, bubbles: true }),
      );
      handle.dispatchEvent(
        new MouseEvent("pointermove", { clientY: 200, bubbles: true }),
      );
      handle.dispatchEvent(
        new MouseEvent("pointerup", { clientY: 200, bubbles: true }),
      );
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("dismisses when swiping down on the sheet body at scrollTop 0 on mobile, but not when scrolled", () => {
    const matchMediaSpy = vi
      .spyOn(window, "matchMedia")
      .mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }));
    const onClose = vi.fn();
    const container = renderModal(onClose);
    const body = container.querySelector<HTMLElement>(
      ".postcard-modal-frame > div:last-child",
    )!;
    const frame = container.querySelector<HTMLElement>(".postcard-modal-frame")!;

    const touchEvent = (type: string, clientY: number, identifier = 1) => {
      const touch = { identifier, clientX: 180, clientY };
      const list = Object.assign([touch], {
        item: (i: number) => (i === 0 ? touch : null),
      });
      const evt = new Event(type, { bubbles: true, cancelable: true });
      Object.defineProperty(evt, "touches", {
        value: type === "touchend" ? { length: 0, item: () => null } : list,
      });
      Object.defineProperty(evt, "changedTouches", { value: list });
      return evt;
    };

    // When scrolled down, pulling down must yield to scrolling instead of dismissing
    Object.defineProperty(body, "scrollTop", { value: 120, configurable: true });
    act(() => {
      body.dispatchEvent(touchEvent("touchstart", 200));
      body.dispatchEvent(touchEvent("touchmove", 340));
      body.dispatchEvent(touchEvent("touchend", 340));
    });
    expect(onClose).not.toHaveBeenCalled();

    // At scrollTop 0, pulling down tracks 1:1 and dismisses past threshold
    Object.defineProperty(body, "scrollTop", { value: 0, configurable: true });
    act(() => {
      body.dispatchEvent(touchEvent("touchstart", 200));
      body.dispatchEvent(touchEvent("touchmove", 212));
      body.dispatchEvent(touchEvent("touchmove", 312));
    });
    expect(frame.style.transform).toBe("translateY(100px)");
    act(() => {
      body.dispatchEvent(touchEvent("touchend", 312));
    });
    expect(onClose).toHaveBeenCalledTimes(1);
    matchMediaSpy.mockRestore();
  });

  it("dismisses on a fast downward flick and ignores secondary touch pointers", () => {
    let now = 1000;
    const nowSpy = vi.spyOn(performance, "now").mockImplementation(() => now);
    const onClose = vi.fn();
    const container = renderModal(onClose);
    const handle = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Drag down or press to close postcard"]',
    )!;
    const frame = container.querySelector<HTMLElement>(".postcard-modal-frame")!;

    const pointerEvent = (type: string, clientY: number, pointerId: number) => {
      const evt = new MouseEvent(type, { clientY, bubbles: true });
      Object.defineProperty(evt, "pointerId", { value: pointerId });
      return evt;
    };

    // Secondary touch during an active drag must not hijack or jump transform
    act(() => {
      handle.dispatchEvent(pointerEvent("pointerdown", 100, 1));
      handle.dispatchEvent(pointerEvent("pointerdown", 300, 2));
      handle.dispatchEvent(pointerEvent("pointermove", 450, 2));
      handle.dispatchEvent(pointerEvent("pointermove", 165, 1));
    });
    expect(frame.style.transform).toBe("translateY(65px)");

    // Fast flick: 65px over 80ms = 0.8125 px/ms > 0.11 -> dismisses
    now += 80;
    act(() => {
      handle.dispatchEvent(pointerEvent("pointerup", 165, 1));
    });
    expect(onClose).toHaveBeenCalledTimes(1);
    nowSpy.mockRestore();
  });
});
