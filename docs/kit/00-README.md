# Prototype Kit — how to use these files

This folder is a reusable starter for running a **clickable portal prototype engagement with Claude**, distilled from the Sport Graphics portal project (Oct 2026). Everything client-specific has been stripped; `<placeholders>` mark what to fill in.

## What to upload to the new Claude project

Upload **all of these as project docs** (same paths):

| File | What it is |
|---|---|
| `01-prototype-playbook.md` | The method: stack, laptop setup, phases, chat pattern, working rules, hosting, lessons. The most important file. |
| `02-project-instructions.md` | Paste this into the new project's **custom instructions** field (not as a doc). |
| `templates/plan/<client>-prototype-plan.md` | The master brief every chat reads first. Rename for the client. |
| `templates/plan/build-spec.md` | The per-phase build spec with screens, data model, acceptance criteria, build-chat order and handoffs. |
| `templates/plan/demo-script.md` | Presenter script skeleton with click path / talk track / recovery. |
| `templates/context/discovery-review.md` | How to write up the client's current system (keep / change / add). |
| `templates/context/real-options.md` | Capture of the client's real option lists, with the privacy rules baked in. |
| `templates/questions-for-client.md` | Running question list pattern. |

Also upload the client's logo files (transparent PNG, light + dark variants) to the project **files** once you have them.

## First chat in the new project

Start a chat called **Planning HQ** and say:

> Read `01-prototype-playbook.md`, then create `plan/<client>-prototype-plan.md` from the template with what we know so far: client, ask, demo date, repo location. Then walk me through Phase 0 step by step.

## Where the code starts

Fork `Banksmyth/prototype-starter` (or your own cleaned fork of the SG repo — see the playbook, "Which repo to fork") into your GitHub account, clone to `C:\dev\<client>-portal` (not OneDrive), and connect that folder to the new project in the Claude desktop app.
