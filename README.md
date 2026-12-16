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

## Quality checks

GitHub Actions runs Astro type checking, ESLint, the static build, and Playwright on pull requests and pushes to `main`. Playwright starts its own preview of `dist/` and checks the contact form and report comparison in Chromium with desktop and mobile settings.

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

## Project files

- `src/components/SiteHeader.astro` contains the desktop navigation and mobile menu.
- `src/components/CallBooking.astro` opens the Colombia and Mexico WhatsApp options.

- `src/pages/index.astro` contains the page and contact form.
- `src/components/PilotTimeline.astro` contains the expandable pilot checklist.
- `src/components/ReportComparison.astro` contains the interactive report comparison.
- `src/styles/global.css` controls layout, transitions, and reduced-motion behavior.
- `src/scripts/contact.js` prepares the email draft.
- `public/assets/` contains the two sample PDFs and their covers.

The contact form prepares a draft addressed to `omar@coode.tech` for the visitor to review and send from their email application.

The booking buttons open a WhatsApp draft for the team selected by the visitor. The logo and contact details are from [COODE Software Solutions](https://www.coode.tech/).
