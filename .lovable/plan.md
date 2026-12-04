# ResumeForge document studio upgrade

## Goals
- Preserve the existing local-first studio, saved resumes, ATS/JD analysis, honest rewrites, imports/exports, PDF printing, and GitHub Pages deployment.
- Add a categorized library of 12 resume templates with live previews and switchable presentation styles.
- Turn the resume page into a directly editable document with a focused formatting toolbar, undo/redo, section controls, autosave, and printable A4 multi-page output.

## Implementation
1. Extend the resume model compatibly: existing plain-text fields remain canonical for ATS, optimization, and plain-text export; optional, versioned per-block formatting data stores document styling. Normalize older localStorage records and JSON imports so no existing resume loses content or fails to load. Template changes affect presentation only.
2. Create a single template catalogue and renderer for 12 distinct options across ATS-friendly, modern, corporate, creative, executive, developer, and academic categories. Add accessible category selection, live mini-previews, and selected-template state without duplicating resume content.
3. Make the live resume page the editor: expose each name, contact field, heading, date, summary, entry, bullet, skill, link, and custom item as a labeled editable region. Add contextual controls for bold, italic, underline, strike-through, font family/size/color, alignment, lists, and spacing. Keep semantic list and section data synchronized with the existing resume model; support undo/redo and add, remove, rename, and reorder actions.
4. Preserve the same editable document in preview and print. Add A4 page sizing and page-aware print rules, keep text selectable and single-column, and ensure formatting and multi-page content survive PDF export. Keep the existing US Letter option where useful rather than silently changing old documents.
5. Add focused tests for legacy-data normalization, template switches preserving content, formatting/text synchronization, and rewrites not fabricating information. Verify current ATS, backup, editing, export, and static-hosting flows plus desktop/tablet/mobile layouts.

## Technical details
- Keep all processing and persistence client-side; add no backend, account requirement, or paid API.
- Extend the current React/TanStack app and print pipeline rather than replacing the studio. Use allow-listed formatting data and preserve plain-text fallbacks for ATS and exports.
- Record the chosen data-model/editor structure in `AGENTS.md`; keep roadmap tasks current. The external first GitHub Pages run remains dependent on a connected repository with Pages enabled.