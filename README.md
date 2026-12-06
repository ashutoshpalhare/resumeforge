# ResumeForge — Resume Studio

ResumeForge is a local-first resume editor. Edit directly on the page with rich formatting, organize sections and versions, and switch between 14 professional templates without rewriting content. Preview and print A4 or US Letter pages from the same template renderer. The example resume and job description are only examples; start with **Manage resumes → New blank resume** to enter your own details.

## Use the studio

- **Edit:** Click the resume text, dates, title, links, or a section heading. Select text to format it. The toolbar supports marks, fonts, colors, paragraph alignment, lists, links, spacing, and undo/redo. On phones, text reflows while editing and retains the physical page layout in Preview.
- **Organize:** Use the section handles to drag sections, or use their menus to move or rename them. Manage entries for experience, education, projects, and certifications from the section menu. Removed sections are kept in the backup and can be added again. Create independent versions from the resume menu.
- **Style:** Choose a template in the gallery, or filter by ATS-Friendly, Modern, Corporate, Creative, Executive, Developer, or Academic. Template changes affect default styles; explicit formatting is carried over.
- **Review:** Paste a job description into ATS Analysis. Its score is a local heuristic, not a guarantee from a hiring system. Optimization proposes conservative wording edits for review. It does not contact an AI service or add achievements, metrics, or skills.
- **Export:** Preview shows the exact pagination used for export. Select **Export PDF**, then choose **Save as PDF** in the system print dialog. Use 100% scale and disable browser headers/footers if the dialog offers them. The browser exports actual selectable text. The export menu and **Import & Backup** also offer JSON and plain text.

Changes are saved in browser storage on the same origin. Older `resumeforge:v1` workspaces, semantic resume JSON and v1 rich blocks are migrated on load or import. An import creates new versions; it does not overwrite current resumes. If browser storage is unavailable or another tab changed it, the workspace warns instead of silently overwriting. Keep a JSON backup before clearing site data, moving across browser profiles, or changing deployment domains.

## Backend-free GitHub Pages deployment

The static target uses React, TypeScript, TanStack Router, Vite, Tailwind, and Tiptap. It needs no backend, account, or API key.

```sh
npm ci
npx vite dev
# Local static production build at the project subpath
RESUMEFORGE_BASE_PATH=/resumeforge/ node scripts/build-pages.mjs
RESUMEFORGE_BASE_PATH=/resumeforge/ npx vite preview
```

The output is `dist/client`, including `404.html` and `.nojekyll`. The workflow in `.github/workflows/deploy-pages.yml` builds and publishes this artifact when GitHub Pages is configured to use **GitHub Actions**. When running in Actions, the repository name sets the base path automatically; `RESUMEFORGE_BASE_PATH` can override it.

## Managed preview / optional server

`npm run dev` and `npm run build` run the Next.js wrapper for the managed runtime. Both targets render the same client studio and use the same local model, storage, and export code. The server wrapper additionally supports opt-in encrypted device transfer. It stores only AES-GCM ciphertext in PostgreSQL via Drizzle; the decryption key is kept in the transfer code and never sent to the server. Codes expire after 24 hours, and expired ciphertext is cleaned up on subsequent uploads. The static target does not show or use this feature.

For a self-hosted server, set `DATABASE_URL` in the server environment and run `npx drizzle-kit push` to create the optional transfer table. No database or server configuration is needed for the Vite target.

## Verification

```sh
npx vitest run
npm run lint
npx next typegen
npm exec tsc -- --noEmit --pretty false
npm run build
RESUMEFORGE_BASE_PATH=/resumeforge/ node scripts/build-pages.mjs
npx playwright install chromium
npx playwright test
```

Chromium tests use the built static target by default. To test the optional transfer path against a running Next deployment with its schema applied, set `PW_BASE_URL` to that deployment and `PW_TRANSFER=1`. The PDF regression test checks physical page sizes, page count, overflow, and content continuity in long resumes.
