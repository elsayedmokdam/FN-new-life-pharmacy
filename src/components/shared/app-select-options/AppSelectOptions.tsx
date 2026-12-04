"use client";

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AppSelectOptionsProps } from "./app_select_options.interface";

export function AppSelectOptions({
  placeholder,
  label,
  options,
  value,
  onChange,
  onValueSelect,
}: AppSelectOptionsProps & {
  value?: string;
  onChange?: (value: string) => void;
  onValueSelect?: (value: string) => void;
}) {
  const placeholderOption = options.find((item) => item.value === "");

  return (
    <Select
      value={value || undefined}
      onValueChange={(v) => {
        onChange?.(v);
        onValueSelect?.(v);
      }}
    >
      <SelectTrigger className="w-full rounded-xl bg-card border-input py-6">
        <SelectValue placeholder={placeholder ?? placeholderOption?.label} />
      </SelectTrigger>

      <SelectContent>
        <SelectGroup>
          {label && <SelectLabel>{label}</SelectLabel>}

          {options
            .filter((item) => item.value !== "")
            .map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}

export default AppSelectOptions;
