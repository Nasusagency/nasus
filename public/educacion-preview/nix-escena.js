(() => {
  const escena = document.querySelector("[data-nix-escena]");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const portada = escena?.closest(".hero");
  if (!escena || !portada) return;

  let pendiente = 0;
  let regreso = 0;
  const centrar = () => {
    cancelAnimationFrame(pendiente);
    clearTimeout(regreso);
    pendiente = 0;
    escena.style.removeProperty("--nix-x");
    escena.style.removeProperty("--nix-y");
    escena.style.removeProperty("--nix-giro");
  };
  const seguir = (evento) => {
    if (reduce.matches) return;
    cancelAnimationFrame(pendiente);
    pendiente = requestAnimationFrame(() => {
      const caja = escena.getBoundingClientRect();
      if (!caja.width || !caja.height) return;
      const x = Math.max(-1, Math.min(1, (evento.clientX - caja.left) / caja.width * 2 - 1));
      const y = Math.max(-1, Math.min(1, (evento.clientY - caja.top) / caja.height * 2 - 1));
      escena.style.setProperty("--nix-x", `${x * 16}px`);
      escena.style.setProperty("--nix-y", `${y * 8}px`);
      escena.style.setProperty("--nix-giro", `${x * 3}deg`);
    });
  };
  portada.addEventListener("pointermove", seguir, { passive: true });
  escena.addEventListener("pointerdown", (evento) => {
    seguir(evento);
    if (evento.pointerType === "touch") {
      clearTimeout(regreso);
      regreso = setTimeout(centrar, 650);
    }
  }, { passive: true });
  portada.addEventListener("pointerleave", (evento) => {
    if (evento.pointerType !== "touch") centrar();
  });
  portada.addEventListener("pointercancel", centrar);
  reduce.addEventListener("change", centrar);
})();
