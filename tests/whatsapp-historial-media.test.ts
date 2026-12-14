import { test } from "node:test";
import assert from "node:assert/strict";
import { formatearHistorial } from "../lib/whatsapp/ticket";

test("el historial distingue audios de fotos sin contenido", () => {
  const t = formatearHistorial([
    { direccion: "entrante", contenido: null, media_id: "1", media_mime: "audio/ogg; codecs=opus", created_at: "" },
    { direccion: "entrante", contenido: null, media_id: "2", media_mime: "image/jpeg", created_at: "" },
    { direccion: "entrante", contenido: null, media_id: "3", created_at: "" },
  ]);
  assert.equal(t, "Cliente: (envió un audio)\nCliente: (envió una imagen)\nCliente: (envió una imagen)");
});
