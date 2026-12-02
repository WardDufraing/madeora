"use client";

import { ErrorIcon } from "@madeora/icons";
import { useId, type ReactNode } from "react";

import { cx } from "./cx";

export interface FormFieldControlProps {
  readonly id: string;
  readonly "aria-describedby": string | undefined;
  readonly "aria-invalid": true | undefined;
}

export interface FormFieldProps {
  readonly label: string;
  readonly description?: string;
  readonly error?: string | undefined;
  readonly required?: boolean;
  /** Keep room for one line of error text so an error does not push the layout. */
  readonly reserveError?: boolean;
  /** Live counter text, e.g. "12 / 80". The caller owns the number. */
  readonly counter?: string;
  readonly counterOver?: boolean;
  readonly className?: string;
  /** Renders the control and spreads the id and ARIA links onto it. */
  readonly children: (control: FormFieldControlProps) => ReactNode;
}

/**
 * The shared frame for any form control that is not a plain text input (date pickers, member
 * pickers, groups): label above, help below the label, the exact error below the field with an
 * icon, an optional counter, and reserved space. TextField, TextArea and SelectField follow the
 * same layout.
 */
export function FormField({
  label,
  description,
  error,
  required,
  reserveError = false,
  counter,
  counterOver = false,
  className,
  children,
}: FormFieldProps) {
  const id = useId();
  const descriptionId = description ? `${id}-description` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const counterId = counter ? `${id}-counter` : undefined;
  const describedBy = [descriptionId, counterId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <div className={cx("flex min-w-0 flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-body font-medium text-fg">
        {label}
        {required ? (
          <span aria-hidden="true" className="text-danger">
            {" *"}
          </span>
        ) : null}
      </label>
      {description ? (
        <p id={descriptionId} className="text-helper text-fg-muted">
          {description}
        </p>
      ) : null}
      {children({
        id,
        "aria-describedby": describedBy,
        "aria-invalid": error ? true : undefined,
      })}
      {error || reserveError || counter ? (
        <div className={cx("flex items-start justify-between gap-3", reserveError && "min-h-5")}>
          {error ? (
            <p id={errorId} className="flex items-start gap-1.5 text-helper text-danger">
              <ErrorIcon size="sm" className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </p>
          ) : (
            <span />
          )}
          {counter ? (
            <span
              id={counterId}
              className={cx(
                "ms-auto shrink-0 text-helper tabular-nums",
                counterOver ? "text-danger" : "text-fg-muted",
              )}
            >
              {counter}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
