import "@testing-library/jest-dom/vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/i18n/LocaleProvider";
import { en } from "@/i18n/dictionaries";
import { ScannerKeyboardGuard } from "../scannerKeyboardGuard";
import ScannerKeyboardGuardProvider from "@/components/shared/barcode-scanner/ScannerKeyboardGuardProvider";
import BarcodeInput from "@/components/shared/barcode-scanner/BarcodeInput";
import Modal from "@/components/shared/modal/Modal";

function makeKeyEvent(
  type: "keydown" | "keyup",
  key: string,
  init: Partial<KeyboardEventInit> = {},
): KeyboardEvent {
  return new KeyboardEvent(type, {
    key,
    code: init.code ?? (key.length === 1 ? `Key${key.toUpperCase()}` : key),
    keyCode: init.keyCode ?? (key === "F12" ? 123 : 0),
    ctrlKey: init.ctrlKey ?? false,
    shiftKey: init.shiftKey ?? false,
    altKey: init.altKey ?? false,
    metaKey: init.metaKey ?? false,
    bubbles: true,
    cancelable: true,
  });
}

describe("ScannerKeyboardGuard — Honeywell Youjie YJ-HH350-R-USB F12 Protection", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("intercepts unmodified F12 on both keydown and keyup without interfering with barcode chars, Enter, or normal shortcuts", () => {
    let t = 1000;
    const guard = new ScannerKeyboardGuard({ now: () => t });

    // 1. Confirmed Honeywell YJ-HH350-R-USB sequence: F12 down -> F12 up -> barcode -> Enter down -> Enter up
    const f12Down = makeKeyEvent("keydown", "F12", { code: "F12" });
    expect(guard.handleKeyDown(f12Down).intercepted).toBe(true);
    expect(f12Down.defaultPrevented).toBe(true);

    t += 4;
    const f12Up = makeKeyEvent("keyup", "F12", { code: "F12" });
    expect(guard.handleKeyUp(f12Up).intercepted).toBe(true);
    expect(f12Up.defaultPrevented).toBe(true);

    for (const ch of "6221234567890") {
      t += 8;
      const kd = makeKeyEvent("keydown", ch, { code: `Digit${ch}` });
      const ku = makeKeyEvent("keyup", ch, { code: `Digit${ch}` });
      expect(guard.handleKeyDown(kd).intercepted).toBe(false);
      expect(kd.defaultPrevented).toBe(false);
      expect(guard.handleKeyUp(ku).intercepted).toBe(false);
      expect(ku.defaultPrevented).toBe(false);
    }

    t += 8;
    const enterDown = makeKeyEvent("keydown", "Enter", { code: "Enter" });
    const enterUp = makeKeyEvent("keyup", "Enter", { code: "Enter" });
    expect(guard.handleKeyDown(enterDown).intercepted).toBe(false);
    expect(enterDown.defaultPrevented).toBe(false);
    expect(guard.handleKeyUp(enterUp).intercepted).toBe(false);
    expect(enterUp.defaultPrevented).toBe(false);

    // 2. Normal shortcuts & accessibility keys remain completely untouched
    const normalShortcuts = [
      makeKeyEvent("keydown", "I", { code: "KeyI", ctrlKey: true, shiftKey: true }),
      makeKeyEvent("keydown", "c", { code: "KeyC", ctrlKey: true }),
      makeKeyEvent("keydown", "v", { code: "KeyV", ctrlKey: true }),
      makeKeyEvent("keydown", "Tab", { code: "Tab" }),
      makeKeyEvent("keydown", "Tab", { code: "Tab", shiftKey: true }),
      makeKeyEvent("keydown", "Escape", { code: "Escape" }),
      makeKeyEvent("keydown", "ArrowDown", { code: "ArrowDown" }),
    ];
    for (const ev of normalShortcuts) {
      t += 120;
      expect(guard.handleKeyDown(ev).intercepted).toBe(false);
      expect(ev.defaultPrevented).toBe(false);
    }
  });

  it("handles F12 before scanning, F12 during scanning, and multiple consecutive scans in focused BarcodeInput and global wedge", () => {
    const onScan = vi.fn();

    render(
      <LocaleProvider locale="en" dict={en}>
        <ScannerKeyboardGuardProvider />
        <BarcodeInput onScan={onScan} globalWedge placeholder="Scan barcode" />
      </LocaleProvider>,
    );

    const input = screen.getByPlaceholderText("Scan barcode") as HTMLInputElement;

    // Scenario A: Focused BarcodeInput — F12 prefix -> barcode -> Enter
    input.focus();
    const f12BeforeDown = makeKeyEvent("keydown", "F12", { code: "F12" });
    const f12BeforeUp = makeKeyEvent("keyup", "F12", { code: "F12" });
    act(() => {
      input.dispatchEvent(f12BeforeDown);
      input.dispatchEvent(f12BeforeUp);
    });
    expect(f12BeforeDown.defaultPrevented).toBe(true);
    expect(f12BeforeUp.defaultPrevented).toBe(true);
    expect(input.value).toBe("");

    let built = "";
    for (const ch of "6220001112223") {
      built += ch;
      fireEvent.keyDown(input, { key: ch, code: `Digit${ch}` });
      fireEvent.change(input, { target: { value: built } });
      fireEvent.keyUp(input, { key: ch, code: `Digit${ch}` });
    }
    fireEvent.keyDown(input, { key: "Enter", code: "Enter" });
    fireEvent.keyUp(input, { key: "Enter", code: "Enter" });

    expect(onScan).toHaveBeenCalledTimes(1);
    expect(onScan).toHaveBeenLastCalledWith("6220001112223");
    expect(input.value).toBe("");

    // Scenario B: Unfocused global wedge — F12 prefix + F12 mid-scan + GS1 Ctrl+] + consecutive scans
    onScan.mockClear();
    input.blur();
    document.body.focus();

    const scanViaGlobalWedge = (code: string, injectMidF12 = false) => {
      const preDown = makeKeyEvent("keydown", "F12", { code: "F12" });
      const preUp = makeKeyEvent("keyup", "F12", { code: "F12" });
      act(() => {
        window.dispatchEvent(preDown);
        window.dispatchEvent(preUp);
      });
      expect(preDown.defaultPrevented).toBe(true);
      expect(preUp.defaultPrevented).toBe(true);

      const midIndex = Math.floor(code.length / 2);
      for (let i = 0; i < code.length; i += 1) {
        if (injectMidF12 && i === midIndex) {
          const midDown = makeKeyEvent("keydown", "F12", { code: "F12" });
          const midUp = makeKeyEvent("keyup", "F12", { code: "F12" });
          act(() => {
            window.dispatchEvent(midDown);
            window.dispatchEvent(midUp);
          });
          expect(midDown.defaultPrevented).toBe(true);
          expect(midUp.defaultPrevented).toBe(true);
        }
        const ch = code[i];
        act(() => {
          if (ch === "\x1d") {
            window.dispatchEvent(
              makeKeyEvent("keydown", "]", {
                code: "BracketRight",
                ctrlKey: true,
              }),
            );
          } else {
            window.dispatchEvent(makeKeyEvent("keydown", ch));
          }
        });
      }

      act(() => {
        window.dispatchEvent(makeKeyEvent("keydown", "Enter", { code: "Enter" }));
        window.dispatchEvent(makeKeyEvent("keyup", "Enter", { code: "Enter" }));
      });
    };

    // Consecutive Scan 1 (with mid-scan F12)
    scanViaGlobalWedge("6221111111111", true);
    expect(onScan).toHaveBeenLastCalledWith("6221111111111");

    // Consecutive Scan 2 (GS1 DataMatrix with 0x1D Group Separator)
    scanViaGlobalWedge("01062212345678971726123110LOT42\x1d21SER99", false);
    expect(onScan).toHaveBeenLastCalledWith(
      "01062212345678971726123110LOT42\x1d21SER99",
    );

    // Consecutive Scan 3 (distinct EAN-13)
    scanViaGlobalWedge("6222222222222", false);
    expect(onScan).toHaveBeenLastCalledWith("6222222222222");
    expect(onScan).toHaveBeenCalledTimes(3);
  });

  it("preserves manual keyboard input, mobile direct input, Modal Escape, and removes listeners cleanly on unmount", () => {
    const onScan = vi.fn();
    const onClose = vi.fn();

    const { unmount } = render(
      <LocaleProvider locale="en" dict={en}>
        <ScannerKeyboardGuardProvider />
        <BarcodeInput onScan={onScan} globalWedge placeholder="Manual or mobile" />
        <Modal open={true} onClose={onClose} title="Dialog">
          <div>Content</div>
        </Modal>
      </LocaleProvider>,
    );

    const input = screen.getByPlaceholderText(
      "Manual or mobile",
    ) as HTMLInputElement;

    // Mobile / manual entry via change + Enter works cleanly
    input.focus();
    fireEvent.change(input, { target: { value: "6229876543210" } });
    fireEvent.keyDown(input, { key: "Enter", code: "Enter" });
    expect(onScan).toHaveBeenCalledWith("6229876543210");

    // Escape still closes Modal
    fireEvent.keyDown(document, { key: "Escape", code: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);

    // After app unmounts, F12 is NOT intercepted outside the application
    unmount();
    const externalF12Down = makeKeyEvent("keydown", "F12", { code: "F12" });
    const externalF12Up = makeKeyEvent("keyup", "F12", { code: "F12" });
    window.dispatchEvent(externalF12Down);
    window.dispatchEvent(externalF12Up);
    expect(externalF12Down.defaultPrevented).toBe(false);
    expect(externalF12Up.defaultPrevented).toBe(false);
  });
});
