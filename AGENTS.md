<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Static hosting uses TanStack Start build-time prerendering; keep resume editing, persistence, ATS analysis, and optimization client-side so deployed static builds need no request-time service.
- Keep semantic resume text canonical; store versioned, allow-listed document formatting separately and synchronize direct edits through shared helpers so ATS, rewrites, backups, and text exports stay content-based.
