/**
 * @description Props for AppSelectOption component
 */
export interface AppSelectOptionsProps {
  /** @description The label of the option group */
  label?: string;
  /** @description The placeholder of the select */
  placeholder?: string;
  /** @description Array of options */
  options: { value: string; label: string }[];
}
