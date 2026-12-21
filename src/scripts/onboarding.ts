type CertificateResult = {
  status: string; evidence: string; action: string; verification: string; reason_code: string;
  observed_at: string; report_url: string;
};
type WebAsset = {
  id: number; hostname: string; verified_at: string | null; revoked_at: string | null;
  challenge: { name: string; value: string } | null;
  certificate_history?: CertificateResult[];
  selection: {
    controls: string[]; mode: string; confirmed_at: string; certificate_result: CertificateResult | null;
  } | null;
};
type Team = {
  members: { id: number; username: string }[];
  invitations: { id: number; expires_at: string }[];
};
export type OperationsWebAsset = WebAsset & { company: string };

type PortalActions = {
  api: <T>(path: string, data?: object) => Promise<T>;
  item: <K extends keyof HTMLElementTagNameMap>(tag: K, text: string, css?: string) => HTMLElementTagNameMap[K];
  button: (text: string, action: () => Promise<void>) => HTMLButtonElement;
  showError: (error: unknown) => void;
};

const controls = [
  { id: "C04", title: "Certificado y vigencia", schedule: "diaria" },
  { id: "C05", title: "Respuesta de la portada", schedule: "cada 15 minutos" },
  { id: "C17", title: "Texto esperado en la página", schedule: "cada hora" },
  { id: "C15", title: "Destino seguro por HTTPS", schedule: "diaria" },
];

function status(asset: WebAsset) {
  if (asset.revoked_at) return "Autorización revocada";
  return asset.verified_at ? "Verificado" : "Pendiente de verificación";
}

function modeLabel(mode: string) {
  return mode === "watch" ? "Vigilar según cada prueba" : "Una vez";
}

function controlsLabel(ids: string[]) {
  return controls.filter(({ id }) => ids.includes(id)).map(({ title }) => title).join(", ");
}

export function createOnboarding({ api, item, button, showError }: PortalActions) {
  const domains = document.getElementById("web-onboarding");
  const list = document.getElementById("web-assets");
  const register = document.querySelector<HTMLDetailsElement>("#register-domain");
  const retiredDomains = document.querySelector<HTMLDetailsElement>("#retired-domains");
  const retiredList = document.getElementById("retired-domain-list");
  const team = document.getElementById("team-onboarding");
  const teamList = document.getElementById("team-members");
  const code = document.getElementById("invite-code");
  const invite = document.getElementById("invite-member");

  function selectionForm(asset: WebAsset) {
    const form = item("form", "", "portal-fields portal-selection");
    const heading = item("h4", "Revisa el certificado del sitio");
    heading.tabIndex = -1;
    const options = item("details", "", "portal-review-options");
    const checks = item("fieldset", "", "portal-options");
    checks.append(item("legend", "Otros controles web"));
    const current = asset.selection;

    function controlOption(id: string, title: string) {
      const label = item("label", "", "portal-permission");
      const input = item("input", "");
      input.type = "checkbox";
      input.name = "controls";
      input.value = id;
      input.checked = current?.controls.includes(id) ?? id === "C04";
      label.append(input, title);
      return label;
    }

    for (const { id, title } of controls.filter(({ id }) => id !== "C04")) {
      checks.append(controlOption(id, title));
    }

    const timing = item("fieldset", "", "portal-options");
    timing.append(item("legend", "Frecuencia"));
    for (const mode of ["once", "watch"]) {
      const label = item("label", "", "portal-permission");
      const input = item("input", "");
      input.type = "radio";
      input.name = "mode";
      input.value = mode;
      input.checked = mode === (current?.mode ?? "once");
      label.append(input, modeLabel(mode));
      timing.append(label);
    }

    options.append(
      item("summary", "Otros controles y vigilancia"),
      item("p", "Puedes guardar estas opciones como parte del alcance. Su ejecución aún está pendiente.", "portal-meta"),
      checks, timing,
    );
    options.open = Boolean(current && (current.mode === "watch" || current.controls.some((id) => id !== "C04")));

    const preview = item("p", "", "portal-meta");
    const action = item("button", "", "button");
    action.type = "submit";
    const feedback = item("p", "", "portal-feedback");
    feedback.setAttribute("role", "status");
    let submitting = false;

    function readSelection() {
      const data = new FormData(form);
      const selected = data.getAll("controls").map(String);
      const mode = String(data.get("mode"));
      return { selected, mode, runsCertificate: mode === "once" && selected.includes("C04") };
    }

    function updatePreview() {
      if (submitting) return;
      const { selected, mode, runsCertificate } = readSelection();
      const pending = selected.filter((id) => !runsCertificate || id !== "C04");
      const detail = mode === "watch"
        ? controls.filter(({ id }) => pending.includes(id)).map(({ title, schedule }) => title + " (" + schedule + ")").join(", ")
        : controlsLabel(pending);
      const next = runsCertificate ? "Una vez · " + asset.hostname + " · El resultado y el PDF aparecerán aquí." : "";
      const later = detail
        ? (mode === "watch" ? "Vigilancia propuesta: " : "Controles pendientes de ejecución: ") + detail + "."
        : "";
      preview.textContent = [next, later].filter(Boolean).join(" ");
      action.textContent = runsCertificate ? "Ejecutar revisión del certificado" : "Guardar selección";
      action.disabled = selected.length === 0;
      feedback.textContent = selected.length ? "" : "Elige al menos un control.";
    }

    form.addEventListener("change", updatePreview);
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (action.disabled) return;
      const { selected, mode, runsCertificate } = readSelection();
      submitting = true;
      action.disabled = true;
      feedback.textContent = runsCertificate ? "Comprobando el certificado y preparando el PDF…" : "Guardando selección…";
      try {
        const saved = await api<WebAsset>("/web-assets/" + asset.id + "/selection", { controls: selected, mode });
        replaceDomain(form, saved, saved.selection?.certificate_result ? ".portal-certificate h4" : "h3");
      } catch (error) {
        feedback.textContent = error instanceof Error ? error.message : "No se pudo completar la revisión. Inténtalo de nuevo.";
      } finally {
        submitting = false;
        action.disabled = readSelection().selected.length === 0;
      }
    });

    form.append(
      heading, controlOption("C04", "Certificado y vigencia"),
      item("p", "COODE comprueba si el certificado HTTPS es válido para este dominio, si es de confianza y cuándo vence.", "portal-meta"),
      options, preview, action, feedback,
    );
    updatePreview();
    return form;
  }

  function replaceDomain(previous: HTMLElement, asset: WebAsset, focusTarget: string) {
    const updated = renderDomain(asset, true);
    previous.closest(".portal-domain")?.replaceWith(updated);
    updated.querySelector<HTMLElement>(focusTarget)?.focus();
  }

  function renderChallenge(asset: WebAsset, challenge: NonNullable<WebAsset["challenge"]>) {
    const panel = item("section", "", "portal-dns");
    const heading = item("h4", "Confirma que administras este dominio");
    heading.tabIndex = -1;
    const record = item("dl", "", "portal-dns-record");
    const feedback = item("p", "", "portal-feedback");
    feedback.setAttribute("role", "status");
    for (const [label, value] of [["Tipo", "TXT"], ["Nombre", challenge.name], ["Valor", challenge.value]]) {
      const field = item("dd", "");
      field.append(item("code", value));
      if (label !== "Tipo" && navigator.clipboard) {
        field.append(button("Copiar " + label.toLowerCase(), async () => {
          try {
            await navigator.clipboard.writeText(value);
            feedback.textContent = label + " copiado.";
          } catch {
            feedback.textContent = "Selecciona el texto y cópialo manualmente.";
          }
        }));
      }
      record.append(item("dt", label), field);
    }
    const verify = button("Comprobar registro DNS", async () => {
      feedback.textContent = "Buscando el registro TXT…";
      try {
        const verified = await api<WebAsset>("/web-assets/" + asset.id + "/verify", {});
        replaceDomain(panel, verified, ".portal-selection h4");
      } catch (error) {
        feedback.textContent = error instanceof Error ? error.message : "No se pudo consultar el DNS. Inténtalo de nuevo.";
      }
    });
    verify.classList.remove("button-outline");
    panel.append(
      heading,
      item("p", "En el panel donde administras el DNS del dominio, añade este registro TXT y guarda los cambios."),
      record,
      item("p", "Si otra persona administra el DNS, envíale estos datos. Después vuelve aquí y comprueba el registro.", "portal-meta"),
      verify, feedback,
    );
    return panel;
  }

  function renderCertificate(result: CertificateResult) {
    const panel = item("section", "", "portal-certificate");
    const heading = item("h4", "Certificado y vigencia · " + result.status);
    heading.tabIndex = -1;
    const date = new Date(result.observed_at).toLocaleString("es-CO");
    const pdf = item("a", "Abrir informe PDF", "button button-outline");
    pdf.href = result.report_url;
    pdf.target = "_blank";
    pdf.rel = "noopener";
    panel.append(heading, item("p", "Fecha de revisión " + date, "portal-meta"));
    if (result.reason_code === "tls_certificate_invalid") {
      panel.append(item("p", "La conexión no pudo validar el certificado presentado por el sitio."));
      const technical = item("details", "", "portal-review-options");
      technical.append(item("summary", "Ver detalle técnico"), item("p", result.evidence));
      panel.append(technical);
    } else {
      panel.append(item("p", result.evidence));
    }
    if (result.action) panel.append(item("p", result.action));
    if (result.verification) panel.append(item("p", result.verification));
    panel.append(pdf);
    return panel;
  }

  function renderDomain(asset: WebAsset, owner: boolean) {
    const row = item("article", "", "portal-domain");
    const heading = item("h3", asset.hostname);
    heading.tabIndex = -1;
    row.dataset.domainId = String(asset.id);
    const verification = asset.verified_at && !asset.revoked_at ? "Control del dominio acreditado por DNS" : status(asset);
    row.append(heading, item("p", verification, "portal-meta"));
    if (asset.challenge) row.append(renderChallenge(asset, asset.challenge));
    if (asset.selection) {
      const result = asset.selection.certificate_result;
      if (!result) {
        row.append(item("p", "Selección guardada · " + modeLabel(asset.selection.mode) + " · " + controlsLabel(asset.selection.controls)));
      }
      if (result) row.append(renderCertificate(result));
      const pending = asset.selection.controls.filter((control) => !result || control !== "C04");
      if (pending.length) row.append(item("p", "Ejecución pendiente · " + controlsLabel(pending), "portal-meta"));
    }
    if (owner && asset.verified_at && !asset.revoked_at) {
      const form = selectionForm(asset);
      if (asset.selection?.certificate_result) {
        const repeat = item("details", "", "portal-review-options");
        repeat.append(item("summary", "Hacer otra revisión"), form);
        row.append(repeat);
      } else row.append(form);
    }
    if (asset.certificate_history?.length) {
      const history = item("details", "", "portal-review-options");
      const links = item("ul", "");
      for (const result of asset.certificate_history) {
        const entry = item("li", "");
        const link = item("a", "Informe del " + new Date(result.observed_at).toLocaleString("es-CO"));
        link.href = result.report_url;
        link.target = "_blank";
        link.rel = "noopener";
        entry.append(link);
        links.append(entry);
      }
      history.append(item("summary", "Informes anteriores"), links);
      row.append(history);
    }
    if (owner) {
      const settings = item("details", "", "portal-domain-settings");
      if (asset.revoked_at) {
        settings.append(
          item("summary", "Volver a autorizar"),
          item("p", "Si tienes permiso para revisar este dominio, genera un TXT nuevo y compruébalo en tu proveedor DNS.", "portal-meta"),
          button("Confirmar autorización y generar TXT", async () => {
            await api("/web-assets/" + asset.id + "/reauthorize", { authorized: true });
            await loadDomains(true, asset.id);
          }),
        );
      } else {
        settings.append(
          item("summary", "Gestionar autorización"),
          item("p", "Retira el dominio de los activos y conserva sus informes.", "portal-meta"),
          button("Retirar dominio", async () => {
            await api("/web-assets/" + asset.id + "/revoke", {});
            await loadDomains(true, asset.id, true);
          }),
        );
      }
      row.append(settings);
    }
    return row;
  }

  async function loadDomains(owner: boolean, movedId?: number, wasRetired = false) {
    if (!list) return;
    const assets = await api<WebAsset[]>("/web-assets");
    const active = assets.filter((asset) => !asset.revoked_at);
    const retired = assets.filter((asset) => asset.revoked_at);
    const overview = document.getElementById("dashboard-domains");
    if (overview) {
      const verified = active.filter((asset) => asset.verified_at).length;
      overview.textContent = active.length ? verified + " acreditados de " + active.length + " activos" : "Aún no hay dominios activos.";
    }
    list.replaceChildren(...active.map((asset) => renderDomain(asset, owner)));
    if (retiredDomains) retiredDomains.hidden = retired.length === 0;
    retiredList?.replaceChildren(...retired.map((asset) => renderDomain(asset, owner)));
    if (!active.length && !owner) list.append(item("p", "No hay dominios activos.", "portal-meta"));
    if (register) {
      register.open = owner && active.length === 0 && retired.length === 0;
      const summary = register.querySelector("summary")!;
      summary.textContent = active.length ? "Añadir otro dominio" : "Añadir dominio";
    }
    if (movedId !== undefined) {
      const selector = '[data-domain-id="' + movedId + '"]';
      if (wasRetired && retiredDomains) {
        retiredDomains.open = true;
        retiredList?.querySelector<HTMLElement>(selector + " h3")?.focus();
      } else {
        list.querySelector<HTMLElement>(selector + " .portal-dns h4")?.focus();
      }
    }
  }

  async function loadTeam() {
    if (!teamList) return;
    const roster = await api<Team>("/team");
    const entries = roster.members.map((member) => {
      const row = item("li", member.username + " · Solo lectura ");
      row.append(button("Revocar acceso", async () => {
        await api("/team/members/" + member.id + "/revoke", {});
        await loadTeam();
      }));
      return row;
    });
    for (const invitation of roster.invitations) {
      const date = new Date(invitation.expires_at).toLocaleString("es-CO");
      const row = item("li", "Invitación pendiente · vence " + date + " ");
      row.append(button("Cancelar invitación", async () => {
        await api("/team/invitations/" + invitation.id + "/revoke", {});
        code?.replaceChildren();
        await loadTeam();
      }));
      entries.push(row);
    }
    const rows = item("ul", "", "portal-team");
    rows.append(...entries);
    teamList.replaceChildren(entries.length ? rows : item("p", "Aún no hay miembros invitados.", "portal-meta"));
  }

  if (invite) {
    invite.addEventListener("click", async () => {
      (invite as HTMLButtonElement).disabled = true;
      try {
        const issued = await api<{ code: string }>("/team/invitations", {});
        code?.replaceChildren(item("p", "Comparte este código de un solo uso por un canal privado."), item("code", issued.code));
        await loadTeam();
      } catch (error) { showError(error); }
      finally { (invite as HTMLButtonElement).disabled = false; }
    });
  }

  return {
    loadDomains,
    async refresh(role: "owner" | "viewer" | null) {
      if (domains) domains.hidden = !role;
      if (register) register.hidden = role !== "owner";
      if (team) team.hidden = role !== "owner";
      if (role !== "owner") {
        teamList?.replaceChildren();
        code?.replaceChildren();
      }
      if (role) await loadDomains(role === "owner");
      else {
        list?.replaceChildren();
        retiredList?.replaceChildren();
        if (retiredDomains) retiredDomains.hidden = true;
      }
      if (role === "owner") await loadTeam();
    },
    displayOperations(assets: OperationsWebAsset[]) {
      const target = document.getElementById("operations-web-assets");
      if (!target) return;
      const rows = item("ul", "", "portal-team");
      for (const asset of assets) {
        const scope = asset.selection ? " · " + modeLabel(asset.selection.mode) + " · " + controlsLabel(asset.selection.controls) : "";
        const row = item("li", asset.company + " · " + asset.hostname + " · " + status(asset) + scope);
        const result = asset.selection?.certificate_result;
        if (result) row.append(renderCertificate(result));
        rows.append(row);
      }
      target.replaceChildren(rows);
      if (!assets.length) target.append(item("p", "Aún no hay dominios registrados.", "portal-meta"));
    },
  };
}
