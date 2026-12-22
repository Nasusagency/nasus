/**
 * Aspecto de los botones del panel (estilos `.ad-btn` en app/globals.css). Vive aparte de <Button> para que un
 * <Link> desde el servidor se vea idéntico: `<Link className={botonClase("primary")}>`.
 * El aviso de «trabajando» no se pone aquí: lo agrega Carga.tsx a lo que se toca.
 */
export type ButtonVariant = "primary" | "secondary" | "destructive" | "ghost";
export type ButtonSize = "sm" | "md" | "lg";

export const botonClase = (variante: ButtonVariant = "secondary", tam: ButtonSize = "md") => `ad-btn ad-btn-${variante} ad-btn-${tam}`;
