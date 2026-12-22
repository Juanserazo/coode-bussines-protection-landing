import { messageForApiError } from "./api-messages";
import { createPublicDiagnostics } from "./public-diagnostic";
import { createOnboarding, type OperationsWebAsset } from "./onboarding";

type Session = {
  username: string; company: string | null; is_staff: boolean;
  role: "owner" | "viewer" | null; account_url: string | null;
};
type Observation = {
  id: number; version: string; observed_at: string; status_label: string; reason: string;
  expired: boolean; report_url: string;
};
type Asset = {
  id: number; name: string; company: string; scenario: string; revoked: boolean; latest: Observation | null;
};
type AssetDetail = Asset & {
  can_manage: boolean; history: Observation[];
  alerts: { opened_version: string; closed_version: string | null }[];
  woocommerce_inventory?: {
    id: number; observed_at: string; php_version: string; wordpress_version: string; woocommerce_version: string;
    active_plugins: { key: string; name: string; version: string | null }[];
    evaluation?: { notice_id: string; label: string; action: string; test_only: true } | null;
    report_url?: string | null;
  } | null;
  woocommerce_reports?: { observed_at: string; label: string; report_url: string }[];
};
type Operations = { assets: Asset[]; companies: string[]; open_alerts: number; web_assets: OperationsWebAsset[] };
type Connection = { id: number; token: string | null; ingest_url: string };

class ApiError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

const portal = document.querySelector<HTMLElement>("[data-area]")!;
const isOperations = portal.dataset.area === "operations";
const access = document.getElementById("access")!;
const workspace = document.getElementById("workspace")!;
const exit = document.getElementById("sign-out") as HTMLButtonElement;
const summary = document.getElementById("workspace-summary")!;
const list = document.getElementById("asset-list")!;
const detail = document.getElementById("asset-detail")!;
const message = document.getElementById("portal-message")!;
const storeForm = document.getElementById("connect-store");
const navigation = document.getElementById("portal-navigation");
const navigationLinks = [...document.querySelectorAll<HTMLAnchorElement>("[data-portal-link]")];
const panels = [...document.querySelectorAll<HTMLElement>("[data-portal-panel]")];
const companyName = document.getElementById("company-profile-name");
const renameForm = document.querySelector<HTMLFormElement>("#rename-company");
let hasCompany = false;
let selectedAsset: number | undefined;
let displayedReading = "";

async function api<T>(path: string, data?: object): Promise<T> {
  let response: Response;
  try {
    response = await fetch("/api" + path, data ? {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data),
    } : {});
  } catch {
    throw new ApiError("No pudimos conectar con el servicio de COODE.", 0);
  }
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const code: unknown = payload?.code ?? (response.status === 422 ? "invalid_request" : undefined);
    throw new ApiError(messageForApiError(code), response.status);
  }
  if (payload === null) throw new ApiError("El servicio de COODE devolvió una respuesta incompleta.", response.status);
  return payload as T;
}

function showError(error: unknown) {
  message.textContent = error instanceof ApiError ? error.message : "No pudimos conectar con el servicio de COODE.";
}

function item<K extends keyof HTMLElementTagNameMap>(tag: K, text: string, css?: string) {
  const element = document.createElement(tag);
  element.textContent = text;
  if (css) element.className = css;
  return element;
}

function button(text: string, action: () => Promise<void>) {
  const element = item("button", text, "button button-outline");
  element.type = "button";
  element.addEventListener("click", async () => {
    element.disabled = true;
    message.textContent = "";
    try { await action(); }
    catch (error) { showError(error); }
    finally { element.disabled = false; }
  });
  return element;
}

const onboarding = createOnboarding({ api, item, button, showError });
const publicDiagnostics = createPublicDiagnostics({ api, item, button });

function pdf(observation: Pick<Observation, "report_url">, label: string) {
  const link = item("a", label);
  link.href = observation.report_url;
  link.target = "_blank";
  link.rel = "noopener";
  return link;
}

function currentStatus(asset: Asset) {
  if (asset.revoked) return "Autorización revocada";
  if (asset.latest?.expired) return "Evidencia vencida";
  return asset.latest?.status_label ?? (asset.scenario ? "Esperando inventario" : "Fuente de inventario autorizada");
}

function displayList(assets: Asset[]) {
  list.replaceChildren();
  for (const asset of assets) {
    const card = item("section", "", "portal-card");
    card.append(
      item("h3", asset.name),
      item("p", isOperations ? `${asset.company} · ${currentStatus(asset)}` : currentStatus(asset), "portal-meta"),
      button(`Ver ${asset.name}`, () => selectAsset(asset.id)),
    );
    list.append(card);
  }
  if (assets.length === 0) list.append(item("p", "Aún no hay tiendas conectadas.", "portal-meta"));
}

function displayAsset(asset: AssetDetail, connection?: Connection) {
  detail.hidden = false;
  const inventory = asset.woocommerce_inventory;
  detail.replaceChildren(
    item("h2", asset.name),
    item("p", inventory ? "Inventario de WooCommerce recibido" : currentStatus(asset), "portal-meta"),
  );
  if (connection?.token) {
    detail.append(
      item("p", "Copia la clave ahora y configúrala como Bearer en tu fuente de inventario."),
      item("code", connection.token),
      item("p", `Endpoint autorizado ${connection.ingest_url}`, "portal-meta"),
      item("p", `Para WooCommerce, usa el identificador de tienda ${asset.id} al enviar el inventario.`, "portal-meta"),
    );
  }
  if (inventory) {
    const section = item("section", "", "portal-detail");
    section.append(
      item("h3", "Inventario de WooCommerce"),
      item("p", `Leído el ${new Date(inventory.observed_at).toLocaleString("es-CO")}`, "portal-meta"),
      item("p", `PHP ${inventory.php_version} · WordPress ${inventory.wordpress_version} · WooCommerce ${inventory.woocommerce_version}`),
      item("h4", "Plugins activos"),
    );
    const plugins = item("ul", "");
    for (const plugin of inventory.active_plugins) {
      plugins.append(item("li", `${plugin.name} · ${plugin.version ?? "versión sin confirmar"}`));
    }
    section.append(plugins);
    detail.append(section);
    if (inventory.evaluation && inventory.report_url) {
      const result = item("section", "", "portal-card portal-detail");
      const reportLink = pdf({ report_url: inventory.report_url }, "Abrir informe de la tienda (PDF)");
      reportLink.className = "button button-outline";
      result.append(
        item("h3", "Resultado de la revisión"),
        item("p", `Boletín de prueba ${inventory.evaluation.notice_id}`, "portal-meta"),
        item("h4", inventory.evaluation.label),
        item("p", inventory.evaluation.action),
        item("p", "Este escenario es una simulación y no indica una vulnerabilidad real.", "portal-meta"),
        reportLink,
      );
      detail.append(result);
    }
    const previousReports = asset.woocommerce_reports?.filter((report) => report.report_url !== inventory.report_url);
    if (previousReports?.length) {
      const reports = item("ul", "");
      for (const report of previousReports) {
        const row = item("li", `${new Date(report.observed_at).toLocaleString("es-CO")} · ${report.label} · `);
        row.append(pdf(report, "Ver PDF"));
        reports.append(row);
      }
      detail.append(item("h3", "Informes anteriores de la tienda"), reports);
    }
  }
  if (asset.latest) {
    detail.append(
      item("p", asset.latest.reason),
      item("p", `Versión observada ${asset.latest.version || "sin confirmar"}`),
      pdf(asset.latest, "Abrir el informe más reciente"),
    );
  }
  if (asset.alerts.length) {
    detail.append(item("h3", "Avisos y correcciones"));
    const alerts = item("ul", "");
    for (const alert of asset.alerts) {
      alerts.append(item("li", alert.closed_version
        ? `Corrección verificada con la versión ${alert.closed_version}.`
        : `Aviso abierto para la versión ${alert.opened_version}. Responsable: administrador de la tienda.`));
    }
    detail.append(alerts);
  }
  if (asset.history.length) {
    detail.append(item("h3", "Historial de diagnósticos"));
    const history = item("ul", "");
    asset.history.forEach((observation, index) => {
      const row = item("li", `${new Date(observation.observed_at).toLocaleString("es-CO")} · ${observation.status_label} · `);
      row.append(pdf(observation, index === asset.history.length - 1 ? "Ver PDF inicial" : "Ver PDF"));
      history.append(row);
    });
    detail.append(history);
  }
  const actions = item("div", "", "actions");
  actions.append(button("Actualizar estado", () => selectAsset(asset.id)));
  if (asset.can_manage) {
    if (asset.scenario === "affected" && asset.latest?.version !== "2.0.0") {
      actions.append(button("Simular actualización de la fuente", async () => {
        await api(`/assets/${asset.id}/demo-update`, {});
        await refreshWorkspace();
        await selectAsset(asset.id);
      }));
    }
    actions.append(button("Revocar autorización", async () => {
      await api(`/assets/${asset.id}/revoke`, {});
      await refreshWorkspace();
      await selectAsset(asset.id);
    }));
  }
  detail.append(actions);
}

async function selectAsset(assetId: number, connection?: Connection, automatic = false) {
  if (!automatic) selectedAsset = assetId;
  const asset = await api<AssetDetail>(`/assets/${assetId}`);
  if (selectedAsset !== assetId) return;
  const reading = `${assetId}:${asset.latest?.id}:${asset.latest?.expired}:${asset.woocommerce_inventory?.id}:${asset.revoked}`;
  if (!automatic || displayedReading !== reading) {
    displayedReading = reading;
    displayAsset(asset, connection);
  }
}

function displayPanel(moveFocus = false) {
  const requested = location.hash.slice(1);
  const available = navigation?.hidden === false;
  const allowed = (id: string | undefined) => id === "cuenta" || (hasCompany ? id !== "registro" : id === "registro");
  const active = panels.find((panel) => panel.id === requested && allowed(panel.id))
    ?? panels.find((panel) => panel.id === (hasCompany ? "resumen" : "registro"));
  for (const panel of panels) panel.hidden = !available || panel !== active;
  for (const link of navigationLinks) {
    link.hidden = !allowed(link.dataset.portalLink);
    if (link.dataset.portalLink === active?.id) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  if (moveFocus && available && active && active.id === requested) active.focus();
}

window.addEventListener("hashchange", () => displayPanel(true));

function showCompany(user: Session) {
  const role = user.role === "owner" ? "Propietario" : user.role === "viewer" ? "Solo lectura" : "Sin empresa";
  summary.textContent = user.company ?? user.username;
  if (companyName) companyName.textContent = user.company ?? "";
  if (renameForm) {
    renameForm.hidden = user.role !== "owner";
    const input = renameForm.elements.namedItem("company_name") as HTMLInputElement;
    input.value = user.company ?? "";
  }
  const username = document.getElementById("profile-username");
  const profileRole = document.getElementById("profile-role");
  const workspaceRole = document.getElementById("workspace-role");
  const overviewAction = document.getElementById("overview-action");
  const accountLink = document.querySelector<HTMLAnchorElement>("#manage-account");
  if (username) username.textContent = user.username;
  if (profileRole) profileRole.textContent = role;
  if (workspaceRole) workspaceRole.textContent = role;
  if (overviewAction) overviewAction.textContent = user.role === "owner" ? "Nuevo diagnóstico" : "Ver diagnósticos";
  if (accountLink) {
    accountLink.hidden = !user.account_url;
    if (user.account_url) accountLink.href = user.account_url;
    else accountLink.removeAttribute("href");
  }
}

function showAccess() {
  selectedAsset = undefined;
  displayedReading = "";
  list.replaceChildren();
  detail.replaceChildren();
  detail.hidden = true;
  void onboarding.refresh(null);
  void publicDiagnostics.refresh(null);
  if (navigation) navigation.hidden = true;
  hasCompany = false;
  displayPanel();
  workspace.hidden = true;
  exit.hidden = true;
  access.hidden = false;
}

async function refreshWorkspace() {
  let user: Session;
  try { user = await api<Session>("/session"); }
  catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error;
    showAccess();
    return;
  }
  if (user.is_staff && !isOperations) {
    window.location.assign(portal.dataset.operationsUrl!);
    return;
  }
  exit.hidden = false;
  access.hidden = true;
  if (isOperations && !user.is_staff) {
    workspace.hidden = true;
    message.textContent = "La consola requiere una cuenta interna de COODE.";
    return;
  }
  if (isOperations) {
    const operations = await api<Operations>("/operations");
    summary.textContent = `${operations.companies.length} empresas · ${operations.open_alerts} casos abiertos`;
    if (operations.companies.length) summary.append(item("p", operations.companies.join(" · ")));
    displayList(operations.assets);
    onboarding.displayOperations(operations.web_assets);
  } else {
    showCompany(user);
    hasCompany = Boolean(user.company);
    if (storeForm) storeForm.hidden = user.role !== "owner";
    if (navigation) navigation.hidden = false;
    displayPanel();
    await onboarding.refresh(user.role);
    await publicDiagnostics.refresh(user.role);
    if (user.company) displayList(await api<Asset[]>("/assets"));
    else list.replaceChildren();
  }
  workspace.hidden = false;
}

function bindForm(id: string, submit: (data: FormData) => Promise<void>) {
  const form = document.getElementById(id);
  if (!(form instanceof HTMLFormElement)) return;
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const control = form.querySelector("button")!;
    control.disabled = true;
    message.textContent = "";
    try {
      await submit(new FormData(form));
      form.reset();
    } catch (error) { showError(error); }
    finally { control.disabled = false; }
  });
}

bindForm("register-company", async (data) => {
  await api("/register", Object.fromEntries(data));
  await refreshWorkspace();
});
bindForm("join-company", async (data) => {
  await api("/team/join", Object.fromEntries(data));
  await refreshWorkspace();
});
bindForm("add-web-asset", async (data) => {
  const asset = await api<{ id: number }>("/web-assets", {
    hostname: data.get("hostname"), authorized: data.has("authorized"),
  });
  await onboarding.loadDomains(true, asset.id);
});
renameForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = renameForm.querySelector<HTMLButtonElement>("button")!;
  const feedback = document.getElementById("company-profile-message")!;
  if (button.disabled) return;
  button.disabled = true;
  feedback.textContent = "";
  try {
    const saved = await api<Session>("/company/name", Object.fromEntries(new FormData(renameForm)));
    showCompany(saved);
    feedback.textContent = "Nombre actualizado.";
  } catch (error) {
    feedback.textContent = error instanceof ApiError ? error.message : "No se pudo guardar el nombre.";
  } finally {
    button.disabled = false;
  }
});

bindForm("connect-store", async (data) => {
  const connection = await api<Connection>("/assets", {
    ...Object.fromEntries(data), authorized: data.has("authorized"),
  });
  await refreshWorkspace();
  await selectAsset(connection.id, connection);
});
exit.addEventListener("click", async () => {
  try {
    const result = await api<{ logout_url: string | null }>("/logout", {});
    showAccess();
    if (result.logout_url) window.location.assign(result.logout_url);
    else message.textContent = "Sesión local cerrada.";
  } catch (error) { showError(error); }
});

void refreshWorkspace().catch((error: unknown) => {
  showAccess();
  showError(error);
});
window.setInterval(() => {
  if (document.hidden || selectedAsset === undefined) return;
  void selectAsset(selectedAsset, undefined, true).catch((error: unknown) => {
    if (error instanceof ApiError && error.status === 401) showAccess();
    showError(error);
  });
}, 15_000);
