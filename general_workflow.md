# General Feature-Development Workflow

This guide describes the usual path from being assigned an issue to merging a finished feature into its base branch. It is aimed especially at teammates who are new to software engineering or to working on a larger team.

You do not need to follow every step exactly. As you gain experience, you will develop a workflow that suits you, but this is a solid starting point.

## At a glance

1. Understand the issue.
1. Plan the feature.
1. Implement and verify small, reviewable changes.
1. Test the complete feature locally.
1. Open a pull request, test its preview, address feedback, and merge.

______________________________________________________________________

## 1. Start with the issue

### 1. Be assigned an issue

Your Tech Lead will assign you an item from the backlog on the [CMU Study Project Board](https://git.cmu.dev/ScottyLabs/study/projects/5). Once it is assigned, move it to the **To Do** column, even if you are not starting on it immediately.

If you have no active assigned issues, ask a lead.

### 2. Read it thoroughly and ask questions

Most issues include a problem or feature description followed by **acceptance criteria**, the conditions that must be true for the work to be considered done.

- If either is missing, add it to the issue first. Ask the issue's author what they intended if anything is unclear.
- Read the description and acceptance criteria carefully. Ask questions now, before implementation starts.
- If the issue requires product or technical decisions, discuss and record them now.
- Update the issue with any useful discoveries or decisions.

______________________________________________________________________

## 2. Prepare and plan

### 3. Create a branch

First, bring your local base branch up to date:

```bash
git fetch  # retrieves changes from the remote repo without updating your local branch
git checkout <base-branch-name>  # switches your local repo to the base branch
git pull  # updates your local base branch to the remote base branch
```

Then create your feature branch:

```bash
git checkout -b <your-branch-name>  # creates a new branch off of the current branch
```

Use a short, feature-focused branch name of one to three words separated by dashes, such as `calendar-export`. Do not include your name or Andrew ID; the repository already records ownership.

Move the issue to "In Progress" so we know you are starting on it and don't reassign it.

### 4. Write a high-level plan

After confirming the intended result, write a high-level plan. It should stand on its own and be more detailed than the issue. Someone should be able to understand the feature without first reading the issue, and if multiple people (or agents) implemented the feature based on that plan, the result should be the same (even if individual lines of code differ).

Describe:

- What you are implementing.
- How the feature should look and behave.
- The resulting user experience.
- The relevant code-design decisions, without low-level implementation detail.

This does not need to be formal prose. It may be a Markdown or text file, or a detailed prompt for an AI agent. The important part is that **you** make the product and design decisions; an agent can then help implement your vision.

### 5. Create a detailed implementation plan

Create a low-level implementation plan from the high-level plan. You may write it yourself or ask an agent to draft it; either way, make sure it includes verification steps.

Plan mode (often `/plan`) is useful for this. It can be helpful to save the plan in a file so you can edit it, revisit it when bugs or requirements change, and share it across agent sessions or tools. Planning should take multiple iterations and you should be able to explain trade-offs for your design decisions. Since AI can implement your plan quickly, it's expected that most of your time is spent creating a high-quality plan that you can explain and defend.

Read and understand every planned step. AI-generated plans can suggest work that does not make sense in your project or make assumptions you did not intend. It is much faster to correct those gaps now than after implementation begins.

### 6. Break the plan into concrete commits

Split the implementation into small, clear steps. Each step should be independently verifiable and ready to commit before you move to the next one.

You can define these steps yourself or ask an agent to suggest them from your implementation plan.

______________________________________________________________________

## 3. Implement and verify

### 7. Execute the plan

Implement each step, with or without AI assistance. If you use an agent, ask it to verify its work as well by writing tests. "Test-driven development" is often helpful, which means writing the tests for the step first (based on the plan), which should fail with the current code, then implementing the code for that step until it passes the tests. This often results in better code that more closely matches the plan, since the tests aren't just written to match an existing (possibly buggy) implementation, as well as a better test suite.

Run the application (see [`README.md`](README.md) for instructions) and fully test each step before committing it. Enter the development shell before committing; it installs and runs the Git hooks. Then repeat for the next step.

```bash
git add <files>
git commit -m "feat: describe the change"
```

Use a Conventional Commit message such as `feat: add calendar export` or
`fix: handle empty search results`. If a hook fails, address the failure and
commit again. See the [development guide](docs/development.md#daily-development) for setup and shell commands.

### 8. Verify the complete feature

When all implementation steps are done, test the feature thoroughly yourself.

You should already have a lot of tests from the last step, but they are likely not exhaustive yet. Write additional unit tests based on the **high-level plan**, not on the implementation. One useful approach is to start a separate agent session and ask it to reference only the plan. This helps expose cases where the implementation differs from the intended behavior.

Classify each new test by what it needs, not by the layer it exercises. Put any
database-free frontend, server, or utility test beside its source under `src/`
or in `test/unit/`. Put every PostgreSQL-backed test in `test/integration/`.
Both directories are discovered automatically by the test commands; never add a
test file directly under `test/`.

Fix the code (or, occasionally, the test when the test is genuinely incorrect) until the feature's unit tests pass. Also verify that all existing tests still pass. Repeat this process for integration tests.

### Running the automated tests locally

Use the [development guide](docs/development.md) to set up Nix, OpenBao,
Pitchfork, and the local database. From `nix develop`, run:

```bash
pnpm run test:unit
pnpm run test:integration
```

Alternatively, `pnpm run test:all` runs both suites and skips integration when
unit tests fail. The integration runner creates and destroys a disposable
PostgreSQL database unless `DATABASE_URL_TEST` is set to a dedicated test
database. Never use a development, shared, or production database for tests.
To stop on the first failure, append `--bail=1`, for example
`pnpm run test:unit --bail=1`.

### 9. Test different screen sizes

Any UI change must work on laptop, mobile, and tablet screen sizes.

In browser developer tools:

1. Press <kbd>⌘</kbd> + <kbd>Shift</kbd> + <kbd>C</kbd> on macOS, or <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>C</kbd> on Windows.
1. Select the device-emulation button in the top toolbar (it looks like a laptop and phone).
1. Use the first dropdown ("Dimensions") to select device sizes and shapes.

Try at least one laptop, phone, and tablet size. Make sure the UI remains usable and looks intentional in each.

______________________________________________________________________

## 4. Sync, open a PR, and test the preview

### 10. Update from the base branch

If the base branch has changed since you began, update your branch before pushing:

```bash
git checkout <base-branch-name>
git fetch
git pull
git checkout <your-branch-name>
```

Choose whether to rebase or merge before updating your branch:

- **Rebase** when you are the only person working on the feature branch and want a clean, linear commit history. This is usually best before opening a pull request, or when you have not shared the branch with others.
- **Merge** when the branch is shared, someone else may have based work on it, or you do not want to rewrite published history. Merging adds a merge commit but is the safer choice for collaborative branches.

Follow any repository- or lead-specific preference if one exists.

To rebase, run:

```bash
git rebase <base-branch-name>
```

If you have already pushed a branch that only you use, rebasing changes its commit history. Push the rewritten history with:

```bash
git push --force-with-lease
```

Use `--force-with-lease`, not `--force`: it refuses to overwrite remote commits you do not have locally.

To merge, run:

```bash
git merge <base-branch-name>
```

You may need to resolve merge conflicts. In VS Code, open the Source Control panel, select a conflicted file, and choose **Open in Merge Editor**. Once you resolve the conflicts, continue with `git rebase --continue` or complete and commit the merge.

Repeat [full-feature testing](#8-verify-the-complete-feature) and [responsive testing](#9-test-different-screen-sizes) afterwards. This matters: base-branch changes can break work that previously passed.

### 11. Push your branch and open a pull request

```bash
git push -u origin <your-branch-name>
```

Open the repository at [git.cmu.dev/ScottyLabs/study](https://git.cmu.dev/ScottyLabs/study), select **Pull Requests**, and choose **New pull request**. Select the correct base (usually ScottyLabs:main) and compare (ScottyLabs:[your-branch-name]) branches, fill out the PR template, and link the issue using `Closes #` followed by its number. Summarize the change, the checks you ran, and any remaining limitations in the PR. Open the PR before testing its preview.

The `Test` workflow runs only for pull-request events, not ordinary pushes: unit tests run first, followed by integration tests only if unit tests pass. Pushing further commits to the open PR updates it and runs the workflow again. The workflow generally takes ~5 minutes, but may take longer if other PRs are queued.

Nixbot and the shared CI workflow run additional platform checks. Kennel deploys a PR preview from the built artifact; inspect the latest commit's statuses and preview before requesting review. A preview comment depends on the platform's configuration and may not appear even when a preview exists.

### 12. Test the PR preview

Find the preview URL in the deployment status or PR comment once the preview is ready. If no comment is added, use the address `study-web-pr-<number>.scottylabs.net/feed`, replacing `<number>` with the PR number (not the issue number). Open it using HTTPS. Test the feature there thoroughly, including on multiple screen sizes. If a preview or check fails, investigate it before requesting review.

Kennel provisions a PostgreSQL database for the preview and the service applies migrations at startup. Preview testing can reveal issues that local testing misses, such as different environment variables or authentication configuration.

______________________________________________________________________

## 5. Review and merge the pull request

### 13. Request review

Once the feature works locally and in the PR preview, confirm all required
checks passed on the latest commit. Request review from the team leads and move the issue to "In Review".

### 14. Respond to review comments

Leads may ask questions, request code changes, or request additional tests. Reply to questions directly in the PR. You should not close and reopen the PR.

For code changes, update your branch, test the changes thoroughly, and push again. This updates the open PR, reruns its tests, and refreshes the Kennel preview. If the base branch changed, update your branch first; see [step 10](#10-update-from-the-base-branch). Your new code will show in the PR. Re-request review from each lead so we know you have updates ready.

### 15. Merge the pull request

After a lead approves the PR, you may merge it into the base branch yourself. One approval is sufficient, but it must come from a lead.

If the PR is out of date, update it from the base branch, test again, and push before merging.

- Tests are intentionally not rerun by a merge. Required PR checks must be green before merging.
- A merge into `main` causes Kennel to deploy production (usually about five minutes when no jobs are queued).

Monitor the Kennel commit statuses and deployment comment. Once it completes, verify the feature one final time. If anything breaks, revert the PR and contact the leads so the team can investigate; the problem may not be in your change.

______________________________________________________________________

## 6. Done!

Congratulations! You have implemented a feature and closed an issue for CMU Study. Move the issue to "Done". Let a lead know so they can assign your next task.
