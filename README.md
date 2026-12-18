# COODE BUSSINES PROTECTION

Astro landing page for the 30-day security pilot for small and midsize businesses in Colombia and Mexico. The Spanish-language page includes a pilot timeline, a before-and-after comparison, two sample PDFs for `example.com`, and a contact form.

## Run locally

Install Node.js 22.23.4 or newer and npm 9.6.5 or newer. Open this folder in Visual Studio and open its integrated PowerShell terminal at the repository root.

```powershell
npm ci
npm run dev
```

Open [http://localhost:4321](http://localhost:4321), or use the URL printed by Astro. Press **Ctrl+C** to stop the server. If PowerShell restricts the npm script, use `npm.cmd` in place of `npm`.

To generate the static site, run `npm run build`. Use `npm run preview` to check the contents of `dist/` locally.

## Seguridad 360 portal

Start Keycloak on `http://localhost:8080` and FastAPI in the Python repository on `127.0.0.1:8766`, then run `npm run dev` here. **Entrar al portal** opens [the customer portal](http://localhost:4321/portal/). Sign in through the local Keycloak realm, then register your company in the customer portal. COODE staff use [the operations console](http://localhost:4321/operacion/). Both share the landing's typography, colors, and components. For the local realm use `localhost:4321` so the registered OpenID Connect callback matches.

Astro proxies `/api` to FastAPI in development. Set `PORTAL_API_ORIGIN` before starting Astro if the API runs on another local port. The backend checks sessions and authorization before returning company data or PDFs.

For a hosted frontend, set `PUBLIC_PORTAL_ENABLED=true` at build time and route `/api` to FastAPI on the same origin. The GitHub Pages demo uses the default public-only build.

## Quality checks

GitHub Actions runs Astro type checking, ESLint, the static build, and Playwright on pull requests and pushes to `main`. Playwright starts its own preview of `dist/` and checks the contact form and report comparison in Chromium with desktop and mobile settings. CI also builds the portal and tests sign-in and sign-out, diagnosis with PDF download, and domain verification, retirement, and reauthorization. The landing suite uses deterministic API fixtures. The API repository runs the same portal tests against real FastAPI and an isolated database through its **Portal Browser Integration** workflow.

Run the same checks locally from the repository root.

```powershell
npm ci
npm run check
npm run lint
npm run build
npx playwright install chromium
npm run test:e2e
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


In the local customer portal at `http://localhost:4321/portal/`, sign in with Keycloak and create a company or accept a read-only invitation. Owners can manage invitations in **Usuarios y permisos**. In **Activos de mi empresa**, register a hostname you control, publish the TXT challenge, and verify it before reviewing and confirming the web control selection. For a one-time TLS review, select **Certificado y vigencia** and **Una vez**, then choose **Ejecutar revisión del certificado**. The result and its PDF appear in the portal. Other web controls and scheduled monitoring are pending.


Under **Diagnóstico puntual**, company owners can enter example.com, optionally set a separate web hostname, and select MX, SPF, DMARC, TLS, and HTTPS. Choose **Ejecutar diagnóstico** to see the findings and open one PDF. This public review does not require a TXT challenge.


The customer portal menu separates **Diagnósticos**, **Dominios**, **Empresa**, and **Inventario**. Company owners can change the display name in **Empresa**. In **Dominios**, open a domain's authorization settings to retire it while keeping its reports. To bring it back, open **Dominios retirados**, renew the authorization, and publish the fresh TXT challenge.


**Mi cuenta** shows your username and access role and links to your Keycloak account. The sun and moon switch toggles the portal theme and remembers your choice in the browser. The first visit follows the system setting.
