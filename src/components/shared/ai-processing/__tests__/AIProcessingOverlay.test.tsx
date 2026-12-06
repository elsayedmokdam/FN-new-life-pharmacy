import "@testing-library/jest-dom/vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/i18n/LocaleProvider";
import { ar, en } from "@/i18n/dictionaries";
import {
  AI_OPERATION_STAGES,
  classifyAiError,
  useAiProcessing,
} from "@/hooks/useAiProcessing";
import AIProcessingOverlay from "../AIProcessingOverlay";

function TestAiHarness({
  operationType = "prescription",
  onRun,
}: {
  operationType?: "prescription" | "purchase_ocr" | "medicine_image";
  onRun?: (ai: ReturnType<typeof useAiProcessing>) => void;
}) {
  const ai = useAiProcessing(operationType);
  return (
    <div>
      <button
        type="button"
        data-testid="start-btn"
        onClick={() => {
          onRun?.(ai);
        }}
      >
        Start
      </button>
      <AIProcessingOverlay
        operationType={operationType}
        title="AI Test Operation"
        state={ai.state}
        stages={ai.stages}
        cancellable
        onCancel={ai.cancel}
        onRetry={() => onRun?.(ai)}
        onDismiss={ai.reset}
      />
    </div>
  );
}

describe("Module 1 — Unified AI Processing Experience", () => {
  it("displays indeterminate indicator (never fake percentages) unless real progress is passed", () => {
    const stages = AI_OPERATION_STAGES.prescription;
    const { rerender } = render(
      <LocaleProvider locale="en" dict={en}>
        <AIProcessingOverlay
          operationType="prescription"
          title="Analyzing Medical Prescription"
          state={{
            status: "analyzing",
            stageIndex: 2,
            progressPct: null,
            elapsedSeconds: 4,
            errorMessage: null,
            errorCategory: null,
            canRetry: false,
            isActive: true,
          }}
          stages={stages}
        />
      </LocaleProvider>,
    );

    expect(screen.getByTestId("ai-processing-overlay")).toBeInTheDocument();
    expect(screen.getByTestId("ai-indeterminate-bar")).toBeInTheDocument();
    expect(screen.queryByTestId("ai-real-progress")).not.toBeInTheDocument();
    expect(screen.getByText("4s")).toBeInTheDocument();

    // Only when real progress is supplied does a percentage render
    rerender(
      <LocaleProvider locale="en" dict={en}>
        <AIProcessingOverlay
          operationType="prescription"
          title="Analyzing Medical Prescription"
          state={{
            status: "uploading",
            stageIndex: 1,
            progressPct: 68,
            elapsedSeconds: 2,
            errorMessage: null,
            errorCategory: null,
            canRetry: false,
            isActive: true,
          }}
          stages={stages}
        />
      </LocaleProvider>,
    );

    expect(screen.getByTestId("ai-real-progress")).toHaveTextContent("68%");
  });

  it("renders Arabic localized stages and timeout/failure retry actions cleanly", () => {
    const onRetry = vi.fn();
    render(
      <LocaleProvider locale="ar" dict={ar}>
        <AIProcessingOverlay
          operationType="purchase_ocr"
          title="جارٍ قراءة فاتورة المشتريات"
          state={{
            status: "timed_out",
            stageIndex: 2,
            progressPct: null,
            elapsedSeconds: 30,
            errorMessage: "Gateway timeout",
            errorCategory: "timeout",
            canRetry: true,
            isActive: false,
          }}
          stages={AI_OPERATION_STAGES.purchase_ocr}
          onRetry={onRetry}
        />
      </LocaleProvider>,
    );

    expect(screen.getByText(ar["ai.timedOutTitle"])).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: ar["app.retry"] }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("prevents duplicate concurrent runs and ignores stale completions after cancellation", () => {
    let capturedRun1: number | null = null;
    let capturedRun2: number | null = null;
    let capturedAi: ReturnType<typeof useAiProcessing> | null = null;

    render(
      <LocaleProvider locale="en" dict={en}>
        <TestAiHarness
          operationType="medicine_image"
          onRun={(ai) => {
            capturedAi = ai;
            capturedRun1 = ai.start();
            capturedRun2 = ai.start(); // Duplicate submission blocked!
          }}
        />
      </LocaleProvider>,
    );

    fireEvent.click(screen.getByTestId("start-btn"));
    expect(capturedRun1).not.toBeNull();
    expect(capturedRun2).toBeNull();
    expect(screen.getByTestId("ai-processing-overlay")).toBeInTheDocument();

    // Cancel active operation -> stale complete(run1) must be ignored
    fireEvent.click(screen.getByRole("button", { name: /Cancel/i }));
    expect(screen.queryByTestId("ai-processing-overlay")).not.toBeInTheDocument();

    act(() => {
      const accepted = capturedAi!.complete(capturedRun1!);
      expect(accepted).toBe(false);
    });
    expect(screen.queryByTestId("ai-processing-overlay")).not.toBeInTheDocument();
  });

  it("classifies AI provider errors (timeout, rate limit, unsupported file, validation, network)", () => {
    expect(classifyAiError({ status: 504 }).category).toBe("timeout");
    expect(classifyAiError({ status: 429 }).category).toBe("rate_limit");
    expect(classifyAiError({ status: 415 }).canRetry).toBe(false);
    expect(classifyAiError({ status: 400 }).category).toBe("validation");
    expect(classifyAiError({ status: 503 }).canRetry).toBe(true);
  });
});
