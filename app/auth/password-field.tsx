"use client";

import { useId, useState } from "react";
import { passwordRules } from "./password-rules";
import { button, field } from "../activities/activity-form";

export default function PasswordField({ label = "Password", value, onChange, isNew = false, disabled = false }: {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  isNew?: boolean;
  disabled?: boolean;
}) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return <div className="space-y-2">
    <label htmlFor={id}>{label}</label>
    <div className="flex gap-2">
      <input id={id} className={field} required disabled={disabled} value={value}
        type={visible ? "text" : "password"} autoComplete={isNew ? "new-password" : "current-password"}
        aria-describedby={isNew ? id + "-rules" : undefined}
        onChange={(event) => onChange(event.target.value)} />
      <button type="button" className={button} onClick={() => setVisible((value) => !value)}
        aria-label={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`} aria-controls={id}>
        {visible ? "Hide" : "Show"}
      </button>
    </div>
    {isNew && <ul id={id + "-rules"} aria-label="Password rules" className="space-y-1 text-sm">
      {passwordRules.map(({ label, meets }) => {
        const met = meets(value);
        return <li key={label}>
          <span aria-hidden="true">{met ? "✓" : "○"}</span>{" "}
          <span className="sr-only">{met ? "Met: " : "Not met: "}</span>{label}
        </li>;
      })}
    </ul>}
  </div>;
}
