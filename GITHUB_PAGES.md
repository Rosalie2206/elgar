# Deploy to GitHub Pages

Your app is set up to build and deploy to **GitHub Pages** via GitHub Actions.

**Live URL:** **https://Rosalie2206.github.io/elgar/**

## One-time setup on GitHub

1. **Enable GitHub Pages** (if not already):
   - Repo [Rosalie2206/elgar](https://github.com/Rosalie2206/elgar) → **Settings** → **Pages**.
   - Under **Build and deployment**, set **Source** to **GitHub Actions**.

2. **Trigger the workflow**
   - Push to `main` (the workflow runs on push), or
   - **Actions** tab → **Deploy to GitHub Pages** → **Run workflow**.

After the workflow finishes, the site will be at **https://Rosalie2206.github.io/elgar/**.

---

## Local test with base path

To test the same base path as GitHub Pages (`/elgar/`):

```bash
PAGES_BASE_PATH=/elgar/ npm run build:web
npx serve dist
```

Then open **http://localhost:3000/elgar/**.
