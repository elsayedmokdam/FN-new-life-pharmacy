"use client";

import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo, forwardRef, useImperativeHandle } from "react";
import { ImSpinner } from "react-icons/im";
import { FaArrowRight } from "react-icons/fa6";

import { FieldLabel, FieldError } from "@/components/ui/field";
import { AppFormProps } from "./app_form.interface";
import AppButton from "../app-button/AppButton";
import DraftRecoveryBanner from "../draft/DraftRecoveryBanner";
import DraftStatusBadge from "../draft/DraftStatusBadge";
import { useAutoSaveDraft } from "@/hooks/useAutoSaveDraft";
import { cn } from "@/lib/utils";

export interface AppFormRef {
  submit: (cb: (data: any) => void) => void;
  getValues: () => any;
  reset: (values?: any) => void;
  clearDraft: () => void;
  isValid: boolean;
}

// Function to create a form and to allow to the form to accept a ref
const AppForm = forwardRef<AppFormRef, AppFormProps>(
  (
    {
      fields,
      components,
      onSubmit,
      schema,
      defaultValues,
      buttonText = "Submit",
      resetText = "Reset",
      buttonClassName = "bg-main-color text-white font-semibold h-10 px-5 rounded-xl w-full flex items-center justify-center gap-2 transition hover:opacity-95",
      submitButton = true,
      resetButton = false,
      formClassName = "space-y-3",
      layoutClassName = "",
      draft,
      children,
    },
    ref,
  ) => {
    const resolver = useMemo(() => {
      if (!schema) return undefined;
      return zodResolver(schema as any);
    }, [schema]);

    const {
      control,
      handleSubmit,
      getValues,
      reset,
      watch,
      formState: { isSubmitting, isValid, isDirty },
    } = useForm({
      defaultValues,
      mode: "all",
      resolver,
    });

    const values = watch();

    const draftCtrl = useAutoSaveDraft({
      formType: draft?.formType ?? "appform",
      draftId: draft?.draftId ?? "new",
      branchId: draft?.branchId ?? null,
      data: values,
      isDirty: Boolean(draft && isDirty),
      enabled: Boolean(draft && draft.enabled !== false),
      schemaVersion: draft?.schemaVersion ?? 1,
      onRestore: (restored) => {
        if (restored && typeof restored === "object") {
          reset({ ...(defaultValues ?? {}), ...(restored as Record<string, any>) });
        }
      },
    });

    // Expose functions to parent and it is mean that anyone use the ref can call them
    useImperativeHandle(ref, () => ({
      submit: (cb) => handleSubmit(cb)(),
      getValues,
      reset,
      clearDraft: () => draftCtrl.clearDraftOnSuccess(),
      isValid,
    }));

    const handleFormSubmit = async (formData: any) => {
      const outcome = await onSubmit(formData);
      // Clear draft ONLY when handler explicitly returns `true` confirming backend success
      if (draft && outcome === true) {
        draftCtrl.clearDraftOnSuccess();
      }
    };

    const visibleFields = useMemo(() => {
      return (
        fields?.filter(
          (f) => !f.hidden && (!f.showWhen || f.showWhen(values)),
        ) ?? []
      );
    }, [fields, values]);

    return (
      <form onSubmit={handleSubmit(handleFormSubmit)} className={formClassName}>
        {draft && draft.enabled !== false && (
          <div className="space-y-2">
            <DraftRecoveryBanner draft={draftCtrl} />
            <div className="flex justify-end">
              <DraftStatusBadge status={draftCtrl.status} />
            </div>
          </div>
        )}
        {/* Fields */}
        <div className={cn("min-w-0", layoutClassName)}>
          {visibleFields.map((fieldItem) => {
            const Component = components?.[fieldItem.type];

            if (!Component) {
              if (process.env.NODE_ENV === "development") {
                console.warn(
                  `[AppForm] Missing component for type: ${fieldItem.type}`,
                );
              }
              return null;
            }

            return (
              <Controller
                key={fieldItem.name}
                name={fieldItem.name as any}
                control={control}
                render={({ field, fieldState }) => (
                  <div
                    data-invalid={fieldState.invalid}
                    className={cn("min-w-0", fieldItem.wrapperClassName)}
                  >
                    {fieldItem.label && (
                      <FieldLabel>{fieldItem.label}</FieldLabel>
                    )}

                    <Component
                      {...field}
                      {...fieldItem.props}
                      value={field.value ?? ""}
                      placeholder={fieldItem.placeholder}
                    />

                    {fieldState.error && (
                      <FieldError
                        className="mt-1"
                        errors={[fieldState.error]}
                      />
                    )}
                  </div>
                )}
              />
            );
          })}
        </div>

        {/* Extra content */}
        {children}

        {/* Actions */}
        {(submitButton || resetButton) && (
          <div className="flex flex-col gap-3 mt-6 sm:flex-row sm:gap-2">
            {submitButton && (
              <AppButton
                type="submit"
                disabled={isSubmitting}
                className={`${buttonClassName} ${
                  isSubmitting
                    ? "opacity-60 cursor-not-allowed"
                    : "hover:bg-main-color/90"
                }`}
              >
                <span>{buttonText}</span>

                {isSubmitting ? (
                  <ImSpinner className="animate-spin" />
                ) : (
                  <FaArrowRight className="rtl:rotate-180" />
                )}
              </AppButton>
            )}

            {resetButton && (
              <AppButton
                type="button"
                onClick={() => reset()}
                className="w-full bg-muted text-foreground px-6 py-6 rounded-xl hover:bg-gray-300 transition"
              >
                {resetText}
              </AppButton>
            )}
          </div>
        )}
      </form>
    );
  },
);

AppForm.displayName = "AppForm";
export default AppForm;
