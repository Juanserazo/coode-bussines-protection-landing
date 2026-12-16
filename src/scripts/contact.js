const form = document.querySelector("#contact-form");
const contactStatus = document.querySelector("#contact-status");

if (form instanceof HTMLFormElement && contactStatus) {
  form.addEventListener("submit", (event) => {
    event.preventDefault();

    const fields = new FormData(form);
    /** @param {string} name */
    const readField = (name) => String(fields.get(name) ?? "").trim();
    const subject = "Solicitud de diagnóstico | COODE Bussines Protection";
    const message = [
      "Hola, equipo de COODE.",
      "",
      "Me interesa el piloto de seguridad de 30 días.",
      "",
      "Nombre: " + readField("name"),
      "Empresa: " + readField("company"),
      "Correo de trabajo: " + readField("email"),
      "",
      "¿En qué podemos ayudarte?",
      readField("message"),
    ].join("\r\n");

    contactStatus.textContent = "Revisa el borrador en tu aplicación de correo. Si no se abrió, puedes escribir a omar@coode.tech.";
    window.location.href = "mailto:omar@coode.tech?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(message);
  });
}
