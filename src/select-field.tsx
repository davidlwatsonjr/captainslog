import type { ComponentPropsWithoutRef } from "react";
import { Icon } from "./icons";

// Keep the platform's select, options, keyboard behavior and accessibility.
// The decorative chevron is independent of the control's interaction.
export default function SelectField({ children, ...props }: ComponentPropsWithoutRef<"select">) {
  return (
    <span className="select-field">
      <select {...props}>{children}</select>
      <Icon name="down" className="icon select-chevron" />
    </span>
  );
}
