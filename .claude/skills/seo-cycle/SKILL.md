---
name: seo-cycle
description: Run the NXTGEN SEO team. The seo-expert agent measures, plans and makes the SEO changes itself; the development jobs it writes down go to the nxtgen-dev agent, which builds them at the same time in its own worktree. Use when the user asks for the SEO weekly cycle, the SEO daily check, the monthly SEO review, or to "run the SEO agent". Argument: weekly (default), daily or monthly.
---

# SEO cycle: seo-expert plus nxtgen-dev

You are the main session, the only one that can start agents. Coordinate the two agents; don't do their work yourself.

The argument is the cycle: `weekly` (default), `daily` or `monthly`.

## 1. Start the SEO expert

Start the `seo-expert` agent with: "Run the SEO <cycle> <check/cycle/review>. Today is <date>." Add anything from this conversation it can't know (for example a PR the user just merged). Wait for it to finish.

## 2. Send dev requests to the developer agent, in parallel

Read the `DEV REQUESTS` section of its final message. If there are none, skip to step 4.

For each request id:
1. Read the full request from `misc/Marketing/seo-agent/dev-requests.md`. The developer agent works in a separate worktree and can't see that git-ignored folder, so **paste the whole request into its prompt.** Check that it contains no analytics numbers; remove any before passing it on.
2. Start one `nxtgen-dev` agent per request with `isolation: "worktree"`, all in the same message so they run at the same time. Prompt: "SEO request <id> from the seo-expert agent. Follow the 'SEO requests from the seo-expert agent' section of your instructions. <the full request>"
3. Set the request's status to `in progress` in `dev-requests.md`.

When requests touch the same files, run them one after another instead, and say why.

## 3. SEO review of the developer agent's work

When a developer agent finishes, record its PR number in `dev-requests.md` with status `needs SEO review`. Send the PR number and the developer agent's report to the `seo-expert` agent (continue the same agent if it's still addressable, otherwise start it again) and ask for its review against the acceptance criteria. If it asks for changes, send them back to the developer agent (continue it) and repeat once. If it's still not right, report it to the user instead of looping.

## 4. Report to the user

Plain, short English (the user isn't an SEO expert):
- The result in one line (numbers as before → after).
- What the SEO expert changed itself (PR numbers), and what the developer agent built (PR numbers, and whether the SEO review passed).
- Top asks for Ian or the user.
- One line per PR asking the user to approve the merge, for example "Merge PR #52 (titles for 3 service pages)?"

**Never merge a PR yourself unless the user approves that PR in this conversation.** After an approved merge and deploy, ask the `seo-expert` agent to check it live and start the experiment clock. When the user approves a dev PR, set its request to `done`.

## Rules

- Nothing from `misc/Marketing/seo-agent/` goes into a commit, PR or agent prompt for a public PR: the repository is public.
- Never commit the user's own uncommitted files (for example anything under `misc/Marketing/nxtgenairconltd.com-audit/`). Stage files by name, never `git commit -a`.
- If an agent fails or a credential has expired, say so plainly in the report; don't paper over it.
