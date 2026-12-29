# Orchestrator checks before a review round

The orchestrator runs these itself after every implementer hand-back, before anything is pushed or reviewed
(SKILL.md step 3.4). They come from a real build (PBI 312490) and were tested by a fresh agent following this
file alone: it reproduced the orchestrator's finding and found two more.

Why:

- the implementer's hand-back is model output; "703/0, lint clean" is a claim until it is rerun;
- a fault found here costs one implementer round; found by a reviewer, it costs a full review round;
- the user's session rules and the repo's lint rules are only checked if someone runs them.

Order: 0 prepare, 1 tests, 2 lint, 3 build, 4 host-app texts, 5 browser. Steps 4 and 5 are for front-end
Tasks only. A failure in steps 1 to 4 stops the run: send it back (see [Findings](#findings)) and run every
step again on the next hand-back.

## Inputs

- `<head>`: the commit the implementer handed back, per repository.
- `<base>`: the commit the Task branch was cut from, per repository (ledger.md; or
  `git merge-base origin/<defaultBranch> <head>` before the merge; for a stacked Task, the previous Task's head).
  Never diff against today's `origin/<defaultBranch>`: once the work is merged, `origin/<defaultBranch>...<head>`
  is empty.
- The Task text, its acceptance criteria, `inputs/session-rules.md` and `conditions.md` from the run folder.
- The baseline spec count: the last "specs n/n" line in ledger.md. With no ledger, run the specs at `<base>` too.

## Prerequisites

Set up once per repository, at its first front-end Task, and record them in `ledger.md`:

- **Preview worktree**: `<workspace root>/.edie/preview/<repo>`, a detached worktree of the repository
  (`git -C <main clone> worktree add --detach <path> <head>`). It is never committed or pushed. Checks run
  here, so the main clone's branch never moves under the implementer.
- **Installed packages** in the worktree: copy or link nothing from credentials. If `node_modules` is missing
  or does not match `<head>` (package.json changed in `<base>..<head>`), ask the user to run the install
  there; never run `npm install` yourself, it needs the user's package-feed sign-in. Never open `.npmrc`,
  Dockerfiles or `*.cmd` start scripts.
- **Lint configuration**: the repository's own `eslint.config.*` / `.eslintrc*` and stylelint config at
  `<head>`. If the team keeps its lint rules somewhere else (a branch or worktree not yet merged), the user
  names it; use it read-only and never modify it.
- **Karma launcher**: `<EDIE_SKILLS>/build-pbi/tools/karma.noext.js` (headless Chrome with extensions off).
- **Preview launch entry** in `<workspace root>/.claude/launch.json` (local config, not a repository file):
  `{"name": "<repo short>-preview", "runtimeExecutable": "npm", "runtimeArgs": ["--prefix", "<worktree>/<web folder>", "run", "start", "--", "--port", "<port>"], "port": <port>}`.
  Pick a free port.

## 0. Prepare the checkout

```
git -C <worktree> fetch origin
git -C <worktree> checkout --detach <head>
```

The preview files (step 5) are uncommitted and stay across checkouts. If git refuses because one clashes, copy
it to the run folder, `git checkout -- <file>`, switch, and copy it back. All commands below run in the
worktree's Angular workspace folder (the one with `angular.json`) unless stated.

## 1. Tests

bash:

```
NG_PROJECT=<project> npx ng test --project <project> --watch=false --karma-config "<EDIE_SKILLS>/build-pbi/tools/karma.noext.js" --browsers=NoExt > <run folder>/logs/<TaskId>-test.log 2>&1
```

PowerShell:

```
$env:NG_PROJECT = '<project>'
npx ng test --project <project> --watch=false --karma-config "<EDIE_SKILLS>/build-pbi/tools/karma.noext.js" --browsers=NoExt *> <run folder>/logs/<TaskId>-test.log
```

- Read only the summary line (`TOTAL: n SUCCESS`, or the failures).
- Compare the count with the implementer's claim and with the baseline. A lower count needs a reason: check
  `git diff --stat <base>..<head> -- '*.spec.ts'` and search the diff for `fit(`, `fdescribe(`, `xit(`,
  `xdescribe(` and `pending(`.
- `Could not resolve "<package>"`: the worktree's packages do not match `<head>`. See Prerequisites.
- Non-Angular repositories: run the test command the repo documents (README / AGENTS.md), for example
  `dotnet test`, and apply the same count comparison.

## 2. Lint

ESLint must run FROM the folder that holds the config, with paths relative to it. Run from the repository
root, a flat config ignores every file and still reports 0 problems. Lint every changed `.ts` AND `.html`
file: template rules (control flow, no `<table>`, no raw file input) live in the `.html` block.

bash:

```
node node_modules/eslint/bin/eslint.js $(git diff --name-only --relative <base>..<head> -- '*.ts' '*.html')
```

PowerShell:

```
$files = git diff --name-only --relative <base>..<head> -- '*.ts' '*.html'
node node_modules/eslint/bin/eslint.js $files
```

With a config the user named elsewhere, add `--no-config-lookup -c "<config>"` and use that location's
`node_modules/eslint`.

- Check that the file list is not empty and that no file is reported as ignored.
- The bar is 0 errors in every file the Task touched, including errors that were in the file before the
  Task: a Task that touches a file owns its lint errors, unless the session rules say otherwise.
- Stylelint, if `.less`, `.scss` or `.css` changed: the same way with the stylelint config. Record the
  repository's count before the Task; a new error or warning on a changed line is a finding.
- Session rules: also check by reading the diff any session rule the linter does not cover.
- .NET: the build in step 3 runs the analyzers; C# also gets the [sonar-rules.md](sonar-rules.md) pre-push check.

## 3. Build

```
npx ng build <project>
```

Must pass. For a library it also refreshes `dist/`, which the showcase reads in step 5. Non-Angular: the
repository's documented build (`dotnet build -warnaserror` where the repo uses it).

## 4. Host-app texts (front-end)

When the Task adds or changes ngx-translate keys, the Portal PR of the same Task carries them. Read the
Portal texts at the Portal `<head>` without switching the Portal clone, straight into the showcase:

```
git -C <Portal clone> fetch origin
git -C <Portal clone> show <portal head>:Pxp.Unity.Portal.Web/src/assets/i18n/en.json > <showcase>/src/assets/i18n/en.json
node -e "JSON.parse(require('fs').readFileSync('<showcase>/src/assets/i18n/en.json','utf8')); console.log('parses')"
```

- Every new key the library uses must exist: take the keys the diff adds
  (`git diff <base>..<head> -- '*.ts' '*.html'`, the library's key prefix) and look each up in the file. Keys
  built at run time (from a column name or a code) give false alarms; check those by reading.
- Sibling locales that already have the parent block need the keys too.
- Never touch the host app's `package.json` or lock file.

## 5. Browser, with made-up data (front-end)

The host app cannot show an unreleased library version, so the page runs in the library's showcase app with a
made-up backend. This is local only: never committed, never pushed, never part of a PR.

### First time for a repository: build the preview

In the worktree's showcase project (for example `projects/showcase/src/app`), add a `preview/` folder:

- `preview-interceptor.ts`: an Angular `HttpInterceptor` that answers every gateway route the page calls,
  with made-up data shaped from the library's model types and the gateway's response types (read them;
  never invent a field). The page path picks the scenario (for example `/group`, `/merchant`, `/site`,
  `/locked`, `/none`, `/empty`, `/fail`, `/no-permission`, `/<action>-fail`). Answer only the correct
  address (for example the right owner segment), so a wrong address shows up as a 404. Log each answer with
  `console.info('[preview] <method> <route>')`: answers made inside Angular never show in the network tools.
  Any route with no answer logs `console.error('[preview] no made-up answer: ...')`.
- `preview.ts`: the routes (one per scenario, each loading the library's page) and stand-ins for what the
  host app provides (authorization service, service repository, current user). `/no-permission` takes away
  only the edit permission, so the page still opens.
- Wire them into the showcase's routing module and app module, and add a link list to its app component.
- Data rules: no PAN, no real customer names; BIN prefixes only; neutral names (Northwind, Example Bank).

### Each round

1. Copy the worktree's `preview/` folder (and the changed showcase files) to `<run folder>/preview-backup/`
   before you edit them.
2. Add made-up answers and scenarios for every new route or state the Task uses. Keep them: the next Task
   needs them too.
3. Make sure `dist/` is from step 3 of this round (check the folder's time). The showcase imports the library
   from `dist/` through tsconfig paths, not from source; a stale build shows the previous code.
4. Start the preview with `preview_start` and the launch entry's name (never with Bash). If the first
   navigate says the port is not answering, wait 10 seconds and try again.
5. Check that the page runs the new code: look in the DOM for an element the Task adds. If it is missing,
   build again and reload.
6. Exercise every acceptance criterion the Task covers, on the scenarios that matter: each owner level, a
   locked tier, no subscription, each failure, no permission, an empty list. Check 1440 px and 375 px
   (`resize_window`), then reset to desktop. At 375 px, `document.documentElement.scrollWidth` > 375 is a
   finding.
   - Prefer `get_page_text`, `read_page` and `javascript_tool` to screenshots. Click by `ref` from `find`.
   - Dialogs open with an animation: wait until the `.ant-modal` element's `transform` is `none` before you
     measure it.
   - Downloads: never save files to disk. In the page, override `URL.createObjectURL` to keep each blob and
     `HTMLAnchorElement.prototype.click` to do nothing. For CSV, read the bytes
     (`new Uint8Array(await blob.arrayBuffer())`) to see a BOM, then decode them. XLSX is a zip: unzip it in
     the page with `DecompressionStream('deflate-raw')` if you need its cells. For PDF, size and page count
     are usually enough.
   - Uploads: build a `File` in the page, put it in the file input with a `DataTransfer`, and fire `change`.
   - Failures: each failing scenario must show what the session rules and the Task ask for (for example an
     inline error with Try again and a correlation id, never server details).
   - Read `read_console_messages` for the `[preview]` lines and for errors.
7. Stop the server with `preview_stop`. Never leave it running.

What this cannot show: a real gateway, stored data, real refusals, real files, the page inside the host app.
Say so in the ledger and the PR's Evidence. Those stay with the human `QA:` Task and the reviewers' reading.

## Findings

Sort every finding into one of four kinds:

1. **The Task's own code breaks a check or a rule**: rework. Resume the implementer (SendMessage to its agent
   id) with "Round <n>": what failed, the exact command, the rule it breaks (for example "session rule 16"),
   and what to do. Ask for a new commit, the checks again, and one temporary break that proves new specs can
   fail. Nothing is pushed or reviewed until a clean run.
2. **The implementer names a deviation and asks you to accept it**: if it breaks a rule that is the user's
   and clear (a lint failure is), it is rework, as in kind 1. If no rule settles it (for example how to show
   a case a decision did not cover), ask the user (AskUserQuestion, recommended option first). Never accept
   it silently.
3. **A fault in code the Task must leave alone** (the Task's "Leave alone" list, or older shared code): not
   for the implementer. Ask the user: fix under this Task, a Bug on the item that owns the code, or a note for
   the human `QA:` Task. Record the answer in `conditions.md` (`Applies to: QA` for a note).
4. **Product or contract questions**: ask the user. Record each answer as a Decision row in `conditions.md`
   before the next round.

## Recording

- One ledger.md line per run: the sha, specs n/n, lint 0/0 on k files (none ignored), build, what the browser
  showed and at which widths, findings and their kind, and what was not run.
- The PR description's Evidence gets one line: "Orchestrator checks at <sha>: specs n/n, lint 0 on k files,
  build; browser with made-up data: <what was exercised>, 1440 and 375 px." Before the PR exists, put it in
  `pr/<TaskId>.md`. Keep it when the implementer rewrites the text, and keep the text under 4,000 characters.
- Never put PAN, secrets or tokens anywhere.

## Example: TRS library and Portal texts (PBI 312490)

| Item | Value |
|---|---|
| Angular workspace | `Pxp.Unity.TransactionsRiskScreening/Pxp.Unity.TransactionsRiskScreening.Web` |
| Project | `@pxp/transactionsriskscreening`; showcase project `showcase` |
| Lint config | a linters worktree on branch `feature/risk-screening-web-linters` (not yet merged), named by the user, read-only |
| Stylelint baseline | 9 errors, 9 warnings before the build |
| Preview | worktree `C:/Unity/trs-picker`, launch entry `picker-preview`, port 8890; page `http://localhost:8890/<scenario>/issuer-bank-blacklist` |
| Found by these checks | three `NO_ERRORS_SCHEMA` imports in specs the Task touched (session rule 16), sent back before review; a failed History read shown as an empty list with server details (shared code: left for QA); a 61 px sideways scroll at 375 px (shared code: left for QA); a stale `dist/` showing the previous Task's code |
