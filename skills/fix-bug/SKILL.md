---
name: fix-bug
description: >-
  Fixes one refined PXP Unity Azure DevOps Bug
  (https://dev.azure.com/pxphq/Unity) with the Unity agents, following the
  Policy fix-bug workflow: triage, a test that fails because of the bug, the
  smallest fix, the orchestrator checks, independent review, and a check of
  the bug's own steps before a person merges. Finds out first where the fault
  lives (the default branch or a branch that is not merged yet) and fixes it
  once, there. Use when the user says fix-bug, fix a Bug, or names a Bug ID to
  fix (for example Bug 334952). Not for filing or enriching a Bug (refine-bug)
  or for a Bug that has its own building Tasks (build-pbi).
---

# Fix Bug

Edie orchestrator for one PXP Unity **Bug** (https://dev.azure.com/pxphq/Unity). It runs `Pxp.Unity.Agents.Policy/orchestration/workflows/fix-bug.md`; where this file and the workflow differ, the workflow wins.

Announce before acting (`[GLB-070]`): session is **fix-bug** (edie-plus); triage is done as `bugbot-agent`; the fix goes to the primary resolved from `routing.json` at run time, and reviews run in fresh sessions of the resolved reviewers.

`<BUILD>` below is [../build-pbi/](../build-pbi/SKILL.md). This skill reuses its checks, prompts and handback blocks and does not repeat them. Read a linked section when its step comes up.

## When to use

| Situation | Skill |
|---|---|
| Bug not filed yet, no root cause, or `TBC` acceptance criteria | `refine-bug` first |
| Refined Bug, one coherent fix (one PR per repository) | **`fix-bug`** |
| Bug with its own child Tasks to build | `build-pbi <BugId>` |
| A reviewer's comment on a PR of a build | `build-pbi <PBIId> --followup <source>` |

## Hard rules

These rules of [build-pbi](../build-pbi/SKILL.md#hard-rules) apply unchanged, reading "Bug" for "Task" and "PBI": freshness gate, ADO only through `ado/*` scripts, routing at run time, one repository per PR, orchestrator checks before every review round, showcase stays local, session rules, independent review, reports go to files, conditions file, other people's threads, Sonar rules, no PAN or secrets, stop on class 1 and class 4, PowerShell 7, host-app i18n and package version.

Added for bugs:

- **One bug at a time**, each with its own branch and PR per repository. Several IDs are fixed one after the other. Put two bugs in one PR only when they have the same root cause, or when the user asks for it and both have the same repository and fix base; the PR then names every Bug and each keeps its own evidence.
- **Fix it once, where it was introduced.** Find the [fix base](#2-find-the-fix-base) before any code. Never fix the same fault on two branches, and never fix on a branch that only inherited it.
- **Red before green.** No fix without a test that fails because of the bug, on the code without the fix. See [step 4](#4-reproduce-red). A text-only fix is the exception.
- **Smallest fix.** No refactoring, no neighbouring faults, no new behaviour. Other places with the same cause are listed for the user, not silently fixed.
- **The Bug is not above the acceptance criteria.** If the Bug's expected result contradicts an acceptance criterion or Scope line of its parent PBI, stop and ask. Never pick a side silently.
- **Someone else's branch or PR.** Push to it, or open a PR into it, only after the user says its owner agreed. Record who and when in `conditions.md`.
- **Merge authority `[GLB-024]`.** A PR into a default, release or environment branch is merged by a person, always. A PR into an unmerged feature branch may be completed by the agent on the user's explicit yes for **that** PR, with the target guard of `<BUILD>` [reference.md](../build-pbi/reference.md#target-guard-pbi-branch); the guard's expected target is the fix base.
- **Bug `Done` only when the fix is on the default branch** (`[ADO-010]`), through `--close`. A merge into a feature branch is not `Done`.
- Do not edit the Bug's fields, move it to another parent, or change its severity. If the text is wrong, stop and offer `refine-bug <BugId>`.

## Inputs

Required: one Bug ID (or several, fixed in the given order).

Optional: `--into <branch or PR id>` (the fix base, when the user already knows it); session rules; `--resume`; `--close`.

## Workflow

```
fix-bug <BugId>:
- [ ] Preconditions + freshness gate; load the Bug, its parent PBI, related items
- [ ] Triage (bugbot-agent): severity, repo, routing, fast paths
- [ ] Fix base found and confirmed
- [ ] Plan shown; questions answered
- [ ] Bug → Committed if [ADO-009] holds
- [ ] Branch from the fix base
- [ ] Red: a test fails because of the bug
- [ ] Green: smallest fix by the primary; commit AB#<BugId>
- [ ] Orchestrator checks, with the red/green proof
- [ ] Push, PR, links
- [ ] Reviews in fresh sessions (max 3 loops)
- [ ] Verify the Bug's steps and criteria on the PR head
- [ ] Merge by a person, or directed per PR on a feature branch
- [ ] Bug comment; other branches that still need the fix are named
```

### Preconditions

Stop and ask if one fails.

1. `<BUILD>` preconditions 1 to 3 and, for front-end code, 5.
2. The work item is a **Bug**, not `Done`, `Rejected` or `Removed`, in the user's area or named by the user (`[ADO-012]`).
3. It is refined: Repro Steps with expected and actual result, a root cause with file evidence, and acceptance criteria with no `TBC`. Placeholder text in the monitoring fields does not block. If something is missing: stop and offer `refine-bug <BugId>`.
4. It has no child Task other than a `QA:` Task. If it has: that is `build-pbi <BugId>`.

Load the Bug, its parent PBI (acceptance criteria, Scope, Technical Implementation Details) and Bugs or PBIs the text names. Read the parent's run folder `.edie/build-pbi/<PBIId>/conditions.md` if it exists: the fault may be recorded there with a decision. Save what subagents need to `inputs/` in the [run folder](reference.md#run-folder).

### 1. Triage

As `bugbot-agent` (Policy `agents/bugbot-agent.md`), workflow step 1:

- Confirm the root cause **in today's code**: the cited files and lines on the fix base, not the Bug's text. If the evidence no longer holds, stop and offer `refine-bug`.
- Resolve routing for the affected paths ([reference](../build-pbi/reference.md#routing)), with carve-outs and change classes.
- Fast paths: security-sensitive (card data, auth bypass, crypto) → stop, name `security-review-agent` and a human. P1 on the payment path, or a live incident → stop, name `software-reliability-agent`.
- Search for the same cause elsewhere (sibling pages, the shared component's other users). List the hits with file and line.
- Check the expected result against the parent PBI's criteria and against related PBIs that own the shared text, component or contract.

### 2. Find the fix base

The fix base is the branch the fix is cut from and merged into. After `git fetch origin`, per repository:

1. Is the faulty code on `origin/<defaultBranch>`? Check the lines themselves (`git grep`, `git show`), not only the file.
2. If not, which unmerged branch introduced it? `git log -S '<faulty text>' origin/<branch> -- <file>` finds the commit; `git merge-base` between the branches shows whether one is stacked on the other.

| The faulty code is | Fix base |
|---|---|
| on the default branch | the default branch |
| only on one unmerged branch | that branch |
| on branch B, which is stacked on A, and introduced in A | **A**. B gets it when A is brought in. |
| on the default branch, and an open PR already changes the same lines | ask: that PR's branch (if its owner agrees) or the default branch |

Introduced by an earlier, merged change is still "on the default branch", even when an open branch also shows it. If a branch merges while the work is under way, find the fix base again.

### 3. Plan

Show the user, before any code: root cause with file and line, fix base and why, whose branch it is, the smallest fix, the test that will fail first, other places with the same cause, and which branches still need the fix afterwards. Ask only what would change the work (AskUserQuestion, recommended option first): an expected result that contradicts a criterion, a fix base that belongs to someone else, a shared text or component another item owns. Record answers in `conditions.md`. With no open question, go on.

Then set the state: `Committed` when the `[ADO-009]` bar holds, naming this plan as the next step because the Bug has no Tasks. Otherwise leave it and say why. A Bug has no `In Progress` state.

Branch: `<prefix>/<BugId>-<slug>` from `origin/<fix base>`, prefix and slug as in `<BUILD>` [Branches](../build-pbi/SKILL.md#2-branches).

### 4. Reproduce (red)

The primary first writes a test that fails **because of the bug**: the assertion states the Bug's expected result, and the failure shows the Bug's actual result. A compile error or a missing provider is not a reproduction. Follow the real path of the fault: for a routing fault use the real router, for a refusal the real error shape.

- The test passes without a fix: the fault is not where the Bug says. Stop and report; do not write a fix.
- A fault a test cannot reach (layout, host app only): reproduce it in the showcase preview or the running app, and record the steps and what was seen. Say in the PR that no automated test covers it, and why.
- A text-only fix (a value in a translation file) needs no new test. The evidence is the old and new value, that the file parses, and every place that shows the key.

### 5. Fix (green)

Dispatch the primary with the [implementer prompt](reference.md#implementer-prompt). The test and the fix go in one PR. A shared text must be right in every place that shows it, and sibling locales that hold the key change with it.

### 6. Orchestrator checks

Run [orchestrator-checks.md](../build-pbi/orchestrator-checks.md) on the handed-back head, with `<base>` the fix base commit. Add the **red/green proof**, run by the orchestrator itself:

1. In the preview worktree at `<head>`, put the changed product files back to `<base>` (`git checkout <base> -- <product files>`; remove product files the fix added), keep the new test, and run it. It must fail with the Bug's actual result.
2. `git checkout <head> -- <product files>`, run it again. It must pass.
3. The worktree shows no leftover change to product files.

A test that passes in step 1 proves nothing: rework. Sort other findings as that file says.

### 7. PR and review

As `<BUILD>` steps [3.5 to 3.9](../build-pbi/SKILL.md#3-per-task), with these differences: the target is the fix base, the title is `AB#<BugId> <intent>`, the PR is linked to the Bug and its parent PBI, the description is [this one](reference.md#pr-description), and reviewers get the [bug lines](reference.md#reviewer-prompts). After 3 loops without a pass: stop, comment on the Bug, report.

### 8. Verify

Before anyone merges, launch one fresh QA subagent on the PR's head ([prompt](reference.md#verification-prompt)). It repeats the Bug's own steps, checks every acceptance criterion of the Bug, and the parent PBI's criteria that touch the changed behaviour. `UNVERIFIABLE` never counts as a pass: name it as human work. A failure is rework (step 5) and counts as a loop. A new head after verification needs verification again, unless every reviewer says `BEHAVIOUR: unchanged`.

### 9. Merge

- **Into the default branch:** say the PR is ready for a person, with the full URL and verdicts. Do not merge, do not arm auto-complete.
- **Into an unmerged branch:** ask for this PR by name (source, target, method, verdicts). On an explicit yes: freshness gate, target guard, `Complete-PullRequest.ps1 -Id <id> -HumanDirected -Squash -DeleteSourceBranch`. If the branch is someone else's, its owner merges, unless the user says the owner agreed to this merge.

Confirm the merge on `origin`. Then comment on the Bug ([template](reference.md#bug-comment)) and tell the user:

- which branches still show the fault and how each gets the fix (for a stacked branch: when its base is brought in);
- other places with the same cause, each with an offer to file it through `refine-bug`;
- a parent PBI whose `QA:` Task or criteria this fix touches.

## Resume (`--resume`)

Read `ledger.md`, `conditions.md` and `inputs/session-rules.md`. Resolve routing and the fix base again: a base branch may have merged since. Reconcile with Azure DevOps and `origin` as in `<BUILD>` [reference](../build-pbi/reference.md#resume-reconcile); they win over the ledger. A yes given in an earlier session is not merge direction.

## Close (`--close`)

After people merged the work:

1. Freshness gate. Every PR of the fix is `completed`.
2. The fix is on `origin/<defaultBranch>` in every repository: look for the fixed lines and the test, as a squash changes the commit id. If it is only on a feature branch, stop and say which PR it waits for.
3. Every acceptance criterion of the Bug is `PASS`, or a person confirmed the ones recorded as unverifiable.
4. A `QA:` Task of the Bug is `Done` (a person sets it).
5. `Set-WorkItemState.ps1 -Id <BugId> -State Done`, and a comment with the resolution summary (workflow step 6).

## Output to the user

- Per Bug: root cause in one line, fix base, PR link, red/green proof, review and verification verdicts, state.
- Where the fault still is and what brings the fix there.
- Findings left alone, and questions with their answers.
- Remaining human work: merges, manual checks, then `fix-bug <BugId> --close`.

## Additional resources

- Run folder, prompts, PR and comment templates, stop conditions, example: [reference.md](reference.md)
- Checks, shared prompts and handback blocks: [../build-pbi/orchestrator-checks.md](../build-pbi/orchestrator-checks.md), [../build-pbi/reference.md](../build-pbi/reference.md)
