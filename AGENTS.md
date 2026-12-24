<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- All user records live in one localStorage key through `src/lib/store.ts` (`useAppState`, `actions`); pages never read storage directly. Why: one source keeps every page and statistic in step.
- Pages render `PageSkeleton` until `useStoreReady()` is true. Why: the server has no access to browser storage, so rendering data earlier causes hydration mismatches.
- Statistics come only from `computeStats` in `src/lib/stats.ts`, never hard-coded. Why: dashboard and analytics must agree and follow the records.
- Uploaded files are stored in IndexedDB via `src/lib/files-db.ts`; only their details go in the store. Why: localStorage is too small for files.
- Add/edit dialogs for applications, interviews and reminders open through `useUi()` in `src/components/ui-context.tsx`. Why: one form per record type, reachable from any page.
- Colors come from tokens in `src/styles.css` (light default, `.dark` for the purple theme); no raw color utilities in components. Why: both themes must stay consistent.
- Routing is TanStack Router (the template's fixed router), not React Router.

- Authentication uses the generated Lovable Cloud client and a single AuthProvider listener; account fields stay in auth metadata with no profiles table. Why: real sessions remain separate from the existing device-local tracker store.
