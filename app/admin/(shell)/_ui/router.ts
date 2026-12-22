"use client";

import { useEffect, useMemo, useTransition } from "react";
import { useRouter as useRouterNext } from "next/navigation";
import { empezar } from "./ocupado";

/**
 * El `useRouter` del panel: igual que el de Next, pero `refresh` y `push` encienden el aviso de carga hasta que la
 * pantalla nueva está pintada. Usar este en todo app/admin (menos en EnVivo, que refresca solo cada pocos segundos).
 */
export function useRouter() {
  const router = useRouterNext();
  const [pendiente, transicion] = useTransition();
  useEffect(() => (pendiente ? empezar() : undefined), [pendiente]);
  return useMemo(() => ({
    refresh: () => transicion(() => router.refresh()),
    push: (href: string) => transicion(() => router.push(href)),
  }), [router]);
}
