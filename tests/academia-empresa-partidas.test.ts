/** La empresa que se les ocurra, jugada de punta a punta: las reglas están en `academia-tres-semanas.ts`. */
import { acuerdosDe } from "@/lib/academia/empresa-acuerdos";
import { GIROS, LUGARES, PROBLEMAS, mundoDe, type Empresa, type ProblemaId } from "@/lib/academia/empresa-mundo";
import { pruebaPartidas, uno } from "./academia-tres-semanas";

pruebaPartidas({
  problemas: PROBLEMAS.map((p) => p.id), crudos: (n, nombre) => acuerdosDe(mundoDe(n as Empresa, nombre)),
  al: (az, problema) => ({ giro: uno(az, GIROS).id, lugar: uno(az, LUGARES).id, problema: (problema as ProblemaId | undefined) ?? uno(az, PROBLEMAS).id }),
});
