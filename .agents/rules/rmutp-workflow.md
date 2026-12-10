---
trigger: always_on
---

# RMUTP Sci-ExchengeSkill Project Workflow Rules

1. **Swarm Model Assignment (`/swarm`):**
   - Author / coding workers: always use `Gemini 4 Neon (High)` (`gemini-4-neon-high`).
   - Verifier / audit workers: always use `Gemini 4 Hydrogen (Medium)` (`gemini-4-hydrogen-medium`).

2. **Post-Edit Verification & Git Push:**
   - After code edits pass `npm.cmd run typecheck` and `npm.cmd run build`, always run `git add -A`, `git commit`, and `git push origin master` to GitHub.

3. **Windows PowerShell Commands:**
   - On Windows PowerShell, always use `npm.cmd` and `npx.cmd` instead of `npm` / `npx` (since `.ps1` execution policy is restricted).
