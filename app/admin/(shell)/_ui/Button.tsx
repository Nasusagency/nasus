"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";
import { botonClase, type ButtonSize, type ButtonVariant } from "./boton";

export type { ButtonVariant, ButtonSize };

/** Spinner inline consistente: úsalo en cualquier estado de carga fuera de un <Button> (skeletons, secciones). */
export function Spinner({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`animate-spin ${className}`} aria-hidden="true">
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2.5" strokeOpacity="0.25" />
      <path d="M21 12a9 9 0 0 0-9-9" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  /** Texto a mostrar mientras loading=true. Si se omite, se mantiene el texto normal (solo aparece el spinner). */
  loadingText?: ReactNode;
  fullWidth?: boolean;
  children: ReactNode;
}

/**
 * Botón único para todo el admin: jerarquía primary/secondary/destructive/ghost,
 * spinner de carga consistente, y disabled automático mientras loading=true (evita
 * doble submit sin que cada pantalla reimplemente su propio `disabled={busy}`).
 */
export function Button({
  variant = "secondary",
  size = "md",
  loading = false,
  loadingText,
  fullWidth = false,
  disabled,
  className = "",
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type="button"
      {...props}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`${botonClase(variant, size)} ${fullWidth ? "w-full" : ""} ${className}`}
    >
      {loading && <Spinner className={size === "lg" ? "h-4 w-4" : "h-3.5 w-3.5"} />}
      {loading && loadingText !== undefined ? loadingText : children}
    </button>
  );
}
