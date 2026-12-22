import React from "react";
import { borders, repeatChar, pad, wrapText, type BorderStyle } from "../chars";
import { useTypewriter } from "../internal/useTypewriter";
import { useBorderDrawIn } from "../internal/useBorderDrawIn";

export type AlertVariant = "info" | "success" | "warning" | "error";

const variantIcons: Record<AlertVariant, string> = {
  info: "i",
  success: "*",
  warning: "!",
  error: "x",
};

export interface AsciiAlertProps {
  variant?: AlertVariant;
  children: string;
  width?: number;
  border?: BorderStyle;
  animate?: boolean;
  color?: string;
  className?: string;
  style?: React.CSSProperties;
}

export function AsciiAlert({
  variant = "info",
  children,
  width = 50,
  border = "single",
  animate = false,
  color,
  className,
  style,
}: AsciiAlertProps) {
  const b = borders[border];
  const icon = variantIcons[variant];
  const inner = width - 2;

  const prefix = ` [${icon}] `;
  const { displayed } = useTypewriter(children, 25, animate);
  // Size the box for the whole message, so it does not grow while typing.
  const rows = wrapText(children, Math.max(1, inner - prefix.length - 1)).length;
  const text = wrapText(displayed, Math.max(1, inner - prefix.length - 1));
  const perimeter = (inner + rows + 2) * 2;
  const { progress, done } = useBorderDrawIn(perimeter, 6, animate);

  // The border is drawn along the top, down the right, back along the bottom and up the left.
  const visible = done ? perimeter : Math.floor(progress * perimeter);
  const edge = (from: number, length: number) => Math.min(Math.max(visible - from, 0), length);
  const top = edge(0, inner + 1);
  const right = edge(inner + 1, rows + 1);
  const bottom = edge(inner + rows + 2, inner + 1);
  const left = edge(inner * 2 + rows + 3, rows + 1);

  const topLine = pad((b.tl + repeatChar(b.h, inner)).slice(0, top), inner + 1) + (right > 0 ? b.tr : " ");
  const botLine = (left > 0 ? b.bl : " ") + repeatChar(b.h, bottom - 1).padStart(inner) + (bottom > 0 ? b.br : " ");
  const midLines = Array.from({ length: rows }, (_, row) =>
    (left > rows - row ? b.v : " ") +
    pad((row === 0 ? prefix : " ".repeat(prefix.length)) + (text[row] ?? ""), inner) +
    (right > row + 1 ? b.v : " "));

  const lines = [topLine, ...midLines, botLine];

  const roleMap: Record<AlertVariant, string> = {
    info: "status",
    success: "status",
    warning: "alert",
    error: "alert",
  };

  return (
    <div
      className={`ascii-lib ascii-alert ${className ?? ""}`.trim()}
      style={color ? { ...style, color } : style}
      role={roleMap[variant]}
    >
      {lines.join("\n")}
    </div>
  );
}
