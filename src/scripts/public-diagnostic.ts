type Finding = {
  control: string; estado: string; evidencia: string; accion: string;
  verificacion: string; objetivo: string | null;
};
type Diagnostic = {
  id: number; dominio: string; sitio: string; observed_at: string;
  hallazgos: Finding[]; report_url: string;
};
type PortalActions = {
  api: <T>(path: string, data?: object) => Promise<T>;
  item: <K extends keyof HTMLElementTagNameMap>(tag: K, text: string, css?: string) => HTMLElementTagNameMap[K];
  button: (text: string, action: () => Promise<void>) => HTMLButtonElement;
};

export function createPublicDiagnostics({ api, item, button }: PortalActions) {
  const section = document.getElementById("public-diagnostic");
  const form = document.querySelector<HTMLFormElement>("#public-diagnostic-form");
  const feedback = document.getElementById("public-diagnostic-status");
  const results = document.getElementById("public-diagnostic-result");
  const history = document.getElementById("public-diagnostic-history");
  const historyList = document.getElementById("public-diagnostic-list");

  function render(result: Diagnostic, focus = false) {
    if (!results) return;
    const heading = item("h3", "Resultado del diagnóstico");
    heading.tabIndex = -1;
    const detail = item("p", result.dominio + " · " + result.sitio + " · " + date(result), "portal-meta");
    const pdf = item("a", "Abrir informe PDF", "button button-outline");
    pdf.href = result.report_url;
    pdf.target = "_blank";
    pdf.rel = "noopener";
    const rows = item("div", "", "portal-diagnostic-results");
    for (const finding of result.hallazgos) {
      const row = item("section", "", "portal-certificate");
      row.append(item("h4", finding.control + " · " + finding.estado));
      if (finding.objetivo) row.append(item("p", finding.objetivo, "portal-meta"));
      row.append(item("p", finding.evidencia));
      if (finding.accion) row.append(item("p", finding.accion));
      if (finding.verificacion) row.append(item("p", finding.verificacion));
      rows.append(row);
    }
    results.replaceChildren(heading, detail, pdf, rows);
    if (focus) heading.focus();
  }

  function date(result: Diagnostic) {
    return new Date(result.observed_at).toLocaleString("es-CO");
  }

  function renderHistory(items: Diagnostic[]) {
    if (!history || !historyList) return;
    history.hidden = items.length === 0;
    historyList.replaceChildren(...items.map((entry) => {
      const row = item("li", "");
      row.append(button(entry.dominio + " · " + date(entry), async () => render(entry, true)));
      return row;
    }));
  }

  function updateOverview(items: Diagnostic[]) {
    const overview = document.getElementById("dashboard-diagnostic");
    if (!overview) return;
    const latest = items[0];
    overview.textContent = latest ? latest.dominio + " · " + date(latest) : "Aún no hay un diagnóstico guardado.";
  }

  let recent: Diagnostic[] = [];
  if (form && feedback) {
    const submit = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (submit.disabled) return;
      const data = new FormData(form);
      const selected = data.getAll("controls");
      if (!selected.length) {
        feedback.textContent = "Elige al menos un control.";
        return;
      }
      submit.disabled = true;
      feedback.textContent = "Consultando los controles seleccionados…";
      try {
        const result = await api<Diagnostic>("/public-diagnostics", {
          domain: data.get("domain"), web_host: data.get("web_host"), controls: selected,
        });
        recent = [result, ...recent].slice(0, 10);
        updateOverview(recent);
        renderHistory(recent.slice(1));
        render(result, true);
        feedback.textContent = "";
      } catch (error) {
        feedback.textContent = error instanceof Error ? error.message : "No se pudo completar el diagnóstico.";
      } finally {
        submit.disabled = false;
      }
    });
  }

  return {
    async refresh(role: "owner" | "viewer" | null) {
      if (!section) return;
      section.hidden = role === null;
      if (form) form.hidden = role !== "owner";
      if (!role) {
        recent = [];
        results?.replaceChildren();
        renderHistory([]);
        return;
      }
      try {
        recent = await api<Diagnostic[]>("/public-diagnostics");
        updateOverview(recent);
        if (recent.length) render(recent[0]!);
        else results?.replaceChildren();
        renderHistory(recent.slice(1));
      } catch {
        if (feedback) feedback.textContent = "No pudimos cargar los diagnósticos de tu empresa.";
      }
    },
  };
}
