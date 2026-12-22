# Kino Desktop Wrapper (Electron)

Running Kino as a desktop app lets **VTM GO**, **VRT MAX**, **VTM Nieuws**, and live sports sites open natively right underneath Kino's top bar with:

- **No `X-Frame-Options: DENY` or `frame-ancestors` blocking** (uses Chromium's native `WebContentsView`, not an `<iframe>`).
- **No editor preview sandbox.**
- **Persistent login sessions** (`persist:kino-tv`) — sign in to **VTM GO** or **VRT MAX** once inside Kino Desktop and stay logged in across restarts.
- **Built-in popup blocking** inside the embedded TV view.

## Quick Start (on your computer)

1. Download or clone this project and install its dependencies:
   ```bash
   npm install
   ```
2. Install Electron in your local copy (we recommend the Castlabs build below if you need Widevine DRM for VTM GO / VRT MAX live video):
   - **Standard Electron** (works immediately for non-DRM sites & sports):
     ```bash
     npm install -D electron
     ```
   - **With Widevine DRM** (needed for VTM GO & VRT MAX encrypted live TV):
     Use **Castlabs Electron** (`electron-releases`) and follow its EVS signing guide:
     https://github.com/castlabs/electron-releases
3. Start Kino's local server in one terminal:
   ```bash
   npm run dev
   ```
4. Launch Kino Desktop in a second terminal:
   ```bash
   npx electron electron/main.cjs
   ```
   To point directly at your published Kino URL instead of `localhost:3000`:
   ```bash
   KINO_APP_URL=https://ais-pre-la3wy3s45ijeslwigif5p2-1054326964576.europe-west2.run.app npx electron electron/main.cjs
   ```

Once launched, open the **TV** tab inside Kino Desktop and click **VTM GO Live**, **VTM Nieuws**, or **VRT MAX** — it loads directly inside Kino's window below the top bar and remembers your login.
