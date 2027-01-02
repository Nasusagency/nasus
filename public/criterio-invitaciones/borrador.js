(() => {
  const form = document.querySelector("#form");
  const result = document.querySelector("#resultado");
  const state = document.querySelector("#estado");
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const data = new FormData(form);
    const name = String(data.get("nombre")).trim();
    const organization = String(data.get("organizacion")).trim();
    const decision = String(data.get("acontecimiento")).trim();
    const reason = String(data.get("motivo")).trim();
    const video = String(data.get("video")).trim();
    result.textContent = [
      `Invitación para ${name}${organization ? ` · ${organization}` : ""}`,
      `Decisión o acontecimiento: ${decision}`,
      `Por qué pensamos en esta persona: ${reason}`,
      `Mensaje para el video: ${video || "Pendiente de preparar"}`,
      "Nos honraría escuchar su experiencia y explorar cómo puede contribuir al aprendizaje de otras personas."
    ].join("\n\n");
    state.textContent = "Borrador preparado para revisión en esta pantalla.";
  });
})();
