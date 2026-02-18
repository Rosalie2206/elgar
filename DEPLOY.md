# Deploying Elgar Finder

## GitHub Pages (recommended for web)

To deploy to **https://\<username\>.github.io/\<repo\>/**:

1. Push this project to a GitHub repo.
2. In the repo: **Settings → Pages → Build and deployment → Source**: choose **GitHub Actions**.
3. Push to `main` (or run the **Deploy to GitHub Pages** workflow from the Actions tab).

See **[GITHUB_PAGES.md](./GITHUB_PAGES.md)** for details and repo layout.

---

## Web (static site, any host)

1. **Build**
   ```bash
   npm run build
   ```
   or
   ```bash
   npm run build:web
   ```
   This runs `expo export --platform web` and outputs static files to the **`dist`** folder.

2. **Deploy the `dist` folder** to any static host:
   - **Vercel**: Connect the repo, set **Build command** to `npm run build:web`, **Output directory** to `dist`.
   - **Netlify**: Same; build command `npm run build:web`, publish directory `dist`.
   - **GitHub Pages / any static host**: Upload or CI-deploy the contents of `dist` (e.g. serve `dist/index.html` at `/`).

3. **Test locally**
   ```bash
   npx serve dist
   ```
   Then open http://localhost:3000 (or the port shown).

---

## iOS and Android (native apps)

Builds use [EAS Build](https://docs.expo.dev/build/introduction/). **Run these in your own terminal** (EAS needs to write to your home directory for login and cache).

1. **EAS CLI** is installed as a project dev dependency. From the project root:
   ```bash
   cd elgar-finder
   ```

2. **Log in to Expo** (opens browser or prompts for credentials)
   ```bash
   npm run eas login
   ```
   Or with a global install: `eas login`

3. **Configure the project** (first time only, if EAS suggests it)
   ```bash
   npm run eas build:configure
   ```
   The repo already includes `eas.json`.

4. **Build**
   - **iOS (App Store / TestFlight):**
     ```bash
     npm run build:ios
     ```
   - **Android (Play Store):**
     ```bash
     npm run build:android
     ```
   - **Both platforms:**
     ```bash
     npm run build:all
     ```

5. **Preview / internal testing** (APK for Android, ad-hoc for iOS)
   ```bash
   npx eas-cli build --platform android --profile preview
   npx eas-cli build --platform ios --profile preview
   ```

Builds run in the cloud; you get a link to download the IPA (iOS) or AAB/APK (Android). For store submission, use [EAS Submit](https://docs.expo.dev/submit/introduction/).

---

## Required assets

Ensure these exist for a correct app icon and splash (see `app.json`):

- `assets/images/icon.png`
- `assets/images/favicon.png`
- `assets/images/splash-icon.png`
- `assets/images/android-icon-foreground.png`
- `assets/images/android-icon-background.png`
- `assets/images/android-icon-monochrome.png`

If any are missing, add placeholders or update paths in `app.json`.
