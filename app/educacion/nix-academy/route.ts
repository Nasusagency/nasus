import { paginaEducativa } from "../pagina-informativa";

export function GET(request: Request) {
  return paginaEducativa("academy", new URL(request.url).searchParams.get("vista") === "guia");
}
