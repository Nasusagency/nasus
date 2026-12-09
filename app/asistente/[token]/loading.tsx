import { CargaRayo } from "../_ui/Rayo";

/** Mientras carga cualquier sección del tablero: el rayo, sobre el mismo fondo. */
export default function Cargando() {
  return <div className="grid min-h-dvh place-items-center bg-[#050508]"><CargaRayo texto="Nasus Assistant" /></div>;
}
