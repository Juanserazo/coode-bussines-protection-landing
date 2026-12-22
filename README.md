# COODE BUSSINES PROTECTION

Astro landing page for the 30-day security pilot for small and midsize businesses in Colombia and Mexico. The Spanish-language page includes a pilot timeline, a before-and-after comparison, two sample PDFs for `example.com`, and a contact form.

## Run locally

Install Node.js 22.23.4 or newer and npm 9.6.5 or newer. Open the repository in Visual Studio Code and use its integrated terminal.

```powershell
npm.cmd ci --include=dev
npm.cmd run dev
```

Open the [local landing](http://localhost:4321/). Press **Ctrl+C** to stop the server. In Bash, use `npm ci --include=dev` and `npm run dev`. The `npm.cmd` commands above bypass PowerShell's script execution restriction on `npm.ps1`.

To generate the static site, run `npm run build`. Use `npm run preview` to check the contents of `dist/` locally.

## Seguridad 360 portal

Start with the [backend repository](https://github.com/Juanserazo/coode_bussiness_protection). Its README documents Keycloak, Alembic, FastAPI and the database settings for PyCharm. Use revisions of both repositories that include the WooCommerce changes before testing the lab. Start Keycloak on `http://localhost:8080`, run the backend migrations, start FastAPI on `127.0.0.1:8766`, and then start Astro here.

**Entrar al portal** opens [the customer portal](http://localhost:4321/portal/). Use `localhost:4321` in the browser so the OpenID Connect callback matches. Sign in with Keycloak and create a company or join with a single-use invitation. The [operations console](http://localhost:4321/operacion/) needs a separate account with the operator role. The backend README explains how to grant the role locally. Use a separate browser session to demo the operator and a customer at the same time.

Astro proxies `/api` to FastAPI in development. Set `PORTAL_API_ORIGIN` before starting Astro if the API runs on another local port. The backend checks sessions and authorization before returning company data or PDFs.

| Portal section | What you can do |
| --- | --- |
| **Resumen** | Open the latest diagnosis, active domains or company profile. |
| **Diagnósticos** | Run a public MX, SPF, DMARC, TLS and HTTPS diagnosis on an authorized domain. Use `example.com` for a sample and optionally provide a separate web hostname. Open the PDF from the result or history. |
| **Dominios** | Register an authorized domain, verify its TXT record, run a one-time certificate review, retire it or reauthorize it. Previous reports are preserved. |
| **Empresa** | Edit the company name and manage read-only invitations and member access as the owner. |
| **Tiendas** | Connect an authorized source, view the latest inventory and open WooCommerce trial PDFs. For the synthetic C35 case, create a scenario A store and use **Simular actualización de la fuente** to check the correction. |
| **Mi cuenta** | See the current username and company role and open account management in Keycloak. The theme switch is saved in the browser. |

### WooCommerce and the demo

Open the [backend repository](https://github.com/Juanserazo/coode_bussiness_protection) on the matching revision and follow its `woocommerce_lab/README.md` to start the shop and collector. In **Tiendas**, register the lab store using **Fuente autorizada mediante clave**. The collector sends versions and active plugins to FastAPI. The store shows **Inventario de WooCommerce**, **Resultado de la revisión**, the latest PDF and links to previous reports. With the collector running, toggling a lab plugin produces a new inventory and a chart in the new PDF. The notice is fictional.

For a separate walkthrough of the three synthetic stores, follow the backend's `demo_stores/README.md`. Use the customer portal to show the case A closure and the operations console to confirm the same state.

For a hosted frontend, set `PUBLIC_PORTAL_ENABLED=true` at build time and route `/api` to FastAPI on the same origin. The GitHub Pages demo uses the default public-only build.

## Quality checks

GitHub Actions runs Astro type checking, ESLint, the static build, and Playwright on pull requests and pushes to `main`. Playwright starts its own preview of `dist/` and checks the contact form and report comparison in Chromium with desktop and mobile settings. CI also builds the portal and tests sign-in and sign-out, diagnosis with PDF download, and domain verification, retirement, and reauthorization. The landing suite uses deterministic API fixtures. The API repository runs the same portal tests against real FastAPI and an isolated database through its **Portal Browser Integration** workflow.

Run the same checks locally from the repository root.

```powershell
npm.cmd ci --include=dev
npm.cmd run check
npm.cmd run lint
npm.cmd run build
npx.cmd playwright install chromium
npm.cmd run test:e2e
```

On Linux, run `npx playwright install --with-deps chromium` if browser system dependencies are missing.

To run the portal browser tests locally from PowerShell:

```powershell
$env:PUBLIC_PORTAL_ENABLED = 'true'
npm.cmd run build
npx.cmd playwright install chromium
npm.cmd run test:e2e
Remove-Item Env:PUBLIC_PORTAL_ENABLED
```

You can set PLAYWRIGHT_CHANNEL to chrome to use an installed copy of Google Chrome. Use PORTAL_E2E_ORIGIN to point the portal suite at the API repository's browser integration server.

## Staging deployment

The staging branch publishes the Astro build to GitHub Pages on each push. In GitHub, select **Settings → Pages → Build and deployment → Source → GitHub Actions**. If the `github-pages` environment restricts deployment branches, allow `staging`.

The deployment workflow gets the public site URL from GitHub Pages and uses its path to build the site. Open the URL shown by the deploy job once it completes.

To run a local build and browser tests with the GitHub Pages path, use the following PowerShell commands after installing Chromium.

```powershell
$env:PAGES_SITE_URL = 'https://juanserazo.github.io/coode-bussines-protection-landing/'
npm run build
npm run test:e2e
Remove-Item Env:PAGES_SITE_URL
```

## Project files

- `src/components/SiteHeader.astro` contains the desktop navigation and mobile menu.
- `src/components/CallBooking.astro` opens the Colombia and Mexico WhatsApp options.

- `src/pages/index.astro` contains the page and contact form.
- `src/components/PilotTimeline.astro` contains the expandable pilot checklist.
- `src/components/ReportComparison.astro` contains the interactive report comparison.
- `src/styles/global.css` controls layout, transitions, and reduced-motion behavior.
- `src/scripts/contact.js` prepares the email draft.
- `public/assets/` contains the two sample PDFs and their covers.

The contact form opens a draft addressed to the COODE team so the visitor can review and send it from their email application.

The booking buttons open a WhatsApp draft for the team selected by the visitor. The logo and contact details are from [COODE Software Solutions](https://www.coode.tech/).
