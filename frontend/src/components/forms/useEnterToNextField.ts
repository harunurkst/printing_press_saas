"use client";

import type { KeyboardEvent } from "react";

const FOCUSABLE =
  "input:not([disabled]):not([type=hidden]):not([tabindex='-1']), select:not([disabled]), textarea:not([disabled]), button[role=combobox]:not([disabled])";

/**
 * Counter-style keyboard flow for a form: Enter moves to the next field instead of
 * submitting, Ctrl/Cmd+Enter submits. Textareas keep Enter for new lines.
 */
export function enterToNextField(event: KeyboardEvent<HTMLFormElement>): void {
  if (event.key !== "Enter") return;
  const target = event.target as HTMLElement;

  if (event.ctrlKey || event.metaKey) {
    event.preventDefault();
    event.currentTarget.requestSubmit();
    return;
  }
  if (target.tagName === "TEXTAREA" || target.tagName === "BUTTON") return;
  if (target.dataset.enter === "custom") return; // the field handles Enter itself

  event.preventDefault();
  const fields = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(FOCUSABLE));
  const index = fields.indexOf(target);
  if (index >= 0) fields.at(index + 1)?.focus();
}
