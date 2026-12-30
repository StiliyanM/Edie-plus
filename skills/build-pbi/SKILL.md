---
name: build-pbi
description: >-
  Builds one PXP Unity Azure DevOps Product Backlog Item
  (https://dev.azure.com/pxphq/Unity) and all its child Tasks with the Unity
  agents. By default each Task gets its own branch and one PR per repository
  straight to the default branch, which people merge; the orchestrator runs
  the tests, the linter, the build and, for front-end Tasks, a showcase
  browser test with made-up data before every review round; independent
  code/security review per PR; one QA pass against the PBI acceptance
  criteria. With --pbi-branch it uses the older flow: task PRs into a PBI
  branch with a human-directed squash merge each, then one final PR. Moves
  Task and PBI states per ADO-010/011. Use when the user says build-pbi, build
  a PBI, implement a PBI with its Tasks, or names a PBI ID to implement (for
  example PBI 312486).
---

# Build PBI

Edie orchestrator for one PXP Unity PBI (https://dev.azure.com/pxphq/Unity). **Not** a Unity catalog role. **Not** `/autopilot`.

Announce before acting (`[GLB-070]`): session is **build-pbi** (edie-plus), mode **direct** or **pbi-branch**; each repo slice adopts the primary resolved from `Pxp.Unity.Agents.Policy/orchestration/routing.json` at run time (never cached here), and reviews run in fresh sessions of the resolved lead reviewer and any change-class reviewers.

This skill **never** completes, auto-completes or pushes to a default, release or environment branch (`[GLB-003]`, `[GLB-024]`).

## Delivery modes

| | `direct` (default) | `pbi-branch` (`--pbi-branch`) |
|---|---|---|
| Task branch from | `origin/<defaultBranch>` (or the previous Task's branch, see [Stacked Tasks](#stacked-tasks)) | `origin/<PBI branch>` |
| Task PR target | inventory `defaultBranch` | the PBI branch |
| Who merges | a person, in Azure DevOps. The agent never completes or arms auto-complete. | the agent, per PR, only on the user's explicit direction (`-HumanDirected -Squash`) |
| Task `Done` | when its PR is completed into the default branch | after the agent's squash merge |
| QA | on `origin/<defaultBranch>` once every Task PR is merged | on `origin/<PBI branch>` |
| Final PR | none | PBI branch → default branch |

Use `direct` unless the user says `--pbi-branch` or asks for a PBI branch. Say the mode in the first message and in `ledger.md`. Sections below say **(direct)** or **(pbi-branch)** where they differ; anything not marked applies to both.

## When to use

The user names a PBI (ID or URL) that is refined, has child Tasks, and should be built end to end. Companion to `refine-pbi` (architecture detail).

## Hard rules

- **Freshness gate `[GLB-071]` / ADR-0033.** Run `Test-PolicySnapshotFreshness.ps1` (see [reference.md](reference.md#freshness-gate)) before: the first ADO write, each Task start, each push, each PR open, each merge, each state change. Only `InSync` proceeds. Any known-stale verdict: stop and ask the user to regenerate with `New-CursorWorkspace.ps1`. `Unreachable`: proceed only when the user directs that one action; add the ADR-0033 D5 disclosure line to the PR description.
- **ADO only through Tooling `ado/*` scripts** (`[ADO-005]`–`[ADO-007]`). Resolve names and parameters from `Pxp.Unity.Agents.Tooling/ado/README.md` at time of use. No `az boards`, `az repos` or REST calls by hand. One exception: PR threads are read through the Tooling shared module until an `ado/*` script lists them ([reference.md](reference.md#pr-threads-read)).
- **Routing at run time** from `routing.json` steps RT-101 to RT-107. No repo-type table in this skill.
- **One repository per PR** (`[GLB-022]`). A Task that spans repositories gets one PR per repository.
- **QA Tasks are not built.** A child Task whose title starts with `QA:` (filed by `refine-pbi`) belongs to a person. Never start, implement, re-state or close it; list it in the ledger as excluded and in the report as remaining human work. The agent QA pass does not replace it.
- **One Task at a time**, in Task ID order unless the user gave an order. **(direct)** The next Task may start before the previous PR is merged only as a [stacked Task](#stacked-tasks). **(pbi-branch)** The next Task starts only after the previous task PR is merged into the PBI branch.
- **Merge authority `[GLB-024]`.**
  - **(direct)** The agent never calls `Complete-PullRequest.ps1` and never arms auto-complete on a PR into the default branch, even if the user asks: say the person merges it in Azure DevOps. Wait for the user to say the PR is merged, then confirm it in Azure DevOps and on `origin`.
  - **(pbi-branch)** Each task PR merge is asked for individually, naming PR id, title, source, target and method. A blanket "go" given earlier is **not** direction (ADR-0033 D5.3). No local `git merge` fallback. Never `--bypass-policy`. Target guard: before any `Complete-PullRequest.ps1` call, read the PR with `Get-PullRequest.ps1` and refuse unless `Target` is exactly the PBI branch, and is not the inventory `defaultBranch`, `master`, `main`, `development`, `prod` or `releases/*`.
- **Orchestrator checks before every review round.** After each implementer hand-back, and before the PR opens or a rework commit goes to review, the orchestrator itself runs the checks in [orchestrator-checks.md](orchestrator-checks.md): tests, linter, build, and for front-end Tasks the host-app texts and a browser test in a local showcase with made-up data. The implementer's "tests pass, lint clean" is a claim until rerun. A failure goes back to the implementer before any reviewer sees the code.
- **Showcase stays local.** The front-end preview (a showcase worktree with a made-up backend) lives outside every PR. It is never committed, pushed or put in a Task's diff.
- **Faults in code the Task must leave alone** (the Task's "Leave alone" list, or older shared code) are not sent to the implementer. Ask the user: fix under this Task, a Bug on the item that owns the code, or a note for the human `QA:` Task. Record the answer in `conditions.md`.
- **Session rules.** Rules the user gives for this build only go to `inputs/session-rules.md` in the run folder, word for word, numbered. Every implementer, reviewer and QA brief names that file, and the orchestrator checks apply it. Never put them in memory, in a repository, or in lint configuration.
- **PBI `Done` only per `[ADO-010]`**: after every Task PR (direct) or the final PR (pbi-branch) is merged into the default branch by a person, via `--close`. Until then the PBI stays `Committed`.
- **Independent review.** The session that wrote the code never records its own verdict (SOD-002). Each reviewer is a new subagent with no authoring context.
- **Run folder.** Keep run state in `<workspace root>/.edie/build-pbi/<PBIId>/` ([reference.md](reference.md#run-folder)). Write `ledger.md` at every checkpoint: after the load, after each check run, after each PR opens, after each verdict, after each merge, after QA, after the final PR. The folder is a working copy; Azure DevOps and `origin` are the authority. It is never inside a repository clone and never holds PAN, secrets or tokens.
- **A stopped build is resumed in a fresh session.** When the user stops the build, offer `--resume` as a New task card (see step 3.13); never restart the implementer in the same session.
- **Merge direction does not carry across sessions.** A yes recorded in the ledger for a PR that is still active is not direction (`[GLB-024]`). Ask again.
- **Reports go to files.** Every subagent writes its full report to `reports/` in the run folder and hands back only the fixed block in [reference.md](reference.md#handback). Do not ask a subagent to repeat its report in chat. Read a report file only when: a verdict raises a question for the user, two reviewers disagree, a loop limit is reached, or the user asks.
- **Conditions file.** Carried review conditions and decisions live in `conditions.md` in the run folder ([reference.md](reference.md#conditions-file)). The orchestrator is its only writer: it appends each `NEW-CONDITIONS` line from a handback, each finding the checks route to the user or QA, and each decision the user or an approver gives, and updates a row's status from `CONDITIONS` / `CONDITIONS-CHECKED`. Briefs name the file; they never restate its rows.
- **Other people's threads.** Do not reply on, resolve or close a thread someone else opened on a PR unless the user asks for that reply. Never reply on an analyzer's or bot's thread (for example `svc_unity_sonar`): fix the code. Threads this skill opened (review records, QA records) may be closed by it.
- Tests ship with the behaviour (implement workflow step 6). Never skip tests to go green. Specs must be able to fail: the implementer proves each new spec file once with a temporary break.
- **Sonar rules.** When a Task adds or edits C#, the implementer writes against [sonar-rules.md](sonar-rules.md) and runs its pre-push check, and the code reviewer treats each rule hit on an added line as must-fix.
- Never log, echo or persist PAN or secrets (`[GLB-040]`/`[GLB-041]`). BIN prefixes only. Never open `.npmrc`, Dockerfiles, `*.cmd` start scripts or other files that hold package-feed credentials; never run `npm install` for the user (it needs their feed sign-in).
- **Stop** the slice on ADR-0004 **class 1** (crypto/secrets/HSM/auth internals) and **class 4** (prod desired state). Report.
- Do not create or edit PBIs or Tasks (fields). Do not close the Feature or Epic.
- PowerShell: confirm `$PSVersionTable.PSVersion.Major` is 7 (`[ENV-002]`).
- **Host-app i18n:** if a Task adds or changes ngx-translate keys in a frontend package, the UI is not done until Portal `src/assets/i18n/en.json` (and sibling locales that already have the parent block) contain the keys. That is a required `Pxp.Unity.Portal` PR for the same Task. If no Task covers it, stop and report the missing Task.
- **Host-app package version:** never change the host app's `package.json` or lock file to pick up a library version unless a Task says so. Record the version the host needs in `conditions.md` for the person who moves it.

## Preconditions

Stop and ask if any fails.

1. PowerShell 7; `az login` valid; `Get-WorkItem.ps1 -Id <PBIId>` succeeds.
2. Freshness gate is `InSync`.
3. Unity roles are available as subagents. Look for `.claude/agents/<role>.md` in the workspace root. If absent, say once: "Workspace has no Claude bindings; regenerate with `New-CursorWorkspace.ps1 -EmitClaudeBindings` (ADR-0030). Falling back to general-purpose subagents that read `Pxp.Unity.Agents.Policy/agents/<role>.md`." Then continue with the fallback.
4. PBI bar:
   - Type is Product Backlog Item, or a Bug the user named that has its own building Tasks. A Bug without them goes to `fix-bug` ([../fix-bug/SKILL.md](../fix-bug/SKILL.md)).
   - State is not `Done`, `Removed` or `Rejected`.
   - `Microsoft.VSTS.Common.AcceptanceCriteria` has real intent (no `TBC`).
   - If `Custom.Scope` is populated, every Scope line has at least one AC line (`[ADO-001]`).
   - At least one child Task that is not a `QA:` Task (`[ADO-002]`). If none: stop and suggest `refine-pbi` or the `create-task` procedure. This skill does not create Tasks.
   - Area path is in the user's scope, or the user named this ID (`[ADO-012]`).
5. Front-end Tasks: the checks' prerequisites in [orchestrator-checks.md](orchestrator-checks.md#prerequisites) (a preview worktree, its installed packages, the lint configuration). Missing ones are set up at the first front-end Task, not guessed.

## Inputs

Required: PBI ID.

Optional: Task order; `--pbi-branch` (and its branch name); repos to include; session rules (any text the user gives "for this build only"); `--resume` (see [Resume](#resume---resume)); `--followup <source>` (see [Follow-up](#follow-up---followup)); `--close` (see [Close](#close---close)).

Load, in order:

1. PBI via `Get-WorkItem.ps1`; Tasks via `Get-WorkItemChildren.ps1 -Id <PBIId> -MaxResults 100`; each Task via `Get-WorkItem.ps1`.
2. Owning repos from PBI Scope, Technical Implementation Details, the Task descriptions (`refine-pbi` writes the detail there), an older `refine-pbi` comment if present, and the source. Not guessed. Map each Task to its repo(s).
3. Per repo: `repositoryType` and `defaultBranch` from `Pxp.Unity.Agents.Policy/inventory/repositories.json` (`[GLB-002]`; never local git).
4. Current state names from `Get-WorkItem.ps1` output / `ado/README.md`. Do not hard-code beyond the snapshot in reference.md.
5. Save what subagents need to `inputs/` in the run folder, once: `acceptance-criteria.txt`, `scope.txt`, `tid.txt` (Technical Implementation Details and any older `refine-pbi` comment), `task-<TaskId>.txt` per Task (title and full description), and `session-rules.md` when the user gave rules. Briefs give these paths, not the text. Then write the first `ledger.md` and an empty `conditions.md`.

## Routing

Per repo slice, apply `routing.json` `resolution.steps` ([reference.md](reference.md#routing)):

- RT-101/102: `repoTypes` row → `primary`, `supporting`, `leadReviewer`. `unknown` or unlisted type → apply `resolution.unknownType` / `unlistedType` (triage by `architecture-agent`; do not implement).
- RT-104/105: evaluate `changeClasses` triggers and `overrides` against the Task's intended change; union reviewers, human approver and gate. Apply `carveOuts` (for example embedded `<Repo>.Web/**` Angular libraries route to `frontend-software-agent`).
- RT-103: announce role and basis with rule ids.
- Security review is required for the PR when any matched class or override lists `security-review-agent`, the repo is an always-on security repo in `routing.md`, or the diff touches auth, crypto, secrets, PAN or card data.
- A Task is **front-end** when the primary is `frontend-software-agent` (including a carve-out) or the diff changes Angular components, templates, styles or host-app texts. Front-end Tasks get the full [orchestrator checks](orchestrator-checks.md); other Tasks get steps 1 to 3 of them.

## Workflow

Copy and track:

```
build-pbi <PBIId> (<mode>):
- [ ] Preconditions + freshness gate
- [ ] Load PBI, Tasks, repos; resolve routing per repo; save inputs/ (and session-rules.md)
- [ ] Run folder: inputs/, ledger.md, conditions.md
- [ ] PBI → Committed if [ADO-009] bar met (else leave, comment why)
- [ ] (pbi-branch) Per repo: PBI branch from origin/<defaultBranch>
- [ ] For each Task, in order:
  - [ ] Task → In Progress, AssignedTo = session user ([ADO-011])
  - [ ] Task branch per repo (direct: from origin/<defaultBranch>, or stacked)
  - [ ] Primary implements Task + tests; commit AB#<TaskId>
  - [ ] Orchestrator checks (tests, lint, build; front-end: texts + showcase browser test)
  - [ ] Push; PR per repo → target per mode; link Task + PBI
  - [ ] Code review (+ security if routed, + DB if DB files) in fresh sessions
  - [ ] Rework (max 3 loops): implementer, checks again, reviews again
  - [ ] direct: tell the user the PRs are ready to merge, wait | pbi-branch: ask to direct the squash merge
  - [ ] Confirm the merge on origin; Task → Done
  - [ ] Checkpoint ledger.md
- [ ] QA against every AC line (max 3 loops)
- [ ] (pbi-branch) Final PR PBI branch → defaultBranch
- [ ] Comment PBI; PBI stays Committed
- [ ] Report
```

### 1. PBI state at start

If the PBI is below `Committed` and the `[ADO-009]` bar holds (real AC, Scope covered, Tasks exist, blockers resolved or recorded): `Set-WorkItemState.ps1 -Id <PBIId> -State Committed`. Otherwise leave its state and continue only if the user confirms; record why on the PBI with `Add-WorkItemComment.ps1`.

### 2. Branches

- **(direct)** No PBI branch. Each Task's branch per repo is `<prefix>/<PBIId>-<TaskId>-<slug>`, from `origin/<defaultBranch>` after `git fetch origin`. `<prefix>` is the squad prefix when the area path maps to a known squad (`[GLB-031]` lists `Spirit/`, `Prime/`, `Saigon/`, `Exodia/`, `Lambda/`, `Panda/`; `Unity\Edison` uses `Edison/`), else `feature/`. `<slug>` is 2–5 lowercase words from the Task title. Never a name implying a production change (`[GLB-032]`).
- **(pbi-branch)** Per repo, once: `feature/<PBIId>-<slug>` or the squad prefix, from the PBI title. If `origin/<PBI branch>` exists: check out and fast-forward only. Else: `New-Branch.ps1 -Repo <repo> -Branch <PBI branch> -BaseRef <defaultBranch>`, then fetch and check out locally. Task branches are `<PBI branch>-<TaskId>`.

### 3. Per Task

For each Task (Task ID order unless the user ordered them):

1. **Start.** `Set-WorkItemState.ps1 -Id <TaskId> -State "In Progress" -AssignedTo <session user>` (`[ADO-011]`; if the identity cannot be resolved, stop and ask).
2. **Branch.** `git fetch origin`, then create the Task branch per [Branches](#2-branches). (pbi-branch) It must include every earlier Task's squash commit. (direct) It must include every earlier Task's merge, unless it is stacked.
3. **Implement.** Dispatch the resolved **primary** (subagent `<primary>` or fallback, prompt in [reference.md](reference.md#implementer-prompt)). It follows `orchestration/workflows/implement-backend-feature.md` or `implement-frontend-feature.md` as routing selects, except that it does not push or open the PR. Scope is that Task only; the PBI AC is the test oracle; tests in the same change; C# follows [sonar-rules.md](sonar-rules.md). The primary writes the PR description per repo to `pr/<TaskId>.md` (and `pr/<TaskId>-<repo short name>.md` for a second repository), under 4,000 characters, and its report to `reports/<TaskId>-impl-r<round>.md`, and hands back the implementer block.
4. **Orchestrator checks.** Run [orchestrator-checks.md](orchestrator-checks.md) on the hand-back's head. Record the result in `ledger.md`. Sort each finding as that file says: rework goes back to the implementer as the next round (step 3.3 again) before anything is pushed or reviewed; questions go to the user. Only a clean run goes on.
5. **Push and PR.** Freshness gate. `git push -u origin <task branch>`. Then per repo: `New-PullRequest.ps1 -Repo <repo> -Source <task branch> -Target <target per mode> -Title "AB#<TaskId> <intent>" -Description (Get-Content -Raw <run folder>/pr/<TaskId>.md)`. Open it ready, not draft. Name PRs `PR !<id>`, never `#<id>` (`[ADO-013]`). Add the orchestrator's Evidence line to the description ([orchestrator-checks.md](orchestrator-checks.md#recording)).
6. **Link.** `Set-WorkItemPullRequestLink.ps1 -WorkItemId <TaskId>,<PBIId> -PullRequestId <id>`; verify both sides (`link-task-to-pull-request` procedure).
7. **Review.** Launch the reviews in **one** message, in parallel, each a fresh subagent that did not write the code:
   - **Code**: `<leadReviewer>`, following `orchestration/workflows/review-pull-request.md` on the PR diff (`origin/<target>...<task branch>`). May add tests; may not change behaviour. Checks [sonar-rules.md](sonar-rules.md) on added C# lines and the session rules. `VERDICT: PASS | REWORK`.
   - **Security** (only if routed): `security-review-agent`. `VERDICT: PASS | FAIL | STOP-CLASS-1`.
   - **DB** (only when the diff has DB files: `**/*.Db/**`, `*.sql`, `*.sqlproj`, `*.refactorlog`, `**/Migrations/**`, EF `DbContext`/entity configuration, Dapper SQL): `<leadReviewer>` applying the `review-db-pr` checklist ([../review-db-pr/reference.md](../review-db-pr/reference.md)), prompt in [reference.md](reference.md#db-review-prompt). `VERDICT: PASS | REWORK | STOP-CLASS-3`. `STOP-CLASS-3` stops like `STOP-CLASS-1`.
   - Any change-class reviewer routing adds (for example `architecture-agent`).
   - Each reviewer writes its report to `reports/<TaskId>-<role>-r<round>.md` and records its own verdict on the PR with `New-PullRequestThread.ps1` (`review_record: …`, at most 1,500 characters). It hands back the reviewer block with the thread id.
   - Record each verdict, its head SHA and its round in `ledger.md`; append `NEW-CONDITIONS` lines to `conditions.md`.
8. **Rework.** On `REWORK` / `FAIL`: dispatch the primary with the **paths** of the failing reports, not their text. It fixes on the same task branch with a new commit `AB#<TaskId> Address review: …`. Run the orchestrator checks again (step 3.4), then push and re-run every routed review (new commits reset the review). After **3** loops without pass, stop the PBI: leave the Task `In Progress`, comment the blocker on Task and PBI, report. `STOP-CLASS-1` stops immediately.
9. **Close the review threads and tick the test plan.** When every routed verdict is PASS at the PR's head: close this skill's own `review_record:` threads (`Set-PullRequestThreadStatus.ps1 -Status closed`), tick the review lines in `pr/<TaskId>.md` and apply it with `Set-PullRequestDescription.ps1`. Check that no row in `conditions.md` that applies to this Task is `open`: an open row is rework, or a question for the user.
10. **Merge.**
    - **(direct)** Tell the user the PR(s) are ready for a person to merge, with the full URLs, the verdicts, and any order between repositories (for example "texts PR first"). Do not merge and do not arm auto-complete. While waiting, the next Task may start [stacked](#stacked-tasks). Wait for the user to say a PR is merged.
    - **(pbi-branch)** Ask, and wait: "Merge task PR !<id> "AB#<TaskId> <intent>" from `<task branch>` into `<PBI branch>` by squash? Code review PASS, security <PASS|not routed>." Only an explicit yes for **this** PR is direction. Then freshness gate, target guard, `Complete-PullRequest.ps1 -Id <id> -HumanDirected -Squash -DeleteSourceBranch`. If the script refuses: stop and report. No fallback. If the user declines: stop, leave the Task `In Progress`, report.
11. **Confirm and close the Task.** `Get-PullRequest.ps1 -Id <id>`: status `completed` into the expected target. `git fetch origin`; confirm the merge commit (direct) or squash commit (pbi-branch) is on `origin/<target>`. Freshness gate. When every PR of the Task is merged: `Set-WorkItemState.ps1 -Id <TaskId> -State Done`. Record the merge SHA.
12. **Checkpoint.** Rewrite `ledger.md`. Continue with the next Task; there is no limit on Tasks per session.
13. **Stop.** If the user stops the build, propose `build-pbi <PBIId> --resume` as a New task card for a fresh session (`start_session`, own_initiative, fresh context, `use_worktree: false`, a brief with the PBI, the mode, the next Task id, the branches and the run-folder path), proposed with a lesser model than this session.

### Stacked Tasks

**(direct)** When Task N's PR is waiting for a person to merge and Task N+1 depends on it, Task N+1 may start without waiting:

1. Its branch starts from Task N's branch head instead of `origin/<defaultBranch>`. Record `stacked on <TaskId> @ <sha>` in `ledger.md`.
2. Implement and run the orchestrator checks as usual. Do not push it and do not open its PR while Task N is unmerged: a PR into the default branch would carry Task N's commits.
3. When Task N is merged: `git fetch origin`, then `git rebase --onto origin/<defaultBranch> <Task N head sha> <Task N+1 branch>`. Resolve conflicts only in Task N+1's own changes; a conflict in Task N's code means Task N changed in review, so tell the user. Run the orchestrator checks again on the new head, then push and open the PR (step 3.5).
4. If Task N gets rework while N+1 is stacked, rebase N+1 onto Task N's new head the same way before its checks.

Never stack more than one Task deep. Never stack across repositories that need a merge order the user has not confirmed.

### 4. QA

After every Task is merged (direct: on `origin/<defaultBranch>` at the latest merge; pbi-branch: on `origin/<PBI branch>`), launch one fresh QA subagent (the resolved `<leadReviewer>` role in QA mode, prompt in [reference.md](reference.md#qa-prompt)). It runs the app the way the repo documents, and for front-end work the showcase preview from [orchestrator-checks.md](orchestrator-checks.md#5-browser-with-made-up-data-front-end), and checks **every** AC line: `PASS | FAIL | UNVERIFIABLE`. `VERDICT: VERIFIED` only if every line passes. `UNVERIFIABLE` never counts as pass. Its report goes to `reports/qa-r<round>.md`; it posts nothing itself. Record the result and its head SHA in `ledger.md`.

On `NOT VERIFIED`, sort each failed line:

- A defect in a Task's code: the primary fixes it on a new branch (direct: `<prefix>/<PBIId>-qa-<n>` from `origin/<defaultBranch>`; pbi-branch: `<PBI branch>-qa-<n>`), commit `AB#<TaskId> Address QA: …` (the Task whose scope owns the defect, else `AB#<PBIId>`), orchestrator checks, PR, reviews, then merge per mode. Re-run QA.
- A line that waits on a product decision, another PBI, or a person: no fix loop. Record it in `conditions.md` (`Applies to: QA`), list it in the report, and leave it for the human `QA:` Task.

After 3 QA loops: stop, comment, report. Tasks already `Done` stay `Done`; the PBI stays `Committed`.

### 5. Final PR (pbi-branch only)

Freshness gate. Then:

1. `New-PullRequest.ps1 -Repo <repo> -Source <PBI branch> -Target <defaultBranch> -Title "AB#<PBIId> <PBI title>" -Description <file>`, **not** draft. Description per [reference.md](reference.md#final-pr-description).
2. `Set-WorkItemPullRequestLink.ps1 -WorkItemId <PBIId>,<TaskIds…> -PullRequestId <id>`.
3. Name the routed human gates and reviewers in the description (change class). Required reviewers come from branch policy.
4. Rows in `conditions.md` that apply to `final PR` go into the description's Unresolved section; rows that apply to `approver` go into "For the approver to confirm". A row still `open` for a Task blocks the final PR. Keep the description in `pr/final.md`.
5. Post the QA result (the criteria table from `reports/qa-r<round>.md`) as a thread on this PR and close it.
6. Never complete, never arm auto-complete on this PR.

**(direct)** There is no final PR. `approver` rows go into the PR description of the Task they came from, before it merges; the QA result goes into the PBI comment.

### 6. PBI comment

`Add-WorkItemComment.ps1 -Id <PBIId>` with: the mode, the Task → PR(s) → merge SHA table, the final PR link (pbi-branch), the QA result and what it left for the human `QA:` Task, and "PBI stays Committed until <every Task PR | the final PR> is merged to <defaultBranch> ([ADO-010])". HTML, no secrets.

## Resume (`--resume`)

`build-pbi <PBIId> --resume` continues a build in a new session.

The resume is always offered as a New task card from the stopping session, never as a button that continues it.

1. Preconditions and freshness gate, as for a new run. Resolve routing again; never take it from the ledger. Take the mode from `ledger.md`.
2. Read `ledger.md`, `conditions.md` and `inputs/session-rules.md`. Do not read `reports/`.
3. Reconcile each Task against Azure DevOps and `origin` ([reference.md](reference.md#resume-reconcile)). Where the ledger disagrees, Azure DevOps and `origin` win; correct the ledger and say what changed.
4. If the run folder is missing (another machine, or deleted): rebuild `inputs/` and `ledger.md` from the PBI, the Task states, the PRs linked to each Task, and `git log origin/<target>`. Rebuild the conditions in `conditions.md` from the `review_record:` threads on each PR, read as in [reference.md](reference.md#pr-threads-read). Decisions and session rules given only in chat are not in a thread; list the rebuilt rows and ask the user to confirm them or add what is missing.
5. Tell the user the resume point in one line per Task (done, or its stage) and continue from the first Task that is not done. A stacked Task whose base merged is rebased first. Stages after the Tasks (QA, final PR, PBI comment) resume the same way.
6. A PR that was waiting for merge direction (pbi-branch) is asked about again; a PR waiting for a person to merge (direct) is checked in Azure DevOps.

## Follow-up (`--followup`)

`build-pbi <PBIId> --followup <source>`, for findings raised on a PR of this build after its reviews passed (a person's comments, analyzer findings).

1. **Start.** Preconditions, freshness gate, then resume reconcile.
   - **(direct)** Name the Task PR the findings are on. If it is still active, fix on its own branch: the findings are rework (step 3.8) with `<source>` as the reviewer, and the PR stays the same. If it is completed, the fix is a new PR into the default branch linked to the Task and the PBI.
   - **(pbi-branch)** The final PR must be `active`. If it is completed or abandoned, stop: the change needs its own work item.
2. **Collect.** Read the PR's threads from `<source>` and save them unedited to `inputs/followup-<n>-findings.md` ([reference.md](reference.md#pr-threads-read)). For `--followup sonar`, keep the threads whose first comment's author is `svc_unity_sonar`. If the read fails, ask the user to paste the findings or to approve another read. Do not paste them into chat.
3. **Classify.** One row per finding in `pr/followup-<n>-plan.md` ([reference.md](reference.md#follow-up-plan)): `fix`, `settled` (a Decisions row already answers it), `decide` (the implementation would fork), `separate item` (outside this PBI), or `not a change` (the reviewer accepted it as built).
4. **Stop on scope.** If a finding changes an acceptance criterion or the PBI's Scope, stop and report it. This skill does not edit PBI fields.
5. **Agree the plan.** Show the user the counts per class and every `decide` row as a question. Wait. Record each answer, and each ruling the reviewer gave, as a Decisions row in `conditions.md`, marked by who decided.
6. **Build.** Resolve routing again on the intended change. Run workflow steps 3.3 to 3.11 (including the orchestrator checks) with these differences: commits are `AB#<PBIId> Address <source>: <intent>` (or `AB#<TaskId>` when the fix is on a Task PR); no Task changes state. Class 1 or class 4 stops the follow-up.
7. **QA again** on the new head, unless every routed reviewer's handback says `BEHAVIOUR: unchanged`; then keep the earlier QA result and say so.
8. **Bring the records up to date.** (pbi-branch) Rewrite `pr/final.md` and apply it with `Set-PullRequestDescription.ps1`. Add a PBI comment with the follow-up row. Update `ledger.md`.
9. **Report.** Findings fixed, findings left and why, what the reviewer still has to confirm. Never complete a PR into the default branch and never arm auto-complete.

Limits: three review loops per follow-up PR, as for a Task.

## Close (`--close`)

`build-pbi <PBIId> --close`, run after people merged the work:

1. Freshness gate.
2. **(direct)** `Get-PullRequest.ps1` on every PR of every Task: each is `completed` into the inventory `defaultBranch` (or abandoned with a recorded reason). **(pbi-branch)** The final PR is `completed` into the inventory `defaultBranch`.
3. Every child Task is `Done` or descoped with a recorded reason. This includes each `QA:` Task: if one is not `Done`, stop and say a person still has to run it; never set it `Done`.
4. QA recorded every AC line `PASS` (from the PBI comment); if not, stop.
5. `Set-WorkItemState.ps1 -Id <PBIId> -State Done`; comment the merge commits.

## Output to the user

- The mode; per repo: the Task PR links (direct) or the PBI branch and final PR link (pbi-branch).
- Table: Task, PR(s), merge SHA, check runs, review verdicts, state.
- QA table: each AC line and result.
- Findings routed to the user or to QA (faults in untouched code, product questions) and the answers recorded.
- Stopped or skipped items (class 1/4, rework limit, declined merge, gate blocked) and what each needs.
- Remaining human work: merge the open PRs (direct) or the final PR (pbi-branch); run each `QA:` Task; then `build-pbi <PBIId> --close`. Findings on a PR: `build-pbi <PBIId> --followup <source>`.
- Take the tables from `ledger.md`; do not rebuild them from the conversation.

## Additional resources

- Orchestrator checks (tests, lint, build, texts, showcase browser test): [orchestrator-checks.md](orchestrator-checks.md)
- Karma launcher with browser extensions off: [tools/karma.noext.js](tools/karma.noext.js)
- Freshness, routing, prompts, PR and comment templates: [reference.md](reference.md)
- Sonar rules for C# / NUnit and the pre-push check: [sonar-rules.md](sonar-rules.md)
- Worked example: [examples.md](examples.md)
