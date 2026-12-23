# Continue CreatorOS 2.0

A Codex skill for picking up an existing CreatorOS project between development sessions. It checks the previous milestone against the code and available renders, then works on the next unfinished milestone and leaves a handoff.

The package contains [instructions](skills/creatoros-continue/SKILL.md) and [Codex display settings](skills/creatoros-continue/agents/openai.yaml). It runs no background jobs. You supply the CreatorOS project, local tools and any models or assets its tests need.

## Install

Download or clone this repository. From the directory containing this README, run the following in a macOS or Linux terminal.

```sh
skills_dir="${CODEX_HOME:-$HOME/.codex}/skills"
mkdir -p "$skills_dir"
if [ -e "$skills_dir/creatoros-continue" ]; then
  echo "An existing creatoros-continue installation was left unchanged."
else
  cp -R skills/creatoros-continue "$skills_dir/"
fi
```

You can also copy the entire [creatoros-continue](skills/creatoros-continue) folder into your Codex skills directory manually. The default is `~/.codex/skills/`.

## Use

Open your **CreatorOS project** in Codex and start a new chat. For a first look, try a read-only review.

```text
Use $creatoros-continue for a read-only review. Which milestone can you
verify from existing evidence, and what still needs testing?
```

To continue development, use the full workflow.

```text
Use $creatoros-continue to verify the last CreatorOS 2.0 milestone,
implement the next incomplete one, run tests, inspect the render
and update the handoff.
```

## What counts as verified?

Suppose the roadmap marks a 3D shot complete, but the renderer only zooms into a PNG. The skill directs Codex to keep the preview, flag the missing 3D work and check the scene and motion before marking that milestone complete.

For creative revisions, the handoff should identify the agents involved, the critique and what changed on screen. It should also distinguish tests that passed from checks that failed or could not run.

The skill requires zero additional spending, respects the project's storage limit and leaves publication to a human. These are instructions for the coding agent. They do not enforce a system-wide spending cap or change account permissions.
