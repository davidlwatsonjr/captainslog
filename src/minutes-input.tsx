import { useState } from "react";

export default function MinutesInput({ value, onChange, min, max }: {
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <input
      type="number"
      inputMode={min < 0 ? undefined : "numeric"}
      min={min}
      max={max}
      step={1}
      placeholder="0"
      value={focused && value === 0 ? "" : String(value)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onChange={e => onChange(e.currentTarget.valueAsNumber || 0)}
    />
  );
}
