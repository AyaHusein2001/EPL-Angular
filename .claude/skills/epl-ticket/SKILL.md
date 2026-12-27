---
name: epl-ticket
description: Implement one of this project's tickets (EPL-01 to EPL-32) from start to report. Use when the user names a ticket, such as "start epl-09" or "do the next ticket".
---

# Implement a ticket

1. **Read the ticket.** Get it from the Notion database `epl-tickets.csv` with the Notion tools (data source `collection://44311c06-739d-807e-b2b4-000be9bec350`, column `userDefined:ID`). Read the description, acceptance criteria, notes and "Depends on". If the SQL query reaches its usage limit, query the board in `view` mode instead: `https://app.notion.com/p/44311c06739d80a9aa12eea8e67d4b02?v=1948569b98934644a6d196798718782c`. The board's Status column is not kept up to date; git shows what is done. If Notion is not available, ask the user to paste the ticket. Do not work from memory.
2. **Check the start.** The tickets it depends on must be in `main`. If one is pushed but not merged, branch from its branch and say so in the report. If there are uncommitted changes, find out what they are before doing anything with them. Branch from the latest `main`: `feature/EPL-NN-short-name`.
3. **Look before building.** Read the code the ticket touches and reuse what exists: guards, interceptors, validators, shared components, test helpers.
4. **Build it.** Follow `CLAUDE.md` and the rules. If the ticket has a server rule, enforce it in `server/` as well. When the ticket leaves something open, choose the simplest safe option and remember to mention it. Check what later tickets cover, so you do not build it early.
5. **Test it.** Cover every acceptance criterion, including the cases that must be refused. Then run the `epl-check` skill.
6. **Update the README** if commands, API routes, structure or conventions changed.
7. **Report.** Give each acceptance criterion with its result, then the choices the user should know about. Say plainly what is not finished or not tested. End by asking whether to commit, push and merge.

Once the user agrees: commit, check that `origin/main` has not moved, fast-forward `main`, and push the branch and `main` together so the pre-push checks run once.
