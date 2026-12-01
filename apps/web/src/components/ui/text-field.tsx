"use client";

import { ErrorIcon } from "@madeora/icons";
import { useId, useState, type ChangeEvent, type InputHTMLAttributes, type Ref } from "react";

import { cx } from "./cx";

export interface TextFieldProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "className" | "id" | "aria-describedby" | "aria-invalid"
> {
  /** Visible label (spec: inputs have visible labels). */
  readonly label: string;
  /** Helper text under the label. */
  readonly description?: string;
  /** Validation message. When set, the field is marked invalid and the message is linked to it. */
  readonly error?: string | undefined;
  /**
   * Keep room for one line of error text under the field, so showing a message does not push the
   * form down.
   */
  readonly reserveError?: boolean;
  /**
   * Show a live "typed / limit" counter under the field. The input is not capped at the limit
   * (pasted text is checked and reported instead of cut off silently).
   */
  readonly counterLimit?: number;
  readonly className?: string;
  readonly ref?: Ref<HTMLInputElement>;
}

/**
 * A labelled native text input. Uncontrolled-friendly, so React Hook Form can register it
 * (architecture.md §13); the server validates again regardless.
 */
export function TextField({
  label,
  description,
  error,
  reserveError = false,
  counterLimit,
  required,
  className,
  onChange,
  ref,
  type = "text",
  ...rest
}: TextFieldProps) {
  const id = useId();
  const [typed, setTyped] = useState(() =>
    counterLimit !== undefined
      ? countCharacters(String(rest.defaultValue ?? rest.value ?? "").trim())
      : 0,
  );
  const descriptionId = description ? `${id}-description` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const counterId = counterLimit !== undefined ? `${id}-counter` : undefined;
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
      <input
        {...rest}
        onChange={(event: ChangeEvent<HTMLInputElement>) => {
          if (counterLimit !== undefined) setTyped(countCharacters(event.target.value.trim()));
          onChange?.(event);
        }}
        ref={ref}
        id={id}
        type={type}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cx(
          "min-h-11 rounded-control border bg-surface px-4 text-body text-fg shadow-inset",
          "placeholder:text-fg-muted transition-colors duration-(--md-duration-fast) ease-standard",
          "disabled:cursor-not-allowed disabled:opacity-60",
          error ? "border-danger" : "border-line-control",
        )}
      />
      {error || reserveError || counterLimit !== undefined ? (
        <div className={cx("flex items-start justify-between gap-3", reserveError && "min-h-5")}>
          {error ? (
            <p id={errorId} className="flex items-start gap-1.5 text-helper text-danger">
              <ErrorIcon size="sm" className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </p>
          ) : (
            <span />
          )}
          {counterLimit !== undefined ? (
            <span
              className={cx(
                "ms-auto shrink-0 text-helper tabular-nums",
                typed > counterLimit ? "text-danger" : "text-fg-muted",
              )}
              id={counterId}
              data-testid="field-counter"
            >
              {typed} / {counterLimit}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function countCharacters(value: string): number {
  return Array.from(value).length;
}
