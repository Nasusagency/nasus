import { fmtMonto } from "@/lib/asistente/core";
import * as store from "@/lib/asistente/store";
import { estadoModulo } from "@/lib/asistente/menu-tablero";
import { calcularFichas, filasDirectorio } from "@/lib/asistente/directorio";
import Shell from "../_tablero/Shell";
import { Arranque, BarraDatos } from "../_tablero/Datos";
import { abrirTablero } from "../_tablero/abrir";
import LlamarTel from "../_tablero/LlamarTel";
import { destinoPermitido } from "@/lib/asistente/telefono";
import { cuentaTelDe, telefonoDisponible } from "@/lib/asistente/telefono-store";
import { NoDisponible, Tabla, Td, Th, Vacio, fecha } from "../_tablero/ui";

export const dynamic = "force-dynamic";

export default async function Clientes({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ e?: string }> }) {
  const t = await abrirTablero(params, searchParams);
  if ("candado" in t) return t.candado;
  const { token, espacio } = t;
  const estado = estadoModulo(espacio.plan, espacio.modulos, "directorio");
  if (estado !== "activo") return <Shell {...t} activo="clientes" titulo="Clientes y proveedores"><NoDisponible estado={estado} token={token} nombre="Clientes y proveedores" /></Shell>;

  const [contactos, movs, pagos, productos] = await Promise.all([store.listarContactos(espacio.id), store.listarMovimientos(espacio.id), store.listarPagos(espacio.id), store.listarProductos(espacio.id)]);
  const filas = filasDirectorio(calcularFichas(contactos, movs, pagos, productos));

  const llama = !t.soporte && telefonoDisponible() && !!(await cuentaTelDe(espacio.id).catch(() => null));

  return <Shell {...t} activo="clientes" titulo="Clientes y proveedores" subtitulo={`${filas.length} en tu directorio`}
    acciones={filas.length ? <BarraDatos t={t} hoja="clientes" sugerido="contactos" /> : undefined}>
    {filas.length === 0 && <Arranque t={t} titulo="Trae tu lista de clientes y proveedores" ejemplo="Guarda a Don Juan, 33 1234 5678, es cliente" sugerido="contactos" />}
    {filas.length === 0 ? <Vacio>También se agregan solos cuando registras con quién fue, por ejemplo: «Le vendí 3 cajas a Don Juan». Para guardar su teléfono: «Guarda a Don Juan, 33 1234 5678».</Vacio>
      : <Tabla cabeza={<><Th>Nombre</Th><Th>Tipo</Th><Th>Teléfono</Th><Th>Productos</Th><Th derecha>Vendido</Th><Th derecha>Comprado</Th><Th derecha>Debe</Th><Th>Última vez</Th></>}>
        {filas.slice(0, 300).map((f) => <tr key={f.nombre} className="border-t border-white/5">
          <Td>{f.nombre}{f.nota && <span className="block text-xs text-zinc-500">{f.nota}</span>}</Td>
          <Td className="text-zinc-400">{f.tipo}</Td><Td mono className="whitespace-nowrap">{f.telefono}{llama && destinoPermitido(f.telefono) && <span className="ml-2"><LlamarTel token={token} numero={f.telefono} nombre={f.nombre} /></span>}</Td><Td>{f.productos}</Td>
          <Td derecha mono>{f.vendido ? fmtMonto(f.vendido) : ""}</Td><Td derecha mono>{f.comprado ? fmtMonto(f.comprado) : ""}</Td>
          <Td derecha mono>{f.debe > 0 ? fmtMonto(f.debe) : ""}</Td><Td className="whitespace-nowrap">{f.ultima ? fecha(f.ultima) : ""}</Td>
        </tr>)}
      </Tabla>}
  </Shell>;
}
