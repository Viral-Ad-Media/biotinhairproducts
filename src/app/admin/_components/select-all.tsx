"use client";

/** Header checkbox that ticks every row checkbox with the given name inside a form. */
export function SelectAll({ form, name }: { form: string; name: string }) {
  return (
    <input
      type="checkbox"
      aria-label="Select All"
      onChange={(e) => document.querySelectorAll<HTMLInputElement>(`#${form} input[name="${name}"]`).forEach((c) => (c.checked = e.target.checked))}
    />
  );
}
