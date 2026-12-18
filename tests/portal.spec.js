import { randomUUID } from "node:crypto";
import { env } from "node:process";
import { expect, test } from "@playwright/test";
import { installPortalFixture } from "./portal-fixture.js";

const live = Boolean(env.PORTAL_E2E_ORIGIN);
test.skip(!live && env.PUBLIC_PORTAL_ENABLED !== "true", "Build the portal before running its browser tests.");

test.beforeEach(async ({ page, baseURL }) => {
  if (!live) await installPortalFixture(page, baseURL);
});

async function signIn(page) {
  await page.goto("./portal/");
  await page.getByRole("link", { name: "Continuar con Keycloak" }).click();
  const username = "ci-" + randomUUID().replaceAll("-", "");
  await page.getByRole("textbox", { name: "Username" }).fill(username);
  await page.getByRole("button", { name: "Sign in" }).click();
  const registration = page.locator("#register-company");
  await registration.getByRole("textbox", { name: "Empresa" }).fill("Empresa de prueba");
  await registration.getByRole("button", { name: "Crear empresa" }).click();
  await expect(page.getByRole("heading", { name: "Resumen de seguridad" })).toBeVisible();
}

function portalTab(page, label) {
  return page.getByRole("navigation", { name: "Panel de mi empresa" }).getByRole("link", { name: label });
}

async function verifyPdf(page, link) {
  const href = await link.getAttribute("href");
  const pdf = await page.evaluate(async (url) => {
    const response = await fetch(url);
    const bytes = new Uint8Array(await response.arrayBuffer());
    return { status: response.status, type: response.headers.get("content-type"),
      signature: new TextDecoder().decode(bytes.slice(0, 5)) };
  }, href);
  expect(pdf).toEqual({ status: 200, type: "application/pdf", signature: "%PDF-" });
}

async function publishTxt(page, name, value) {
  const status = await page.evaluate(async (record) => {
    const response = await fetch("/__e2e/dns", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(record),
    });
    return response.status;
  }, { name, value });
  expect(status).toBe(200);
}

test("signs in, keeps the session on reload, and signs out", async ({ page }) => {
  await signIn(page);
  await portalTab(page, "Mi cuenta").click();
  await expect(page.getByRole("heading", { name: "Mi cuenta" })).toBeVisible();
  await expect(page.locator("#profile-role")).toHaveText("Propietario");
  await page.reload();
  await expect(page.getByRole("heading", { name: "Mi cuenta" })).toBeVisible();
  await page.getByRole("button", { name: "Salir", exact: true }).click();
  await expect(page.getByRole("link", { name: "Continuar con Keycloak" })).toBeVisible();
});

test("runs the selected public diagnostics and opens a PDF", async ({ page }) => {
  await signIn(page);
  await portalTab(page, "Diagnósticos").click();
  await page.getByLabel("Dominio de correo").fill("example.com");
  const completed = page.waitForResponse((response) =>
    response.url().endsWith("/api/public-diagnostics") && response.request().method() === "POST");
  await page.getByRole("button", { name: "Ejecutar diagnóstico" }).click();
  const response = await completed;
  expect(response.status()).toBe(201);
  expect((await response.json()).hallazgos.map((finding) => finding.control)).toEqual(["MX", "SPF", "DMARC", "TLS", "HTTPS"]);
  await expect(page.locator("#public-diagnostic-result h4")).toHaveCount(5);
  await verifyPdf(page, page.getByRole("link", { name: "Abrir informe PDF" }));
});

test("verifies, retires, and reauthorizes a domain with a new DNS challenge", async ({ page }) => {
  await signIn(page);
  await portalTab(page, "Dominios").click();
  const hostname = "portal-" + randomUUID().replaceAll("-", "") + ".example.com";
  const txtName = "_coode-verification." + hostname;
  await page.getByLabel("Dominio de tu sitio").fill(hostname);
  await page.getByLabel("Tengo autorización para revisar este dominio.").check();
  await page.getByRole("button", { name: "Añadir dominio" }).click();
  const txt = page.locator(".portal-dns-record code").last();
  const firstValue = await txt.innerText();
  await page.getByRole("button", { name: "Comprobar registro DNS" }).click();
  await expect(page.getByText("Todavía no encontramos el registro TXT. Revisa la publicación.")).toBeVisible();
  await publishTxt(page, txtName, firstValue);
  await page.getByRole("button", { name: "Comprobar registro DNS" }).click();
  await expect(page.getByText("Control del dominio acreditado por DNS")).toBeVisible();
  await page.getByRole("button", { name: "Ejecutar revisión del certificado" }).click();
  const pdf = page.getByRole("link", { name: "Abrir informe PDF" });
  const previousReport = await pdf.getAttribute("href");
  await verifyPdf(page, pdf);
  await page.getByText("Gestionar autorización", { exact: true }).click();
  await page.getByRole("button", { name: "Retirar dominio", exact: true }).click();
  await expect(page.locator("#retired-domain-list").getByRole("heading", { name: hostname, exact: true })).toBeVisible();
  await page.getByText("Volver a autorizar", { exact: true }).click();
  await page.getByRole("button", { name: "Confirmar autorización y generar TXT" }).click();
  await expect(txt).not.toHaveText(firstValue);
  const newValue = await txt.innerText();
  await page.getByRole("button", { name: "Comprobar registro DNS" }).click();
  await expect(page.getByText("El registro TXT no contiene el valor de verificación esperado.")).toBeVisible();
  await publishTxt(page, txtName, newValue);
  await page.getByRole("button", { name: "Comprobar registro DNS" }).click();
  await expect(page.getByText("Control del dominio acreditado por DNS")).toBeVisible();
  await page.getByText("Informes anteriores", { exact: true }).click();
  await expect(page.getByRole("link", { name: /Informe del/ })).toHaveAttribute("href", previousReport);
});
