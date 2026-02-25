# Production deployment: GitHub, Vercel, GoDaddy

This app has two parts:

- **Frontend** (Vite/React): deploy to **Vercel**
- **Backend** (Node/Express): deploy to a Node host (**Railway** or **Render**); it uses sessions, Google OAuth, Neon DB, and cannot run as static-only on Vercel

Use **GitHub** for the repo and **GoDaddy** to point your domain at Vercel (and optionally at the backend).

---

## 1. GitHub

1. Create a new repository on [GitHub](https://github.com/new) (e.g. `weekwise` or `calendar-app`). Do **not** initialize with a README if your project already has files.
2. In your project folder:

   ```bash
   git init
   git add .
   git commit -m "Initial commit"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO.git
   git push -u origin main
   ```

3. Ensure `.env` is **not** committed (it’s in `.gitignore`). Never push secrets.

---

## 2. Backend (Railway or Render)

The API must run on a host that supports long-running Node and env vars. Use either **Railway** or **Render**.

### Option A: Railway

1. Go to [railway.app](https://railway.app) and sign in with GitHub.
2. **New Project** → **Deploy from GitHub repo** → select your repo.
3. Railway may detect the app; set **Root Directory** to the repo root and **Build Command** to none (we only run the server). Set **Start Command** to:  
   `node server/index.js`  
   (Or leave default if it already runs `node server/index.js`.)
4. In the service **Variables** tab, add (replace with your real values):

   | Variable | Value |
   |----------|--------|
   | `NODE_ENV` | `production` |
   | `PORT` | (Railway sets this automatically; optional to set) |
   | `SESSION_SECRET` | Long random string (e.g. from `openssl rand -hex 32`) |
   | `FRONTEND_ORIGIN` | Your Vercel URL, e.g. `https://yourapp.vercel.app` (or custom domain later) |
   | `OPENAI_API_KEY` | Your OpenAI API key |
   | `DATABASE_URL` | Neon connection string (from Neon dashboard) |
   | `GOOGLE_CLIENT_ID` | Google OAuth client ID |
   | `GOOGLE_CLIENT_SECRET` | Google OAuth client secret |
   | `AWS_ACCESS_KEY_ID` | (if using PDF syllabus upload) |
   | `AWS_SECRET_ACCESS_KEY` | (if using PDF syllabus upload) |
   | `AWS_REGION` | e.g. `us-east-1` |

5. In **Settings**, open the **Networking** section and add a **Public Domain** (e.g. `yourapp-api.up.railway.app`). Note this URL — the frontend will call it.
6. In [Google Cloud Console](https://console.cloud.google.com/apis/credentials) → your OAuth 2.0 Client ID → **Authorized redirect URIs**, add:  
   `https://yourapp-api.up.railway.app/api/auth/google/callback`  
   (use your actual Railway URL).

### Option B: Render

1. Go to [render.com](https://render.com) and sign in with GitHub.
2. **New** → **Web Service** → connect your repo.
3. Configure:
   - **Build Command:** leave empty or `npm install`
   - **Start Command:** `node server/index.js`
   - **Instance type:** Free or paid
4. In **Environment**, add the same variables as in the Railway table above (`NODE_ENV`, `SESSION_SECRET`, `FRONTEND_ORIGIN`, `OPENAI_API_KEY`, `DATABASE_URL`, Google OAuth, AWS if needed).
5. After deploy, Render gives a URL like `https://yourapp.onrender.com`. Add this callback to Google OAuth:  
   `https://yourapp.onrender.com/api/auth/google/callback`

   **Note:** On Render’s free tier, the service may sleep after inactivity; the first request after that can take 30–60 seconds to wake up. For always-on behavior, use a paid plan or Railway.

---

## 3. Vercel (frontend)

1. Go to [vercel.com](https://vercel.com) and sign in with GitHub.
2. **Add New** → **Project** → import your repo.
3. **Framework Preset:** Vite. **Root Directory:** `./` (repo root).
4. **Environment variables** (important — `VITE_*` are baked in at build time):

   | Name | Value |
   |------|--------|
   | `VITE_AI_API_URL` | Your backend base URL + `/api/chat`, e.g. `https://yourapp-api.up.railway.app/api/chat` |

   If you use the Neon storage API from the frontend, also set:

   | Name | Value |
   |------|--------|
   | `VITE_API_URL` | Backend base URL, e.g. `https://yourapp-api.up.railway.app` |

5. Deploy. Your app will be at `https://yourapp.vercel.app` (or the name you chose).
6. After adding a custom domain (e.g. from GoDaddy), set **FRONTEND_ORIGIN** on the backend to that URL (e.g. `https://weekwise.com`) so Google OAuth redirects correctly.

---

## 4. GoDaddy (custom domain)

1. In **Vercel**: Project → **Settings** → **Domains** → add your domain (e.g. `weekwise.com` or `www.weekwise.com`).
2. Vercel will show the DNS records you need. Usually:
   - **A** record: `@` (or `www`) → Vercel’s IP, or  
   - **CNAME** record: `www` → `cname.vercel-dns.com` (Vercel may show a different CNAME target).
3. In **GoDaddy**: go to your domain → **DNS** or **Manage DNS**.
   - Add the **A** or **CNAME** record Vercel gave you (replace any existing conflicting record for that name).
   - For root domain (`weekwise.com`), Vercel often recommends an A record to `76.76.21.21` or a CNAME to `cname.vercel-dns.com`; follow what Vercel shows.
4. Wait for DNS to propagate (minutes to 48 hours). Vercel will issue SSL for your domain.
5. **Backend:** If you want a custom domain for the API (e.g. `api.weekwise.com`), you can add a CNAME on GoDaddy pointing to your Railway/Render hostname (if the host supports custom domains). Then set **FRONTEND_ORIGIN** to `https://weekwise.com` and use `https://api.weekwise.com` as the backend URL in `VITE_AI_API_URL` and in Google OAuth redirect URI.

---

## 5. Checklist

- [ ] Repo on GitHub; `.env` not committed.
- [ ] Backend deployed (Railway or Render) with all env vars; public URL works.
- [ ] Google OAuth redirect URI updated to backend URL (e.g. `https://your-api.up.railway.app/api/auth/google/callback`).
- [ ] Frontend deployed on Vercel with `VITE_AI_API_URL` (and `VITE_API_URL` if used).
- [ ] Backend `FRONTEND_ORIGIN` set to Vercel URL (or custom domain).
- [ ] Custom domain on Vercel and DNS on GoDaddy; after propagation, set `FRONTEND_ORIGIN` to the custom domain if you use it.

---

## 6. Local production check

- Backend: `NODE_ENV=production FRONTEND_ORIGIN=https://yourapp.vercel.app SESSION_SECRET=some-long-secret node server/index.js`
- Frontend: build with `VITE_AI_API_URL=https://your-api-url/api/chat` and open `dist/index.html` or run `npm run preview` with the same env to confirm the app talks to the API.
