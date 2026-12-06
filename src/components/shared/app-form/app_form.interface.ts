import React from "react";
import { FieldValues } from "react-hook-form";
import { z } from "zod";

export type FieldType =
  | "input"
  | "textarea"
  | "select"
  | "money"
  | "checkbox"
  | "date"
  | "client"
  | "tabs";

export interface FormField {
  name: string;
  type: FieldType;

  label?: string;
  placeholder?: string;

  /** Props passed to the component */
  props?: Record<string, any>;

  /** Conditional rendering: receives the current form values */
  showWhen?: (values: Record<string, any>) => boolean;

  hidden?: boolean;

  /** class of the wrapper div (e.g. "md:col-span-2" inside a grid layout) */
  wrapperClassName?: string;
}

export interface AppFormDraftConfig {
  formType: string;
  draftId?: string;
  branchId?: string | null;
  enabled?: boolean;
  schemaVersion?: number;
}

export interface AppFormProps<T extends FieldValues = any> {
  /** Fields configuration */
  fields: FormField[];

  /** Components map (input, textarea, select) */
  components: Partial<Record<FieldType, React.ComponentType<any>>>;

  /** Submit handler. Return `true` after confirmed backend success to clear the auto-saved draft. */
  onSubmit: (data: T) => Promise<boolean | void> | boolean | void;

  /** Optional smart auto-save & recovery configuration */
  draft?: AppFormDraftConfig;

  /** Buttons */
  buttonText?: string;
  submitButton?: boolean;
  resetButton?: boolean;
  resetText?: string;
  buttonClassName?: string;

  /** Validation schema */
  schema?: z.ZodType<any, any>;

  /** Default form values */
  defaultValues?: Partial<T>;

  /** Layout */
  layoutClassName?: string;
  formClassName?: string;

  /** Extra JSX rendered between the fields and the buttons */
  children?: React.ReactNode;
}
