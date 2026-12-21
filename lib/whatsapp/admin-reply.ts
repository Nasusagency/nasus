export type AdminReplyDependencies = {
  reserve: () => Promise<"reserved" | "duplicate" | "failed">;
  takeConversation: () => Promise<boolean>;
  /** Devuelve el id de Meta del mensaje. */
  send: () => Promise<string | null | void>;
  markDelivery: (status: "sent" | "failed", extra?: { waMessageId?: string | null; causa?: unknown }) => Promise<void>;
};

export async function performAdminReply(dependencies: AdminReplyDependencies) {
  const reservation = await dependencies.reserve();
  if (reservation === "duplicate") return { ok: true, duplicate: true } as const;
  if (reservation === "failed") return { ok: false, error: "message_reservation_failed" } as const;
  if (!(await dependencies.takeConversation())) {
    await dependencies.markDelivery("failed");
    return { ok: false, error: "handoff_failed" } as const;
  }
  let waMessageId: string | null;
  try {
    waMessageId = (await dependencies.send()) ?? null;
  } catch (causa) {
    await dependencies.markDelivery("failed", { causa });
    return { ok: false, error: "whatsapp_send_failed" } as const;
  }
  // Ya salió: si falla la marca, no se reporta como no enviado.
  await dependencies.markDelivery("sent", { waMessageId }).catch(() => undefined);
  return { ok: true, duplicate: false } as const;
}

