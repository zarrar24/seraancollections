import type { SVGProps } from "react";

export type UiIconName = "bottle" | "sparkle" | "diamond" | "bag" | "pulse" | "search";

type Props = SVGProps<SVGSVGElement> & { name: UiIconName };

export default function UiIcon({ name, className = "", ...props }: Props) {
  const common = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.7,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
    focusable: false,
    className: `ui-icon ${className}`.trim(),
    ...props,
  };

  if (name === "bottle") {
    return (
      <svg {...common}>
        <path d="M9 3h6" />
        <path d="M10 3v4.2c0 .7-.3 1.3-.9 1.8L7.8 10c-.5.4-.8 1-.8 1.7V20h10v-8.3c0-.7-.3-1.3-.8-1.7L14.9 9c-.6-.5-.9-1.1-.9-1.8V3" />
        <path d="M9.2 14.2h5.6v2.7H9.2z" />
      </svg>
    );
  }

  if (name === "sparkle") {
    return (
      <svg {...common}>
        <path d="M12 3.2c.5 2.7 2.1 4.3 4.8 4.8-2.7.5-4.3 2.1-4.8 4.8-.5-2.7-2.1-4.3-4.8-4.8 2.7-.5 4.3-2.1 4.8-4.8Z" />
        <path d="M18.3 13.8c.3 1.5 1.2 2.4 2.7 2.7-1.5.3-2.4 1.2-2.7 2.7-.3-1.5-1.2-2.4-2.7-2.7 1.5-.3 2.4-1.2 2.7-2.7Z" />
        <path d="M5.3 14.5c.2 1.1.9 1.8 2 2-1.1.2-1.8.9-2 2-.2-1.1-.9-1.8-2-2 1.1-.2 1.8-.9 2-2Z" />
      </svg>
    );
  }

  if (name === "diamond") {
    return <svg {...common}><path d="m12 4 7 8-7 8-7-8 7-8Z" /><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" /></svg>;
  }

  if (name === "bag") {
    return <svg {...common}><path d="M6.5 8.3h11l.9 11.2H5.6l.9-11.2Z" /><path d="M9.2 8.3V6.5a2.8 2.8 0 0 1 5.6 0v1.8" /></svg>;
  }

  if (name === "pulse") {
    return <svg {...common}><circle cx="12" cy="12" r="8" /><path d="M7.7 12h2.1l1.3-2.7 2 5.4 1.2-2.7h2" /></svg>;
  }

  return <svg {...common}><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></svg>;
}
