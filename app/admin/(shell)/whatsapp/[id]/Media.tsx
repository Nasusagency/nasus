/** Foto o audio de un mensaje: se pide a Meta al abrirlo (no se copia el archivo). Meta los guarda ~30 días. */
export default function Media({ mensaje }: { mensaje: { id: string; media_id?: string | null; media_mime?: string | null } }) {
  if (!mensaje.media_id) return null;
  const src = `/api/admin/whatsapp/media/${encodeURIComponent(mensaje.id)}`;
  const mime = mensaje.media_mime ?? "";
  if (mime.startsWith("audio/")) {
    return <div className="mb-1"><audio controls preload="none" src={src} className="w-64 max-w-full" /><p className="text-[9px] opacity-60 mt-1">🎤 Nota de voz</p></div>;
  }
  // eslint-disable-next-line @next/next/no-img-element -- archivo privado servido por la API del admin
  return <a href={src} target="_blank" rel="noreferrer" className="block mb-1"><img src={src} alt="Foto enviada por el contacto" loading="lazy" className="max-h-64 rounded-lg border border-zinc-300" /></a>;
}
