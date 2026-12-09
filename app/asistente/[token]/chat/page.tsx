import { redirect } from "next/navigation";

/** El chat ahora vive en el botón de ayuda (abajo a la derecha). Los enlaces viejos abren Inicio con el chat abierto. */
export default async function ChatAsistente({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[0-9a-f]{64}$/.test(token)) redirect("/asistente");
  redirect(`/asistente/${token}?ayuda=chat`);
}
