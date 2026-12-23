---
name: creatoros-continue
description: Resume CreatorOS 2.0 development from a project handoff, verify a previous CreatorOS milestone, or implement the next incomplete one. Use only for work on an existing CreatorOS project. Exclude requests to package this skill or publish content.
---

# Continue CreatorOS 2.0

Work in the user's CreatorOS project. Keep completed work intact. For a read-only review, inspect existing evidence and report findings. Skip commands that write files, implementation and documentation edits.

## Recover the current state

1. Read `AGENTS.md`, `PROJECT_STATE.md`, `ARCHITECTURE.md`, `ROADMAP.md` and `docs/handoff/next-session.md` where present. Find the original requirements and the acceptance criteria for the last reported success and the next open milestone.
2. Inspect the working tree with `git status --short --branch`, relevant staged and unstaged diffs, and recent commits. Preserve local edits and untracked work. If Git or a document is absent, state the gap and use available evidence. Do not initialize a repository or invent a milestone history.
3. Trace the relevant code from its entry point through its actual inputs, providers and outputs. Compare the implementation, tests and artifacts with the handoff. Inspect scripts before running or importing them. A test module can call a model or overwrite a render during test discovery.

## Check constraints before executing project code

- **Zero spending.** Use existing local tools, models and assets with no added cost. Check the configured endpoint and fallback behavior. Never make paid calls, enable billing, purchase assets or start trials. If a cost is uncertain, use an offline alternative and disclose any limits on verification. Keep credentials out of logs and handoffs.
- **Limited storage.** Find the documented limit, measure current use and free space, and account for temporary frames, caches and final exports. Prefer short previews in a fresh output location. If the limit is unknown, avoid large writes and downloads until it is known. Remove only disposable files created during this run. Preserve source assets and previous renders.
- **Human-only publication.** Keep media and drafts local for human review. Never upload, schedule or publish them. Isolate publishing integrations from tests and use local substitutes.

## Verify, then continue

Reproduce the last claimed success with the smallest meaningful test or render that exercises its acceptance criteria. Record the command, result and evidence. A prior export alone cannot establish that the current code works.

- If the milestone passes, leave it intact and select the next incomplete milestone in dependency order.
- If a check exposes a regression, isolate the failing part, fix it within scope and rerun the check before advancing. Reuse working components.
- If verification is blocked, distinguish missing prerequisites from demonstrated failures. Continue independent checks and report the precise gap. When the next task cannot be established from the evidence, ask for the missing decision before implementing speculative work.

Implement the selected milestone to its acceptance criteria. Reuse project conventions and add focused regression coverage. For creative work, apply both checks below.

### Genuine 3D animation

Trace the scene through 3D geometry, camera and transforms or rig animation to the rendered frames. Verify motion over time and depth cues such as changing occlusion or perspective. A pan, zoom or warp of a flat image counts as an animatic, even if exported as video. Keep useful animatics as previews and report the 3D requirement as open until demonstrated.

### Multi-agent creative refinement

Use the project's distinct creative agents for a draft, independent critique and revision. For example, have a storyboard agent propose a shot and a director flag a specific staging or timing problem. Apply the feedback and compare the revised shot with the draft. Record which agents ran, the critique and the observable change. If the agents are unavailable, label any manual review separately and leave multi-agent validation open.

## Test and hand off

Run the affected tests and the relevant end-to-end path within the constraints. For rendered work, play the new output or inspect frames at the beginning, middle, end and key transitions. Check motion, framing, continuity and visible artifacts. Check audio timing when applicable. Distinguish playback from sampled frames and metadata checks. Record which file and time points you inspected. If no render was available, explain why.

Update the project state, roadmap and handoff as applicable. Update architecture notes when the design changes. If no handoff exists, create a concise `docs/handoff/next-session.md` for the next developer. Review the final diff for unrelated changes.

Report the verified baseline, what changed, commands and outcomes, render observations, unresolved issues and the next concrete step. Separate failed, skipped and blocked checks. Mark a milestone complete only when evidence covers its acceptance criteria. Leave publication to the human.
