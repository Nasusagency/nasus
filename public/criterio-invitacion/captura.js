(() => {
  const form = document.querySelector("#aporte");
  const download = document.querySelector("#descargar");
  const status = document.querySelector("#estado");
  const hint = document.querySelector("#ayuda-modalidad");
  const fields = Array.from(form.querySelectorAll("textarea"));

  function mode() {
    return form.elements.modalidad.value === "asistida" ? "Entrevista asistida" : "Aporte por cuenta propia";
  }

  form.addEventListener("change", (event) => {
    if (event.target.name !== "modalidad") return;
    hint.textContent = mode() === "Entrevista asistida"
      ? "Antes de tomar notas, acuerda con la persona qué se puede registrar. Distingue su relato de tus observaciones."
      : "Escribe en primera persona. Puedes decir que un dato no lo recuerdas.";
  });

  form.addEventListener("input", (event) => {
    if (event.target instanceof HTMLTextAreaElement) {
      event.target.setCustomValidity("");
    }
    status.textContent = "";
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    for (const field of fields) {
      field.setCustomValidity(field.required && !field.value.trim() ? "Escribe una respuesta para continuar." : "");
    }
    if (!form.reportValidity()) return;

    const text = [
      "Nasus Criterio",
      mode(),
      ...fields.map((field) => `${field.labels[0].textContent.trim()}\n${field.value.trim() || "Sin respuesta"}`),
    ].join("\n\n");
    const url = URL.createObjectURL(new Blob([text + "\n"], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "nasus-conversacion-de-aporte.txt";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    status.textContent = "Relato descargado. Acuerda con Oscar el canal para entregarlo.";
  });

  download.disabled = false;
})();
