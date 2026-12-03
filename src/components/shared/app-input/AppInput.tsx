"use client";
import { useState } from "react";
import { FiEye, FiEyeOff } from "react-icons/fi";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import { AppInputProps } from "./app_input.interface";

export default function AppInput({
  placeholder,
  label,
  icon,
  iconPosition = "start",
  position,
  endIcon,
  className = "",
  iconClassName = "",
  endIconClassName = "",
  ...rest
}: AppInputProps) {
  const align = position ?? iconPosition;
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const isPassword = rest.type === "password";
  const effectiveType = isPassword && isPasswordVisible ? "text" : rest.type;

  return (
    <Field className="gap-5">
      {label && <FieldLabel>{label}</FieldLabel>}

      <InputGroup
        className={`bg-card w-full border py-6 px-2 border-input ${className}`}
      >
        {icon && align === "start" && (
          <InputGroupAddon align="inline-start" className={iconClassName}>
            {icon}
          </InputGroupAddon>
        )}

        <InputGroupInput
          placeholder={placeholder}
          className="placeholder:text-muted-foreground/70 text-sm py-6 px-2"
          {...rest}
          type={effectiveType}
        />

        {icon && align === "end" && (
          <InputGroupAddon align="inline-end" className={iconClassName}>
            {icon}
          </InputGroupAddon>
        )}

        {endIcon && (
          <InputGroupAddon align="inline-end" className={endIconClassName}>
            {endIcon}
          </InputGroupAddon>
        )}

        {isPassword && (
          <InputGroupAddon
            align="inline-end"
            className="cursor-default pe-2"
          >
            <button
              type="button"
              onClick={() => setIsPasswordVisible((visible) => !visible)}
              className="inline-flex size-8 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-main-color/50"
              aria-label={isPasswordVisible ? "Hide password" : "Show password"}
              aria-pressed={isPasswordVisible}
            >
              {isPasswordVisible ? (
                <FiEyeOff className="size-4" />
              ) : (
                <FiEye className="size-4" />
              )}
            </button>
          </InputGroupAddon>
        )}
      </InputGroup>
    </Field>
  );
}
