# AEGIS – Advanced Emergency Guardian & Intelligent Safety

**"Your Safety. Our Priority."** — *A smarter shield for everyone, everywhere.*

AEGIS is an installable mobile-first **PWA** and **Capacitor Android** emergency-response application backed by a Node.js HTTP server (`server.js`), SQLite (`node:sqlite`), `bcryptjs` password hashing, `httpOnly` JWT sessions + Capacitor Bearer token support, native Android & Web Geolocation, Gemini AI first-aid assistance, and automated real-time SOS admin email dispatch.

---

## Architecture Overview
- **Web / PWA App:** `index.html`, `style.css`, `app.js`, `app-config.js`, `sw.js`, `manifest.json`, `offline.html`, `icons/`
- **Build Output (`www/`):** Built via `npm run build` (`scripts/build-web.js`), injecting `API_BASE_URL` cleanly with zero secrets
- **Capacitor Android (`android/`):** `com.aegis.emergency` (`AEGIS Emergency`) with `@capacitor/geolocation` and `@capacitor/splash-screen`
- **Backend (`server.js`):** Node.js HTTP server + CORS + `/api/auth/*` + `/api/sos-alert` + `/api/sos-events` + `/api/gemini`
- **Database (`lib/db.js`) & Security (`lib/auth.js`):** SQLite (`DATABASE_URL`), `bcryptjs` (`cost=10`), HMAC-SHA256 JWT, input validation, and login/signup rate limiting

---

## Step-by-Step Setup & Deployment

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables (`.env`)
Copy `.env.example` to `.env` (never commit `.env`):

| Variable | Required | Description |
| --- | --- | --- |
| `PORT` | No | Server port (default `5500`) |
| `HOST` | No | Bind host (leave blank for dual-stack) |
| `PUBLIC_URL` | Recommended | Public HTTPS domain where backend is hosted |
| `API_BASE_URL` | Required for Mobile App | Live HTTPS backend URL baked into `www/app-config.js` during `npm run build` (e.g. `https://your-domain.com`) |
| `CORS_ALLOWED_ORIGINS` | Optional | Comma-separated extra allowed web origins |
| `DATABASE_URL` | Yes | SQLite file path (default `./data/aegis.db`) |
| `JWT_SECRET` | Yes | Random secret (`>= 16` chars) for signing session tokens |
| `ADMIN_EMAIL` | Yes | Admin email notified on SOS trigger |
| `RESEND_API_KEY` | One provider required | Resend API key (`re_...`) |
| `SOS_FROM_EMAIL` | Verified sender | Verified sender address (`AEGIS <sos@yourdomain.com>`) |
| `GMAIL_USER` / `GMAIL_APP_PASSWORD` | Alternative | Direct Gmail SMTPS credentials |
| `EMAILJS_SERVICE_ID`, `EMAILJS_TEMPLATE_ID`, `EMAILJS_PUBLIC_KEY` | Alternative | EmailJS REST credentials (+ optional `EMAILJS_PRIVATE_KEY`) |
| `FORMSPREE_ENDPOINT` | Alternative | Formspree endpoint URL |
| `GEMINI_API_KEY` | Optional | Google Gemini API key |

### 3. Deploy Globally (24/7 for Every Phone Worldwide)

#### Option A — 1-Click Render Blueprint (`render.yaml`, Recommended)
1. Push this repository to GitHub (`.env`, `data/`, `logs/`, `node_modules/`, `www/`, `.tools/` are automatically excluded by `.gitignore`).
2. In [Render](https://render.com) → **New + → Blueprint**, select your GitHub repo (`render.yaml` is detected automatically with persistent SQLite disk `/var/data/aegis.db`).
3. Fill in your secrets when prompted (`ADMIN_EMAIL`, `RESEND_API_KEY`, `SOS_FROM_EMAIL`, `GEMINI_API_KEY`) — `JWT_SECRET` is auto-generated.
4. Once live at `https://your-app.onrender.com`, verify `https://your-app.onrender.com/api/health`.

#### Option B — Docker (`Dockerfile` — Railway, Fly.io, Cloud Run, VPS)
```bash
docker build -t aegis-emergency .
docker run -d -p 5500:5500 -v aegis_data:/app/data --env-file .env aegis-emergency
```

#### Email Setup for Worldwide Multi-User Production
- With Resend's sandbox sender (`onboarding@resend.dev`), Resend only delivers to your own account email (`ADMIN_EMAIL`). To send SOS emails reliably to any custom address/domain globally, verify your own domain in Resend → **Domains** and set `SOS_FROM_EMAIL=AEGIS SOS <sos@yourdomain.com>`.

#### Connecting the Mobile APK to Your Deployed Global Domain
Set `API_BASE_URL=https://your-app.onrender.com` in `.env`, then run `npm run cap:sync`.

### 4. Build & Install the PWA
1. Generate the `./www` production bundle:
   ```bash
   npm run build
   ```
2. Open your deployed **HTTPS** website in Chrome/Edge (Android/Desktop) or Safari (iOS).
3. Click **Install AEGIS App** on the Login page (or **Install App** in the header / browser **Add to Home Screen** menu).

### 5. Build the Android App (Capacitor)
**Prerequisites (Manual Setup on Windows/macOS/Linux):**
- Install **Java JDK 17+** (`JAVA_HOME` configured)
- Install **Android Studio** + **Android SDK** (`ANDROID_HOME` configured, SDK Platform 34+ & Build Tools installed)

**Build, Sync & Open:**
```bash
npm run build
npx cap sync android
npx cap open android
```

**Generate Debug APK (Command Line):**
```bash
cd android
./gradlew assembleDebug
# Windows PowerShell: .\gradlew.bat assembleDebug
# Output: android/app/build/outputs/apk/debug/app-debug.apk
```

**Generate Signed Release APK / AAB for Google Play:**
1. Create a release upload keystore (keep `.jks` and passwords backed up safely outside Git):
   ```bash
   keytool -genkey -v -keystore aegis-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias aegis
   ```
2. In Android Studio: **Build → Generate Signed Bundle / APK → Android App Bundle (`.aab`)**, select `aegis-release.jks`, choose `release` build variant, and build:
   - Or configure `signingConfigs` in `android/app/build.gradle` and run:
     ```bash
     ./gradlew bundleRelease
     # Output: android/app/build/outputs/bundle/release/app-release.aab
     ```

### 6. Publish to Google Play Store
1. Create a Google Play Developer account at **Google Play Console**.
2. Create an app (**AEGIS Emergency**), complete the **App Content** declarations (Privacy Policy URL, Data Safety for Location/Personal Info/Email, Emergency/SOS category notes).
3. Upload `app-release.aab` to an **Internal Testing** or **Production** track, add store listing graphics (512x512 icon in `icons/icon-512.png`, screenshots, short & full descriptions), and submit for review.

---

## End-to-End Testing Checklist
1. **Install PWA:** Visit the live HTTPS URL on a phone/browser → verify **Install AEGIS App** button appears on Login page → install and launch in standalone mode.
2. **Sign-Up & Login:** Register a new account (verifying validation + duplicate email `409`), test wrong-password `401`, and verify valid login opens the AEGIS dashboard.
3. **GPS Permission Prompt:** Press SOS (or open SOS tab / native Android app) → verify runtime GPS permission prompt appears cleanly on first request.
4. **SOS with GPS Allowed:** Trigger SOS, confirm the 3-second countdown modal → verify `"Help request sent"` status and DB entry.
5. **SOS with GPS Denied:** Deny location permission and trigger SOS → verify alert still dispatches immediately with location marked `"Not available"`.
6. **Email Received with Map Link:** Check `ADMIN_EMAIL` (`subhanant5@gmail.com`) inbox for the `EMERGENCY ALERT` HTML email containing user details, emergency contact, medical info, timestamp, and clickable `https://www.google.com/maps?q=LAT,LNG` link.
7. **Offline Behavior:** Turn off Wi-Fi/Mobile Data → navigate to confirm friendly `offline.html` notice (*"Sending SOS email alerts requires an internet connection"* + saved emergency helplines) → trigger SOS offline to verify queuing and auto-retry upon reconnect.
8. **Logout:** Tap **Logout** → verify session clears (`401` on `/api/auth/me`) and app returns to the Login screen.
