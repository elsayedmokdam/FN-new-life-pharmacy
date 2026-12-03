import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import toast from "react-hot-toast";
import {
  __resetNotifyDedupForTests,
  notify,
} from "../alerts";
import { useSingleFlight } from "@/hooks/useSingleFlight";

vi.mock("react-hot-toast", () => {
  const fn = vi.fn();
  return {
    default: Object.assign(fn, {
      success: vi.fn(),
      error: vi.fn(),
      loading: vi.fn(),
      dismiss: vi.fn(),
    }),
  };
});

describe("Duplicate notification prevention (alerts + useSingleFlight)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-03T12:00:00.000Z"));
    vi.clearAllMocks();
    __resetNotifyDedupForTests();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("collapses identical same-tick micro-burst notifications while preserving distinct and consecutive notifications", () => {
    notify.success("Saved successfully");
    notify.success("Saved successfully");
    notify.success("  Saved successfully  ");

    expect(toast.success).toHaveBeenCalledTimes(1);

    // A different message immediately displays without delay
    notify.success("Another action completed");
    expect(toast.success).toHaveBeenCalledTimes(2);

    // Same message after the short micro-burst window (>250ms) displays normally
    vi.advanceTimersByTime(300);
    notify.success("Saved successfully");
    expect(toast.success).toHaveBeenCalledTimes(3);
  });

  it("never suppresses errors when a success with the same text fired", () => {
    notify.success("Operation status");
    notify.error("Operation status");

    expect(toast.success).toHaveBeenCalledTimes(1);
    expect(toast.error).toHaveBeenCalledTimes(1);
  });

  it("useSingleFlight blocks rapid synchronous double-submits and re-opens cleanly after completion", async () => {
    const { result } = renderHook(() => useSingleFlight());
    let resolveTask!: () => void;
    const taskSpy = vi.fn(
      () =>
        new Promise<string>((resolve) => {
          resolveTask = () => resolve("done");
        }),
    );

    let firstPromise: Promise<string | undefined>;
    let secondPromise: Promise<string | undefined>;

    act(() => {
      firstPromise = result.current.run("submit-sale", taskSpy);
      secondPromise = result.current.run("submit-sale", taskSpy);
    });

    expect(result.current.isInFlight("submit-sale")).toBe(true);
    expect(taskSpy).toHaveBeenCalledTimes(1);
    await expect(secondPromise!).resolves.toBeUndefined();

    resolveTask();
    await expect(firstPromise!).resolves.toBe("done");
    expect(result.current.isInFlight("submit-sale")).toBe(false);

    // Subsequent intentional submission succeeds cleanly
    const third = await result.current.run("submit-sale", async () => "second-run");
    expect(third).toBe("second-run");
  });
});
