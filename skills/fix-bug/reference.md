# Fix Bug: reference

Shared material is in [../build-pbi/reference.md](../build-pbi/reference.md): paths, freshness gate, routing, handback blocks, conditions file, PR threads, target guard. This file holds only what differs for a Bug.

## Run folder

```
<workspace root>/.edie/fix-bug/<BugId>/
  ledger.md            rewritten at each checkpoint
  conditions.md        same shape as build-pbi; "Applies to" is the BugId, approver or QA
  inputs/              bug.txt, acceptance-criteria.txt, parent-acceptance-criteria.txt,
                       parent-scope.txt, session-rules.md (when the user gave rules)
  logs/                test and lint output, including the red and the green run
  reports/             <BugId>-<role>-r<round>.md, verify-r<round>.md
  pr/                  <BugId>.md (and <BugId>-<repo short name>.md for a second repository)
```

A working copy, never authority, never committed, never PAN or secrets. The preview worktree is the shared one, `.edie/preview/<repo>/`.

Ledger:

```markdown
# fix-bug <BugId>: ledger

Updated: <UTC time>   Policy: InSync @ <sha>
Bug: <title>   Severity: <n>   State: <state>   Parent: <PBIId>
Root cause: <file:line, one line>
Repo: <repo>   Fix base: <branch @ sha>   Why: <on the default branch | introduced in <branch>, commit <sha>>
Base owner: <user | name, agreed on <date>>
Routing (this session, for the report only): primary <role>, lead <role>, classes <list>

| Round | Head | Red at base | Green at head | Checks | Reviews | Verify | Stage |
|---|---|---|---|---|---|---|---|
| 1 | <sha> | fails: <actual result> | passes | clean | code PASS | 4/4 | awaiting merge |

PR: <!id, target, status>
Still shows the fault: <branches, and what brings the fix there | none>
Same cause elsewhere: <file:line list | none>
Waiting on the user: <question, or none>
```

`Stage`: `triage`, `red`, `fixing`, `checks`, `in review`, `rework`, `verifying`, `awaiting merge`, `merged into <branch>`, `on the default branch`.

## Shared prompts: what to replace

| In the build-pbi prompt | For a Bug |
|---|---|
| `Task AB#<TaskId>: <title>` | `Bug AB#<BugId>: <title>` |
| `<TASK_BRANCH>` / `<TARGET>` | the Bug's branch / the fix base |
| `inputs/task-<TaskId>.txt` | `inputs/bug.txt` |
| `inputs/scope.txt`, `inputs/tid.txt` | `inputs/parent-scope.txt`; there is no TID file |
| `<RUN_FOLDER>` | the fix-bug run folder |
| report and PR names with `<TaskId>` | the same names with `<BugId>` |
| `<implement-workflow>.md` | `fix-bug.md` (step 3) |

## Implementer prompt

The [build-pbi implementer prompt](../build-pbi/reference.md#implementer-prompt) with the replacements above, and in place of "Implement only this Task's scope":

```text
Fix only this Bug. Root cause (confirmed at <sha>): <file:line, one line>.
Decided fix: <one or two lines>. Out of scope: <same cause elsewhere, neighbouring faults>.

1. Write the test first. It states the Bug's expected result and fails because of the bug.
   Run it before you change product code and copy the failure line into your report.
   If it passes without a fix, stop: RESULT BLOCKED, and say what you saw.
2. Make the smallest change that turns it green. No refactoring, no new behaviour.
3. Existing tests that asserted the faulty behaviour: change them only when the Bug's
   expected result says so, and name each one in the report.
Commit: "AB#<BugId> <imperative intent>" with body "Parent PBI AB#<PBIId>."
```

Rework rounds use the build-pbi rework lines, with `AB#<BugId> Address review: <intent>`.

## Reviewer prompts

The [build-pbi review prompts](../build-pbi/reference.md#code-review-prompt) with the replacements above, and:

```text
This PR fixes a Bug. Also check, and treat a failure as must-fix:
- the fix removes the root cause, not only the symptom in the reported case;
- the new test fails because of the bug, not for another reason (the orchestrator's
  red/green line is in ledger.md);
- nothing beyond the Bug changed; a changed expectation in an old test is justified by the Bug;
- the result does not break a criterion in inputs/parent-acceptance-criteria.txt.
Name other places with the same cause under NEW-CONDITIONS (applies to: approver).
```

## Verification prompt

The [build-pbi QA prompt](../build-pbi/reference.md#qa-prompt) on the PR's head instead of the target branch, report in `reports/verify-r<round>.md`, and:

```text
Bug AB#<BugId>: inputs/bug.txt. First repeat its steps to reproduce, in order. The actual
result must be gone and the expected result must show.
Then check each line of inputs/acceptance-criteria.txt, and these criteria of the parent PBI
that touch the change: <list>.
Say which steps you could only run with made-up data, and what a person must still check in
a real environment.
```

A text-only fix needs no separate subagent: the code reviewer checks the text in every place that shows the key.

## PR description

Under 4,000 characters:

```markdown
AB#<BugId> — <Bug title>. Parent PBI AB#<PBIId>.

## Bug
<what the user sees, one or two sentences>

## Root cause
<file:line and why; introduced in <PR or commit>, if known>

## Fix
<what changed and why this is the smallest fix>
Target: <branch>, because <the fault is on it | it was introduced there>.

## Evidence
- Red: <test name> at <base sha>: <failure line>
- Green: same test at <head sha>
- <orchestrator checks line>

## Not changed
<same cause elsewhere, branches that still need the fix, or none>

## Reviewers
Lead: <leadReviewer>. Additional: <change-class reviewers or none>.

## Test plan
- [ ] New test fails without the fix and passes with it
- [ ] Orchestrator checks clean
- [ ] Code review verdict PASS recorded
- [ ] <security review PASS recorded | security not routed>
- [ ] The Bug's steps no longer reproduce it
```

## Bug comment

HTML, through `Add-WorkItemComment.ps1`:

```html
<p><b>fix-bug</b>: PR !<id> into <code><fix base></code> (<repo>), <merged @ sha | waiting for a person to merge>.</p>
<p>Cause: <one line>. Fix: <one line>.</p>
<p>Proof: <test name> failed at <base sha> and passes at <head sha>. Verified: <n>/<m> criteria; for a person: <list or none>.</p>
<p>Still needs the fix: <branches and what brings it there, or none>. Stays open until the fix is on <code><defaultBranch></code> ([ADO-010]).</p>
```

## States

Bug: `New` / `Approved` → `Committed` → `Done` (point in time; confirm with `Get-WorkItem.ps1`). There is no `In Progress` on a Bug. `Done` only through `--close`.

## Stop conditions

| Condition | State left | Report |
|---|---|---|
| Not refined, or the root cause does not hold in today's code | unchanged | what is missing; offer `refine-bug` |
| The Bug has its own building Tasks | unchanged | `build-pbi <BugId>` |
| Expected result contradicts a parent criterion | unchanged | both texts, side by side |
| Fix base belongs to someone else and no agreement yet | unchanged | whose, and what to ask them |
| The test passes without a fix | Committed | what was tried |
| Security-sensitive, P1 or live incident | unchanged | the role and human to involve |
| Class 1 or 4 | Committed | class and evidence |
| 3 loops without a pass | Committed | must-fix list |

## Example: four bugs on one unmerged page

Four Bugs were filed under PBI B, whose branch is stacked on PBI A's open branch.

| Bug | Fault found in | Fix base | Note |
|---|---|---|---|
| Rows of the previous merchant stay on a direct jump | a shared page guard, added by A, not on the default branch | A's branch | A's owner agrees first; B gets it when A is brought in; the sibling page has the same cause and is fixed by the same change |
| An overview text promises a mode that does not exist | a translation file, on the default branch since an earlier PBI | the default branch, or A's open PR if its owner takes it | text only |
| Add stays enabled without a country | B's own dialog | B's branch | the Bug asked to disable it until every input is filled, which contradicts a criterion of B: ask, then disable for the country only |
| A refusal text gives the wrong advice | a shared text, on the default branch | the default branch | another PBI plans to change the same text: tell its owner |
