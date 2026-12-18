import { readFile } from "node:fs/promises";

const timestamp = "2026-01-12T12:00:00+00:00";
const pdf = new URL("../public/assets/diagnostico-example-com.pdf", import.meta.url);
const loginPage = `<!doctype html>
  <html lang="en"><title>Test identity provider</title>
  <form method="post"><label>Username <input name="username" required></label>
  <button type="submit">Sign in</button></form></html>`;

export async function installPortalFixture(page, baseURL) {
  let user;
  let company;
  let asset;
  let publishedTxt;
  let generation = 0;
  const diagnostics = [];
  // Start a new browser navigation so each fixture request is intercepted independently.
  const redirect = (route, location) => route.fulfill({
    contentType: "text/html",
    body: '<!doctype html><meta http-equiv="refresh" content="0; url=' + location + '">',
  });
  const sendPdf = async (route) => route.fulfill({ contentType: "application/pdf", body: await readFile(pdf) });

  function session() {
    return { username: user, is_staff: false, company, role: company ? "owner" : null, account_url: null };
  }

  await page.route("**/__e2e/provider*", async (route) => {
    if (route.request().method() === "GET") return route.fulfill({ contentType: "text/html", body: loginPage });
    const form = new URLSearchParams(route.request().postData());
    return redirect(route, "/api/auth/callback?code=" + encodeURIComponent(form.get("username")));
  });

  await page.route("**/__e2e/dns", async (route) => {
    publishedTxt = route.request().postDataJSON().value;
    await route.fulfill({ json: { published: true } });
  });

  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    const isPost = request.method() === "POST";
    const reply = (json, status = 200) => route.fulfill({ status, json });

    if (path === "/api/auth/login") return redirect(route, "/__e2e/provider");
    if (path === "/api/auth/callback") {
      user = url.searchParams.get("code");
      return redirect(route, new URL("portal/", baseURL).pathname);
    }
    if (!user) return reply({ code: "session_required", detail: "Sign in to Seguridad 360." }, 401);
    if (path === "/api/session") return reply(session());
    if (path === "/api/logout") {
      user = undefined;
      return reply({ signed_out: true, logout_url: null });
    }
    if (path === "/api/register") {
      company = request.postDataJSON().company_name;
      return reply(session(), 201);
    }
    if (path === "/api/team") return reply({ members: [], invitations: [] });
    if (path === "/api/assets") return reply([]);
    if (path === "/api/public-diagnostics" && !isPost) return reply(diagnostics);
    if (path === "/api/public-diagnostics") {
      const body = request.postDataJSON();
      const result = {
        id: 1, observed_at: timestamp, fecha_utc: timestamp, dominio: body.domain, sitio: body.web_host || body.domain,
        report_url: "/api/public-diagnostics/1/pdf",
        hallazgos: body.controls.map((control) => ({
          control: control.toUpperCase(), control_id: control, estado: "verificado", objetivo: body.domain,
          evidencia: "Evidencia del diagnóstico de prueba.", accion: "", verificacion: "", codigo_motivo: null,
        })),
      };
      diagnostics.push(result);
      return reply(result, 201);
    }
    if (path === "/api/public-diagnostics/1/pdf" || path === "/api/web-reports/1") return sendPdf(route);
    if (path === "/api/web-assets" && !isPost) return reply(asset ? [asset] : []);
    if (path === "/api/web-assets") {
      const { hostname } = request.postDataJSON();
      asset = {
        id: 1, hostname, verified_at: null, revoked_at: null, selection: null, certificate_history: [],
        challenge: { name: "_coode-verification." + hostname, value: "coode=e2e-" + ++generation },
      };
      return reply(asset, 201);
    }
    if (path === "/api/web-assets/1/verify") {
      if (!publishedTxt) return reply({ code: "dns_txt_missing", detail: "The TXT record was not found." }, 409);
      if (publishedTxt !== asset.challenge.value) {
        return reply({ code: "dns_txt_mismatch", detail: "The TXT record does not contain the expected value." }, 409);
      }
      asset.verified_at = timestamp;
      asset.challenge = null;
      return reply(asset);
    }
    if (path === "/api/web-assets/1/selection") {
      const { mode, controls } = request.postDataJSON();
      asset.selection = {
        mode, controls, confirmed_at: timestamp,
        certificate_result: {
          observed_at: timestamp, status: "verificado", evidence: "Certificado válido.",
          action: "", verification: "", reason_code: "tls_certificate_valid", report_url: "/api/web-reports/1",
        },
      };
      return reply(asset, 201);
    }
    if (path === "/api/web-assets/1/revoke") {
      asset.revoked_at = timestamp;
      return reply(asset);
    }
    if (path === "/api/web-assets/1/reauthorize") {
      asset.certificate_history = [asset.selection.certificate_result];
      asset.selection = null;
      asset.verified_at = null;
      asset.revoked_at = null;
      asset.challenge = { name: "_coode-verification." + asset.hostname, value: "coode=e2e-" + ++generation };
      return reply(asset);
    }
    throw new Error("Unhandled API fixture for " + request.method() + " " + path);
  });
}
