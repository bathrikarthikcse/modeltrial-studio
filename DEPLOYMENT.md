# Deployment Guide — ModelTrial Studio on GitHub Pages

ModelTrial Studio compiles to a 100% static frontend website in `dist/`. It requires **no backend server, no database hosting, no API keys, and no paid subscription**.

This guide is written so you can publish ModelTrial Studio **entirely through the GitHub website in your browser**—without using any terminal, Git CLI, PowerShell, or code editor.

---

## Option A: Browser-Only Upload & Free GitHub Pages Hosting (Step-by-Step)

### Step 1: Unzip the Package on Your Computer
1. Download `ModelTrial-Studio-GitHub-Ready.zip`.
2. Extract (unzip) it into a folder on your computer.
3. Open that extracted folder—you should see files like `index.html`, `package.json`, `bun.lock`, `README.md`, `src/`, `public/`, and `.github/`.

> **Important (Hidden `.github` Folder):** On Windows, macOS, or Linux, folders starting with a dot (like `.github`, `.gitignore`, `.env.example`, `.nojekyll`) may be hidden by default. Turn on **"Show hidden files"** in your file explorer before dragging files into GitHub so `.github/workflows/ci.yml`, `.github/workflows/deploy.yml`, and `public/.nojekyll` are included!

### Step 2: Create Your Public GitHub Repository
1. Sign in to [github.com](https://github.com) in your web browser.
2. Click the **`+`** icon in the top-right corner and select **New repository**.
3. Set **Repository name** to: `modeltrial-studio`
4. Set **Description** to:
   `An interactive Machine Learning Experimentation Studio for dataset exploration, preprocessing, model training, evaluation and experiment comparison. A Campus Fern product.`
5. Select **Public**.
6. Leave checkboxes unchecked (do **not** initialize with a conflicting README/gitignore) and click **Create repository**.

### Step 3: Upload Project Files via GitHub Website
1. On your new empty repository page, click the **uploading an existing file** link.
2. Select **all files and folders inside** your unzipped ModelTrial Studio folder (including `.github`, `public` containing `.nojekyll`, `src`, `docs`, `package.json`, `bun.lock`, `README.md`, etc. — **not** the outer parent folder itself) and drag them into the GitHub upload area.
   - Make sure `package.json` sits directly at the top level of the repository (`modeltrial-studio/package.json`), not inside an extra subfolder.
   - Wait until all files finish uploading.
3. Under **Commit changes**, enter a message such as `Initial ModelTrial Studio release` and select **Commit directly to the `main` branch**.
4. Click **Commit changes**.

### Step 4: Enable GitHub Pages via GitHub Actions
1. In your `modeltrial-studio` repository on GitHub, click **Settings** (top tab bar).
2. In the left sidebar under **Code and automation**, click **Pages**.
3. Under **Build and deployment → Source**, open the dropdown and choose **GitHub Actions** (not *Deploy from a branch*).

### Step 5: Trigger & Verify Your Live Website
1. Click the **Actions** tab at the top of your repository.
2. Click **Deploy to GitHub Pages** on the left, then click **Run workflow → Run workflow** (or wait for the automatic run triggered by your commit to `main`).
3. Wait ~1–2 minutes until both **Verify & Build Static Bundle** and **Deploy Pages** show green checkmarks.
4. Click the published link shown under **Deploy Pages**, or open:

   ```text
   https://YOUR-USERNAME.github.io/modeltrial-studio/
   ```

   *(Replace `YOUR-USERNAME` with your GitHub username.)*

---

## Why `.nojekyll` Prevents Blank Pages

By default, GitHub Pages runs Jekyll on published repositories. Jekyll ignores files and folders starting with an underscore (such as asset chunks under `_assets/` or other bundle patterns), resulting in **404 Not Found errors for JavaScript and CSS bundles** and causing a **blank white screen**.

ModelTrial Studio includes an empty `public/.nojekyll` file, which is copied to `dist/.nojekyll` during the Vite build. This instructs GitHub Pages to bypass Jekyll processing entirely and serve all static files correctly.

---

## How Routing & Base Paths Work

- **Vite Base Path (`vite.config.ts`)**: Defaults to `/` locally and reads `VITE_BASE_PATH` during production builds. In `.github/workflows/deploy.yml`, `VITE_BASE_PATH` is set automatically to `/${{ github.event.repository.name }}/` (which evaluates to `/modeltrial-studio/` when your repository is named `modeltrial-studio`).
- **Hash Routing (`LabContext.tsx`)**: Routes use URL hashes (`#/explorer`, `#/arena`, `#/reports`), so refreshing or sharing direct route URLs never returns a 404 on GitHub Pages.
- **Relative Assets (`index.html`, `site.webmanifest`)**: Favicons and manifest assets use `./` paths so icons load reliably under `/modeltrial-studio/`.

---

## Common Issues & Fixes

| Symptom | Likely Cause | How to Fix on GitHub Website |
| --- | --- | --- |
| Blank white page or 404 errors on CSS/JS | Missing `.nojekyll` file (Jekyll ignored asset chunks) | Ensure `public/.nojekyll` is included in the repository upload (turn on hidden files if needed). |
| Site shows only the `README.md` text | GitHub Pages **Source** is set to *Deploy from a branch* instead of *GitHub Actions* | Go to **Settings → Pages → Source** and select **GitHub Actions**, then re-run the **Deploy to GitHub Pages** workflow. |
| Blank white page or broken script/CSS URLs | Files were uploaded inside an extra nested folder (e.g. `ModelTrial/package.json` instead of `package.json` at root) | Ensure `package.json`, `index.html`, `src/`, and `.github/` are at the repository root. |
| Workflow missing in **Actions** tab | Hidden `.github` folder was skipped during drag-and-drop | Enable hidden files in your OS file picker or upload `ci.yml` and `deploy.yml` explicitly into `.github/workflows/`. |
| CI fails on `bun install --frozen-lockfile` | `bun.lock` was omitted from upload | Ensure `bun.lock` from the package is uploaded alongside `package.json`. |

---

## Local Production Preview (Optional for Developers)

```bash
VITE_BASE_PATH=/modeltrial-studio/ bun run build
bun run preview
```
