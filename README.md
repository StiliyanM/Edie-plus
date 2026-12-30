# Edie Plus

A fork of [Edie](https://github.com/VassilAtanasov/Edie), packaged as the `edie-plus` plugin. The persona is still Edie. What it adds:

- **`fix-bug`**: a skill for fixing one refined Bug by the Policy fix-bug workflow. It fixes the fault once, on the branch that introduced it, and proves it with a test that fails first.

In `build-pbi`:

- **Direct mode is the default**: one PR per Task and repository straight to the default branch, which a person merges. `--pbi-branch` keeps the original flow (PBI branch, task PRs into it, one final PR).
- **Orchestrator checks before every review round** ([skills/build-pbi/orchestrator-checks.md](skills/build-pbi/orchestrator-checks.md)): tests (with a Karma launcher that keeps Chrome extensions off), the linter on every changed `.ts` and `.html` file, the build, and for front-end Tasks the Portal texts and a browser test in a local showcase with made-up data. Failures go back to the implementer before any reviewer sees the code.
- **Stacked Tasks**: the next Task may start on top of an unmerged one and is rebased onto the default branch after the merge.
- **Faults in code the Task must leave alone** go to the user or the human QA Task, not to the implementer.
- **Session rules**: rules given for one build go to `inputs/session-rules.md` in the run folder and every brief points to them.

Install it instead of Edie, not beside it: both plugins have the same skill names. Disable Edie with `claude plugin disable edie-plus@edie-plus`.

Cursor and Claude Code plugin for **Edie**. Edie automates the Unity Agents framework for long-running multi-task sessions. Edie orchestrates Unity agents, reusing their reference and knowledge base.

Edie operates on PXP Unity projects in Azure DevOps — Features and PBIs at https://dev.azure.com/pxphq/Unity.

It packages:

- Persona: introduce as Edie and route work to the matching skill
- Skills: `refine-pbi`, `refine-bug`, `build-pbi`, `fix-bug`, `review-db-pr`
- Disabled: `refine-feature`, `build-feature` (kept in `disabled-skills/`, not loaded)

The same `skills/` tree is loaded by both hosts. Cursor reads `rules/edie-plus.mdc`. Claude Code reads `agents/edie-plus.md` and, when the plugin is enabled, uses Edie as the session agent.

## Install in Cursor

Cursor loads Cursor Plugins from `~/.cursor/plugins/local/<plugin-name>/`.

From PowerShell:

```powershell
$src = "C:\git\Edie-plus"
$dst = Join-Path $env:USERPROFILE ".cursor\plugins\local\edie-plus"
New-Item -ItemType Directory -Force -Path (Split-Path $dst) | Out-Null
if (Test-Path $dst) { Remove-Item -Recurse -Force $dst }
Copy-Item -Recurse $src $dst
```

Then:

1. Settings → enable **Include third-party Plugins, Skills, and other configs**.
2. On a Team/Enterprise plan, an admin may need **Allow Local Plugin Imports**.
3. Command Palette → **Developer: Reload Window**.
4. Confirm `edie-plus` appears under Customize, with the five skills and the Edie rule.

Do not symlink the git folder into `plugins/local` — Cursor currently ignores those links. Copy (or recopy after you change files).

## Install in Claude Code

This repo is both the **marketplace** (`.claude-plugin/marketplace.json`) and the **plugin** (`.claude-plugin/plugin.json`, `skills/`, `agents/`).

### From GitHub

In Claude Code:

```text
/plugin marketplace add StiliyanM/Edie-plus
/plugin install edie-plus@edie-plus
/reload-plugins
```

Or from a shell:

```powershell
claude plugin marketplace add StiliyanM/Edie-plus
claude plugin install edie-plus@edie-plus
```

### From a local clone

```text
/plugin marketplace add C:\git\Edie-plus
/plugin install edie-plus@edie-plus
/reload-plugins
```

Or from a shell:

```powershell
claude plugin marketplace add C:\git\Edie-plus
claude plugin install edie-plus@edie-plus
```

To load this checkout for one session without installing:

```powershell
claude --plugin-dir C:\git\Edie-plus
```

After install, skills appear as `/edie-plus:refine-pbi`, `/edie-plus:refine-bug`, `/edie-plus:build-pbi`, `/edie-plus:fix-bug` and `/edie-plus:review-db-pr`.

Validate before publishing a change:

```powershell
claude plugin validate C:\git\Edie-plus --strict
```

## Skills

| Skill | Use when |
| --- | --- |
| `refine-pbi` | Give an implementation agent the architecture and coding detail for one PBI by filing its child Tasks: one per slice with the detail in its description, plus a `QA:` Task. Shown for review first; no comment is posted |
| `refine-bug` | File or enrich a Bug for an implementer |
| `fix-bug` | Fix one refined Bug: find the branch that introduced the fault, write a test that fails because of it, make the smallest fix, run the `build-pbi` checks and reviews, verify the Bug's own steps. A person merges into the default branch. `--into <branch or PR>` names the fix base; `--resume` continues; `--close` sets the Bug Done once the fix is on the default branch |
| `build-pbi` | Implement one PBI and its Tasks. Default: one reviewed PR per Task straight to the default branch, checked by the orchestrator first (tests, linter, build, showcase browser test for front-end); a person merges each. `--pbi-branch`: reviewed task PRs into a PBI branch, leaving one PR for a human. `--resume` continues in a new session; `--followup <source>` handles findings on the final PR; `--close` sets the PBI Done after the human merge. Implementers and code reviewers apply the Sonar C#/NUnit rules in `build-pbi/sonar-rules.md` |
| `review-db-pr` | Review the DB part of a PR (DACPAC `.sql`, EF Core, Dapper) against the Unity data rules and the DB Scripts Reviewers' rules. Findings first; one PR thread per finding and a fix branch into the PR's source branch only on the user's yes. build-pbi runs the same checklist when a task diff has DB files |

`refine-feature` and `build-feature` are **disabled** while they have known issues. Their files are kept in `disabled-skills/`, outside the `skills/` folder both hosts load, so they cannot be invoked. See `disabled-skills/README.md` to re-enable one.

## Layout

```
.cursor-plugin/plugin.json
.cursor-plugin/marketplace.json
.claude-plugin/plugin.json
.claude-plugin/marketplace.json
agents/edie-plus.md
settings.json
rules/edie-plus.mdc
skills/refine-pbi/
skills/refine-bug/
skills/build-pbi/            orchestrator-checks.md, tools/karma.noext.js
skills/fix-bug/              reuses the checks and prompts of build-pbi
skills/review-db-pr/
disabled-skills/refine-feature/
disabled-skills/build-feature/
```
