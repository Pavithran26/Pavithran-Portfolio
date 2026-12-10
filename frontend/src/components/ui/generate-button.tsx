import React from "react";
import { cn } from "@/lib/utils";
import "./generate-button.css";

export interface GenerateButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  hue?: number;
  badge?: React.ReactNode;
  showIcon?: boolean;
  children?: React.ReactNode;
}

export function GenerateButton({
  hue = 210,
  badge,
  showIcon = false,
  children = "Generate",
  className,
  style,
  type = "button",
  ...props
}: GenerateButtonProps) {
  return (
    <span
      className={cn("gb-wrapper", className)}
      style={{ "--gb-hue": hue, ...style } as React.CSSProperties}
    >
      <button type={type} className="gb-button" {...props}>
        {showIcon && (
          <svg
            className="gb-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            focusable="false"
          >
            <path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" />
            <path d="M20 3v4" />
            <path d="M22 5h-4" />
            <path d="M4 17v2" />
            <path d="M5 18H3" />
          </svg>
        )}
        <span className="gb-label">{children}</span>
        {badge !== undefined && badge !== null && (
          <span className="gb-badge">{badge}</span>
        )}
      </button>
    </span>
  );
}

export function GenerateButtonDemo() {
  return <GenerateButton hue={210} />;
}

export default GenerateButton;
