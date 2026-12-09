# Greedy Clipboard History Dialog

A companion to the Clipboard History GNOME extension. Read `CONTRIBUTING.md`, `SECURITY.md` and the feature pages under `docs/` first; they are authoritative over this file.

Status of this file: written by Claude Code on 2026-11-29; approved by the owner on 2026-12-09.

## How to work

- The owner decides scope, behaviour, security posture and releases. Propose and record; never take an owner decision.
- A behaviour change that is not already decided needs the owner's decision first: stop, describe the change with
  evidence (the current rule, its test, the standard or hardware finding it rests on), propose an option, and wait.
- Small, reviewable commits on a feature branch; the owner merges. Never push to the default branch, never create or
  sign tags, never rewrite published history.
- Ground logic in the standard, the specification or a real test on the device, not in memory of similar tools.
- Prefer maintained open-source and platform capabilities over new custom code; no proprietary or commercially
  licensed component may be required for any function.

## Evidence and reporting

- Report only what you actually ran. Never claim a test passed, an install worked or a guarantee holds without
  evidence. Separate executed evidence (command, commit, result) from unverified assumptions.
- A check that did not run is reported as not run, never as passed.
- Run the tests and every CI job or script locally, with the workflow's own commands, before pushing. If you cannot
  see the hosted CI result, say so.
- Every background task and wait loop has an overall timeout; wait on an exact process ID or name, never on a
  pattern match of the command line.
- Add the user-facing entry to the changelog in the same commit, where the project keeps one.

## AI assistance

- No comprehensive human code review has taken place. Never describe the code as human-reviewed, and never record,
  draft as final or imply a human approval. An AI review is input, never approval.
- Never attribute work to the owner merely because the owner requested or approved it. Describe the owner by role
  only; no name beyond the public handle.

## Conventions

- Put a documentation tag directly above every important block of this project's own code and keep its entry in the
  docs; the tag check below must pass. IDs are short, stable and carry a component prefix, never numbers. Do not tag
  or document third-party code.
- English for code, comments, documentation and UI text.
- Every shell command block written for the owner starts by changing into the right directory with an absolute path.

## Hard limits

- No secrets, certificates, tokens or personal data in the repository, in logs, in test fixtures, in screenshots or
  in documentation.
- Test and example data are obviously fictitious: example.com/.org/.net, `.example`, `.test`, `.invalid`;
  192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24, 2001:db8::/32; artificial GUIDs; invented names.
- Companion, not fork: change only this project's own code (`feature/`, the patcher, the scripts, the tests); never the original's code.
- Never run `update-test-and-push.sh --push` and never answer its manual checks: only a person at a GNOME desktop can.

## Commands

```bash
cd /home/dev/.t3/projects/greedy-clipboard-history-dialog
tests/run-tests.sh --unit-only     # no build needed
tests/run-tests.sh                 # full run; the smoke test needs a GNOME desktop
```

Tag check: `tests/check_doc_tags.py` (tags are named per feature, such as `[gestures:tap]`, and documented on the feature's page under `docs/`).

Handover summary from the earlier chat sessions: `.claude/handover.md` (local to this machine, excluded from Git; the repository wins where they disagree).
