/** La distribuidora, jugada de punta a punta: las reglas están en `academia-tres-semanas.ts`. */
import { acuerdosDeD } from "@/lib/academia/distribuidora-acuerdos";
import { bandejaDeD } from "@/lib/academia/distribuidora-bandeja";
import { CIUDADES, ENCARGOS, SURTIDOS, genteD, mundoDeD, type Distribuidora, type EncargoId } from "@/lib/academia/distribuidora-mundo";
import { pruebaPartidas, uno } from "./academia-tres-semanas";

pruebaPartidas({
  problemas: ENCARGOS.map((p) => p.id), crudos: (n, nombre) => acuerdosDeD(mundoDeD(n as Distribuidora, nombre)),
  pide: (n, nombre) => { const x = mundoDeD(n as Distribuidora, nombre); return bandejaDeD(x, genteD(x)); },
  al: (az, problema) => ({ tipo: "distribuidora", giro: uno(az, SURTIDOS).id, lugar: uno(az, CIUDADES).id, problema: (problema as EncargoId | undefined) ?? uno(az, ENCARGOS).id }),
});
