# Deploy to GitHub Pages

Your app is set up to build and deploy to **GitHub Pages** via GitHub Actions. The site will be at:

**https://\<your-username\>.github.io/\<repo-name\>/**

## One-time setup on GitHub

1. **Push your code** to a GitHub repo (e.g. `AI-Elgar` or `elgar-finder`).

2. **Enable GitHub Pages**
   - Open the repo on GitHub → **Settings** → **Pages**.
   - Under **Build and deployment**:
     - **Source**: **GitHub Actions**.

3. **Trigger the workflow**
   - Push to the `main` or `master` branch, or
   - **Actions** tab → **Deploy to GitHub Pages** → **Run workflow**.

After the workflow finishes, the site will be live at the URL above.

---

## Repo layout

The workflow is written for a repo where the Expo app lives in the **`elgar-finder`** folder (e.g. repo `AI-Elgar` with folder `elgar-finder/`).

- If your **repo root is the app** (no `elgar-finder` folder):
  - Move `.github` to the repo root.
  - In `.github/workflows/deploy-pages.yml`:
    - Remove `defaults.run.working-directory: elgar-finder` and every `working-directory: elgar-finder`.
    - Change `cache-dependency-path` to `package-lock.json`.
    - Change `path` in **Upload artifact** to `dist`.

---

## Local test with base path

To test the same base path as GitHub Pages (e.g. `/elgar-finder/`):

```bash
PAGES_BASE_PATH=/elgar-finder/ npm run build:web
npx serve dist
```

Then open `http://localhost:3000/elgar-finder/`.
