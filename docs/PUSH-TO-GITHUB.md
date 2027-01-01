# Push to github.com/WRLDInc/DesignSystem

This repo has been initialized locally and is ready to push. Because the sandboxed environment in which these assets were generated doesn't have GitHub CLI or push credentials, the final push is a one-step operation you run locally.

## One-time setup

1. **Create the empty repo on GitHub.** Either:
   - Via browser: [github.com/new](https://github.com/new) → owner `WRLDInc`, name `DesignSystem`, visibility Private (recommended initially), **do NOT** initialize with README/LICENSE/.gitignore — this repo already has them.
   - Or via `gh` locally:
     ```bash
     gh repo create WRLDInc/DesignSystem --private --description "Canonical design system for WRLD Inc. and all WRLD brands."
     ```

## Push

From the workspace folder on your machine:

```bash
cd "WRLD Dev & Design/DesignSystem"

# Verify the local repo is clean and on main
git status
git log --oneline -n 5

# Add the remote (use SSH if you prefer)
git remote add origin git@github.com:WRLDInc/DesignSystem.git
# or: git remote add origin https://github.com/WRLDInc/DesignSystem.git

# Push the initial commit
git push -u origin main
```

## Recommended repo settings on GitHub

Once pushed:

- **Default branch:** `main`.
- **Branch protection on `main`:** require PR review (at minimum: Ridgeway approval on any file in `brand/`, `tokens/`, `assets/logos/`).
- **Visibility:** public. Nothing private goes in this repo.
- **Homepage URL:** `https://wrld.design`.
- **Topics:** `design-system`, `brand-guidelines`, `wrld`, `tokens`, `msp`.

## Deploying the styleguide

The styleguide is part of wrld.design, at https://wrld.design/styleguide/. The site is the Cloudflare Worker `wrlddesign`:
every push to `main` runs `npm run build` and deploys `dist/`, and a pull request gets a preview address. There is nothing
to upload by hand.

- **Locally:** `npm run styleguide` builds the site and serves `dist/` on port 4747. The menu, search and footer go in at
  build time, so the `styleguide/` folder on its own has none of them.
- **On another host:** build with `npm run build` and serve the contents of `dist/` from the root of a domain. Its links start
  at `/`, so it does not work from a subfolder.

## After the first push

- Tag `v0.1.0` — `git tag v0.1.0 && git push --tags`.
- Open a draft PR with any day-one follow-ups (e.g., "resolve wrld.one scope", "reconcile with Baseline.is").
- Add the link to `brand/CLAUDE.md` from `baseline.is/brand/wrld` as the cross-reference in the open-questions section.
