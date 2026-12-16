import { expect, test } from "@playwright/test";

test("switches between the diagnostic and follow-up reports", async ({ page, request, baseURL }) => {
  await page.goto("./");
  const logo = new URL("assets/coode_icon.png", baseURL).pathname;
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute("href", logo);
  await expect(page.getByRole("banner").locator("img")).toHaveAttribute("src", logo);
  await expect(page.getByRole("contentinfo").locator("img")).toHaveAttribute("src", logo);
  await expect(await request.head(logo)).toBeOK();
  const comparison = page.getByRole("group", { name: "Selecciona un informe para comparar" });
  const diagnostic = comparison.getByRole("article", { name: "Diagnóstico inicial" });
  const followUp = comparison.getByRole("article", { name: "Seguimiento de correcciones" });

  await expect(comparison.getByRole("radio", { name: "Día 0 Antes" })).toBeChecked();
  await expect(diagnostic).toBeVisible();
  await expect(followUp).toBeHidden();
  await expect(diagnostic.getByText("Requiere revisión")).toHaveCount(2);
  const diagnosticPdf = new URL("assets/diagnostico-example-com.pdf", baseURL).pathname;
  const diagnosticCover = new URL("assets/diagnostico-portada.png", baseURL).pathname;
  await expect(diagnostic.getByRole("link", { name: "Abrir diagnóstico inicial PDF" })).toHaveAttribute("href", diagnosticPdf);
  await expect(diagnostic.getByRole("img")).toHaveAttribute("src", diagnosticCover);
  await expect(await request.head(diagnosticPdf)).toBeOK();
  await expect(await request.head(diagnosticCover)).toBeOK();

  await comparison.getByText("Después", { exact: true }).click();
  await expect(comparison.getByRole("radio", { name: "Día 30 Después" })).toBeChecked();
  await expect(diagnostic).toBeHidden();
  await expect(followUp).toBeVisible();
  await expect(followUp.getByText("Verificada", { exact: true })).toBeVisible();
  await expect(followUp.getByText("Reabierta", { exact: true })).toBeVisible();

  const followUpPdf = followUp.getByRole("link", { name: "Abrir seguimiento del día 30 PDF" });
  const followUpPath = new URL("assets/seguimiento-dia-30.pdf", baseURL).pathname;
  const followUpCover = new URL("assets/seguimiento-portada.png", baseURL).pathname;
  await expect(followUpPdf).toHaveAttribute("href", followUpPath);
  await expect(followUp.getByRole("img")).toHaveAttribute("src", followUpCover);
  await expect(await request.head(followUpCover)).toBeOK();
  const response = await request.head(followUpPath);
  await expect(response).toBeOK();
  expect(response.headers()["content-type"]).toMatch(/^application\/pdf\b/);

  await comparison.getByText("Antes", { exact: true }).click();
  await expect(diagnostic).toBeVisible();
  await expect(followUp).toBeHidden();
});

test("validates contact details and reaches the email draft handoff", async ({ page }) => {
  // The sandbox runs the real form while blocking the external mail handler.
  await page.route("**/contact-test", (route) => route.fulfill({
    contentType: "text/html; charset=utf-8",
    body: '<iframe title="Landing" src="./" sandbox="allow-scripts allow-same-origin allow-forms" style="width:100%;height:90vh"></iframe>',
  }));
  await page.goto("./contact-test");
  const landing = page.frameLocator('iframe[title="Landing"]');
  const form = landing.locator("#contact-form");
  const submit = form.getByRole("button", { name: "Preparar solicitud por correo" });
  const status = form.getByRole("status", { includeHidden: true });
  const email = form.getByRole("textbox", { name: "Correo de trabajo" });

  await form.getByRole("textbox", { name: "Nombre", exact: true }).fill("Persona de prueba");
  await form.getByRole("textbox", { name: "Empresa", exact: true }).fill("Empresa de ejemplo");
  const message = form.getByRole("textbox", { name: "¿En qué podemos ayudarte?" });

  await submit.click();
  await expect(form.locator('input[name="email"]:invalid')).toHaveCount(1);
  await expect(status).toBeEmpty();

  await email.fill("correo-invalido");
  await submit.click();
  await expect(form.locator('input[name="email"]:invalid')).toHaveCount(1);
  await expect(status).toBeEmpty();

  await email.fill("persona@example.com");
  await submit.click();
  await expect(form.locator('textarea[name="message"]:invalid')).toHaveCount(1);
  await expect(status).toBeEmpty();

  await message.fill("Queremos revisar el correo de example.com.");
  await submit.click();
  await expect(status).toContainText("Revisa el borrador en tu aplicación de correo");
});
