# 🧠 AI Meeting Memory Assistant — Complete Setup Guide (Beginner Friendly)

This guide assumes you have **never run this project before** and walks you through every single step, in order, with exact commands and exact folders.

---

## 1. Complete Project Folder Structure

Place all files exactly as shown below. The **root folder** is `ai-meeting-memory/` — this is the folder you will open in VS Code.

```
ai-meeting-memory/                          ← OPEN THIS FOLDER IN VS CODE
│
├── backend/                                 ← Node.js + Express API
│   ├── ai/
│   │   ├── whisper.service.js               (Speech-to-text via OpenAI Whisper)
│   │   ├── gemini.service.js                (Gemini analysis, chat, embeddings)
│   │   ├── embeddings.service.js            (ChromaDB chunking & retrieval)
│   │   └── pipeline.service.js              (Orchestrates the full AI pipeline)
│   │
│   ├── config/
│   │   ├── database.js                      (MongoDB connection)
│   │   └── chroma.js                        (ChromaDB client)
│   │
│   ├── controllers/
│   │   ├── auth.controller.js
│   │   ├── chat.controller.js
│   │   ├── dashboard.controller.js
│   │   ├── meeting.controller.js
│   │   └── search.controller.js
│   │
│   ├── middleware/
│   │   ├── auth.middleware.js
│   │   ├── errorHandler.js
│   │   ├── notFound.js
│   │   ├── upload.middleware.js
│   │   └── validate.middleware.js
│   │
│   ├── models/
│   │   ├── User.js
│   │   ├── Meeting.js
│   │   └── ChatMessage.js
│   │
│   ├── routes/
│   │   ├── auth.routes.js
│   │   ├── chat.routes.js
│   │   ├── dashboard.routes.js
│   │   ├── meeting.routes.js
│   │   └── search.routes.js
│   │
│   ├── scripts/
│   │   └── seed.js                          (Creates demo user + demo meeting)
│   │
│   ├── utils/
│   │   ├── apiResponse.js
│   │   ├── jwt.js
│   │   └── logger.js
│   │
│   ├── uploads/                             ← AUTO-CREATED on first upload (do NOT create manually)
│   ├── logs/                                ← AUTO-CREATED by Winston logger
│   ├── app.js                               (Express app config)
│   ├── server.js                            (Entry point — run this file)
│   ├── package.json
│   └── .env                                 ← YOU CREATE THIS (see Section 6)
│
└── frontend/                                ← React + Vite + Tailwind
    ├── public/                              (optional static assets)
    ├── src/
    │   ├── components/
    │   │   └── layout/
    │   │       ├── AppLayout.jsx             (Sidebar + nav for logged-in pages)
    │   │       └── AuthLayout.jsx            (Layout for login/register)
    │   │
    │   ├── pages/
    │   │   ├── LoginPage.jsx
    │   │   ├── RegisterPage.jsx
    │   │   ├── DashboardPage.jsx
    │   │   ├── MeetingsPage.jsx
    │   │   ├── MeetingDetailPage.jsx
    │   │   ├── UploadPage.jsx
    │   │   ├── SearchPage.jsx
    │   │   ├── ChatPage.jsx
    │   │   └── ProfilePage.jsx
    │   │
    │   ├── services/
    │   │   └── api.js                       (Axios client + all API calls)
    │   │
    │   ├── store/
    │   │   └── authStore.js                 (Zustand auth state)
    │   │
    │   ├── utils/
    │   │   ├── helpers.js
    │   │   └── uuid.js
    │   │
    │   ├── App.jsx                          (Router setup)
    │   ├── main.jsx                         (React entry point)
    │   └── index.css                        (Tailwind + custom styles)
    │
    ├── index.html
    ├── package.json
    ├── vite.config.js
    ├── tailwind.config.js
    ├── postcss.config.js
    └── .env                                 ← YOU CREATE THIS (see Section 6)
```

> 💡 **Note:** `node_modules/` folders are NOT included — they get created automatically when you run `npm install` (Section 7).

---

## 2. Which Folder to Open in VS Code

Open the **root folder** `ai-meeting-memory/` (the one containing both `backend/` and `frontend/`) as a single VS Code workspace.

```
File → Open Folder → select "ai-meeting-memory"
```

You will run commands in **two separate terminals** — one for `backend/`, one for `frontend/`. Use VS Code's built-in terminal (`` Ctrl + ` `` or `` Cmd + ` ``) and split it into two panes.

---

## 3. Prerequisites (Install Before Starting)

| Tool | Version | Why it's needed | Download |
|------|---------|------------------|----------|
| **Node.js** | v18 or v20 (LTS) | Runs both backend and frontend | https://nodejs.org |
| **npm** | Comes with Node.js | Package manager | (bundled) |
| **MongoDB Community Server** | v7.x | Database for users/meetings/chat | https://www.mongodb.com/try/download/community |
| **Python** | 3.9+ (optional) | Only needed to run ChromaDB locally | https://www.python.org/downloads |
| **Git** | Latest | Clone/version control (optional) | https://git-scm.com |
| **VS Code** | Latest | Code editor | https://code.visualstudio.com |

### Recommended VS Code Extensions
- **ESLint** (`dbaeumer.vscode-eslint`)
- **Tailwind CSS IntelliSense** (`bradlc.vscode-tailwindcss`)
- **ES7+ React/Redux/JS snippets** (`dsznajder.es7-react-js-snippets`)
- **MongoDB for VS Code** (`mongodb.mongodb-vscode`) — optional, to inspect your DB
- **DotENV** (`mikestead.dotenv`) — syntax highlighting for `.env` files

### API Keys You Need (Get These First)

1. **Google Gemini API Key** (required for AI analysis, embeddings, chat)
   - Go to https://aistudio.google.com/app/apikey
   - Sign in with Google → "Create API Key" → copy it
   - This has a **free tier**, sufficient for testing

2. **OpenAI API Key** (required for Whisper transcription)
   - Go to https://platform.openai.com/api-keys
   - Sign in → "Create new secret key" → copy it
   - ⚠️ Whisper API is **paid** (very cheap, ~$0.006/min of audio). You can skip this initially using **Mock Mode** (see Section 6).

> 🎓 **Beginner tip:** To get the app running and explore the UI **without spending any money**, set `USE_MOCK_TRANSCRIPTION=true` and `USE_MOCK_AI=true` in your backend `.env`. The pipeline will use realistic demo data instead of calling real APIs. You can switch to real keys later.

---

## 4. Order of Operations (High-Level)

```
1. Install MongoDB and start it running
2. (Optional) Install & start ChromaDB
3. Set up backend (.env, npm install, run server)
4. Set up frontend (.env, npm install, run dev server)
5. Open browser, register an account, test features
```

---

## 5. Exact Terminal Commands — Step by Step

### Step 5.1 — Install & Start MongoDB

**Windows:**
1. Download and run the MongoDB Community installer from the link above.
2. During install, check "Install MongoDB as a Service" (it will auto-start).
3. Verify it's running by opening a terminal and typing:
   ```bash
   mongosh
   ```
   If it connects, MongoDB is running. Type `exit` to leave.

**macOS (using Homebrew):**
```bash
brew tap mongodb/brew
brew install mongodb-community@7.0
brew services start mongodb-community@7.0
```

**Linux (Ubuntu/Debian):**
```bash
sudo apt update
sudo apt install -y mongodb
sudo systemctl start mongod
sudo systemctl enable mongod
```

**Alternative (no install): MongoDB Atlas (free cloud DB)**
1. Go to https://www.mongodb.com/cloud/atlas/register
2. Create a free M0 cluster
3. Click "Connect" → "Drivers" → copy the connection string (looks like `mongodb+srv://user:pass@cluster.mongodb.net/...`)
4. You'll paste this into `backend/.env` as `MONGODB_URI` in Step 5.3

---

### Step 5.2 — (Optional) Install & Start ChromaDB

ChromaDB powers semantic search and RAG chat. **The app works without it** (it falls back to MongoDB text search), but for the full experience, install it.

Open a **new terminal** (any folder):

```bash
pip install chromadb
```

Then start the server (keep this terminal running):

```bash
chroma run --host localhost --port 8000 --path ./chroma-data
```

> If `chroma` command isn't found, try: `python -m chromadb.cli.cli run --host localhost --port 8000 --path ./chroma-data`

Leave this terminal running in the background. If you skip this step, just don't worry about ChromaDB-related `.env` errors — the backend logs a warning and continues working.

---

### Step 5.3 — Backend Setup

Open **Terminal 1** in VS Code. Navigate to the backend folder:

```bash
cd ai-meeting-memory/backend
```

**(a) Create the `.env` file.**

Create a new file named exactly `.env` inside `backend/` (same level as `package.json`). Copy this content in:

```env
# Server
PORT=5000
NODE_ENV=development

# MongoDB (use this if running MongoDB locally)
MONGODB_URI=mongodb://localhost:27017/ai_meeting_memory

# JWT
JWT_SECRET=this_is_a_super_secret_key_change_me_123456789
JWT_EXPIRES_IN=7d

# Google Gemini API (get from https://aistudio.google.com/app/apikey)
GEMINI_API_KEY=PASTE_YOUR_GEMINI_KEY_HERE

# OpenAI (get from https://platform.openai.com/api-keys)
OPENAI_API_KEY=PASTE_YOUR_OPENAI_KEY_HERE

# ChromaDB (only if you started it in Step 5.2)
CHROMA_HOST=localhost
CHROMA_PORT=8000

# File Upload
MAX_FILE_SIZE_MB=200
UPLOAD_DIR=./uploads

# CORS — must match the frontend URL
FRONTEND_URL=http://localhost:5173

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX=100

# ── DEV-ONLY MOCK TOGGLES ──────────────────────────────
# Set both to "true" to test the app WITHOUT real API keys
USE_MOCK_TRANSCRIPTION=true
USE_MOCK_AI=true
```

> 📌 If you're using MongoDB Atlas instead of local MongoDB, replace the `MONGODB_URI` line with your Atlas connection string.

**(b) Install dependencies** (run from `ai-meeting-memory/backend`):

```bash
npm install
```

This will create a `node_modules/` folder and `package-lock.json`. It installs: express, mongoose, jsonwebtoken, bcryptjs, multer, helmet, cors, express-rate-limit, express-validator, winston, morgan, compression, @google/generative-ai, openai, chromadb, uuid, dotenv, and dev tools (nodemon, jest, supertest).

**(c) (Optional) Seed demo data** — creates a demo user + sample meeting so you have something to look at immediately:

```bash
node scripts/seed.js
```

Expected output:
```
Connected to MongoDB
Created demo user: demo@example.com / Demo1234!
Created demo meeting: Q3 Product Planning
✅ Seed complete!
```

**(d) Start the backend server:**

```bash
npm run dev
```

(`npm run dev` uses nodemon for auto-restart on file changes. Use `npm start` for a one-time run without auto-reload.)

Expected output:
```
✅ MongoDB connected
✅ ChromaDB initialized   ← (or a warning if ChromaDB isn't running — that's OK)
🚀 Server running on port 5000 in development mode
```

✅ **Backend is now running at** `http://localhost:5000`

Leave this terminal running.

---

### Step 5.4 — Frontend Setup

Open **Terminal 2** in VS Code (split the terminal or open a new one). Navigate to the frontend folder:

```bash
cd ai-meeting-memory/frontend
```

**(a) Create the `.env` file.**

Create a new file named exactly `.env` inside `frontend/` (same level as `package.json`):

```env
VITE_API_URL=http://localhost:5000/api
```

**(b) Install dependencies** (run from `ai-meeting-memory/frontend`):

```bash
npm install
```

This installs: react, react-dom, react-router-dom, @tanstack/react-query, axios, zustand, framer-motion, lucide-react, react-hot-toast, react-dropzone, recharts, date-fns, clsx, tailwindcss, vite, and related dev tools.

**(c) Start the frontend dev server:**

```bash
npm run dev
```

Expected output:
```
  VITE v5.x.x  ready in xxx ms

  ➜  Local:   http://localhost:5173/
  ➜  Network: use --host to expose
```

✅ **Frontend is now running at** `http://localhost:5173`

---

## 6. Summary of `.env` Files

| File | Location | Required Keys |
|------|----------|----------------|
| Backend env | `ai-meeting-memory/backend/.env` | `MONGODB_URI`, `JWT_SECRET`, `GEMINI_API_KEY`, `OPENAI_API_KEY`, `FRONTEND_URL`, `CHROMA_HOST`, `CHROMA_PORT`, mock toggles |
| Frontend env | `ai-meeting-memory/frontend/.env` | `VITE_API_URL` |

⚠️ **Never commit `.env` files to Git.** They are already excluded via `.gitignore`.

---

## 7. Installing All Dependencies — Quick Reference

| Folder | Command |
|--------|---------|
| `ai-meeting-memory/backend` | `npm install` |
| `ai-meeting-memory/frontend` | `npm install` |

Run both — they are **separate Node projects** with separate `node_modules/`.

---

## 8. Starting the Backend Server

```bash
cd ai-meeting-memory/backend
npm run dev
```
Runs at: **http://localhost:5000**
Health check: **http://localhost:5000/health**

---

## 9. Starting the Frontend Application

```bash
cd ai-meeting-memory/frontend
npm run dev
```
Runs at: **http://localhost:5173**

---

## 10. URLs to Open in Browser

| URL | What you'll see |
|-----|------------------|
| `http://localhost:5173` | The React app (redirects to `/login`) |
| `http://localhost:5173/register` | Create a new account |
| `http://localhost:5173/login` | Sign in (use seeded demo account if you ran `seed.js`) |
| `http://localhost:5173/dashboard` | Main dashboard after login |
| `http://localhost:5000/health` | Backend health check (should return JSON with `"status":"ok"`) |
| `http://localhost:8000/api/v1/heartbeat` | ChromaDB health check (if you started it) |

**Demo login** (only works if you ran `node scripts/seed.js`):
```
Email:    demo@example.com
Password: Demo1234!
```

---

## 11. Verifying Every Feature Works

Go through this checklist in order:

### ✅ 11.1 — Backend Health
- Open `http://localhost:5000/health` → should show `{"status":"ok", ...}`

### ✅ 11.2 — Registration & Login
- Go to `http://localhost:5173/register`
- Create an account (name, email, password — must contain uppercase, lowercase, and a number, min 8 chars)
- You should be redirected to `/dashboard` automatically
- Try logging out (sidebar → "Sign out") and logging back in at `/login`

### ✅ 11.3 — Dashboard
- If you ran `seed.js` and log in as `demo@example.com`, you should see:
  - Stat cards (Total Meetings, Hours Recorded, Action Items, Processing)
  - "Recent Meetings" list with "Q3 Product Planning"
  - "Action Items" panel with pending tasks

### ✅ 11.4 — Upload a Meeting (AI Pipeline Test)
- Go to **Upload** in the sidebar
- Drag & drop (or click to select) any small `.mp3`, `.wav`, `.mp4`, or `.m4a` file (even a short voice memo works)
- Enter a title, click **"Upload & Analyze"**
- You'll be redirected to the meeting detail page showing a **processing progress bar**
- If `USE_MOCK_TRANSCRIPTION=true` and `USE_MOCK_AI=true`, processing finishes in a few seconds with realistic demo content
- If using real API keys, processing takes 1–3 minutes (transcription → analysis → embeddings)
- Once complete, check all 5 tabs:
  - **Summary** — executive/detailed summaries, key topics, participants
  - **Transcript** — full text with speaker segments
  - **Decisions** — extracted decisions with rationale
  - **Action Items** — checkboxes, assignees, deadlines, priorities (try checking one off)
  - **AI Chat** — ask "What decisions were made?" and confirm you get a grounded answer

### ✅ 11.5 — Meetings List
- Go to **Meetings** in the sidebar
- Confirm your uploaded meeting(s) appear
- Test the search box, status filters, sort dropdown, and the "⋮" menu (star, archive, delete)

### ✅ 11.6 — Semantic Search
- Go to **Search** in the sidebar
- Click one of the example queries (e.g., "What was decided about authentication?")
- Confirm results appear with relevance scores and excerpt snippets
- If ChromaDB isn't running, you'll see `"searchType": "text"` fallback results instead — this is expected and OK

### ✅ 11.7 — Cross-Meeting AI Chat
- Go to **Chat** in the sidebar
- Ask: "What action items are still pending across all meetings?"
- Confirm you get a response with **source citations** showing which meeting(s) it pulled from

### ✅ 11.8 — Profile
- Go to **Profile**
- Update your name → click "Save Changes" → confirm a success toast appears
- Try changing your password (use a new password ≥ 8 chars)

---

## 12. Common Errors & Solutions

| Error | Cause | Solution |
|-------|-------|----------|
| `MongoNetworkError: connect ECONNREFUSED 127.0.0.1:27017` | MongoDB isn't running | Start MongoDB (Step 5.1). On macOS: `brew services start mongodb-community@7.0`. On Windows, check Services app for "MongoDB Server". |
| `Error: GEMINI_API_KEY not configured` | Missing/empty Gemini key, and mock mode is off | Either add a real key to `backend/.env`, or set `USE_MOCK_AI=true` |
| `Error: OPENAI_API_KEY not configured` | Missing/empty OpenAI key, mock mode off | Add a real key, or set `USE_MOCK_TRANSCRIPTION=true` |
| `ChromaDB not available... Vector search will be disabled` | ChromaDB server not running | This is just a **warning**, not fatal. App falls back to text search. Start ChromaDB if you want semantic search (Step 5.2) |
| CORS error in browser console (`blocked by CORS policy`) | `FRONTEND_URL` in backend `.env` doesn't match frontend's actual URL | Ensure `FRONTEND_URL=http://localhost:5173` exactly (no trailing slash) |
| Frontend shows blank page / 404 on refresh | Vite dev server routing | This only happens in production builds — not in `npm run dev`. For production, ensure your hosting provider has SPA rewrites configured (see Section 13) |
| `EADDRINUSE: address already in use :::5000` | Another process is using port 5000 | Stop the other process, or change `PORT=5000` to another port in `backend/.env` and update `VITE_API_URL` accordingly |
| `Module not found` errors after `npm install` | Partial/corrupted install | Delete `node_modules` and `package-lock.json`, then re-run `npm install` |
| File upload fails with "Unsupported file type" | File format not in allow-list | Use MP3, WAV, MP4, M4A, MOV, OGG, or WebM only |
| File upload fails with "File too large" | File exceeds `MAX_FILE_SIZE_MB` | Increase `MAX_FILE_SIZE_MB` in `backend/.env` (default 200MB), or use a smaller file |
| Login works but immediately logs out / redirects to `/login` | JWT token issue — `JWT_SECRET` changed after token was issued | Clear browser localStorage (DevTools → Application → Local Storage → delete `auth-storage`) and log in again |
| `npm install` fails on `chromadb` package | Network/registry issue | Re-run `npm install`; if it persists, the app still runs fine — ChromaDB connection just won't work (falls back gracefully) |
| Whisper transcription returns very short/garbled text | Audio file is silent, corrupted, or unsupported codec | Try a different audio file; ensure it has clear speech |

---

## 13. Deployment Guide (Free Hosting)

### 13.1 — Frontend → Vercel (Free)

1. Push your code to a GitHub repository
2. Go to https://vercel.com → "Add New Project" → import your repo
3. **Root Directory:** set to `frontend`
4. Framework Preset: Vite (auto-detected)
5. Build Command: `npm run build` | Output Directory: `dist`
6. Add Environment Variable:
   - `VITE_API_URL` = `https://your-backend-url.onrender.com/api` (you'll get this URL after Step 13.2)
7. Deploy. Your frontend will be live at `https://your-project.vercel.app`

### 13.2 — Backend → Render (Free Tier)

1. Go to https://render.com → "New" → "Web Service" → connect your GitHub repo
2. **Root Directory:** `backend`
3. **Build Command:** `npm install`
4. **Start Command:** `node server.js`
5. Add Environment Variables (same as your local `.env`, but with production values):
   - `NODE_ENV=production`
   - `MONGODB_URI` = your MongoDB Atlas connection string (Render's free tier has no persistent disk, so you **must** use Atlas, not local MongoDB)
   - `JWT_SECRET` = a long random string
   - `GEMINI_API_KEY`, `OPENAI_API_KEY`
   - `FRONTEND_URL` = your Vercel URL (e.g., `https://your-project.vercel.app`)
   - `CHROMA_HOST` / `CHROMA_PORT` — see note below
6. Deploy. Render gives you a URL like `https://your-backend.onrender.com`
7. Go back to Vercel and update `VITE_API_URL` to `https://your-backend.onrender.com/api`, then redeploy frontend

> ⚠️ **Render free tier note:** the `uploads/` folder is not persistent across restarts. For a real production app, use cloud storage (e.g., AWS S3 or Cloudinary) instead of local disk. For demo/portfolio purposes, the free tier is fine.

### 13.3 — MongoDB → MongoDB Atlas (Free M0 Cluster)

Already covered in Step 5.1's alternative. Use the connection string as your production `MONGODB_URI`.

### 13.4 — ChromaDB (Hosted Options)

ChromaDB has no widely-used free managed hosting. Options:
- **Skip it in production** — the app gracefully falls back to MongoDB text search (semantic search becomes keyword-based, RAG chat still works via text fallback)
- **Self-host on Railway** — deploy the official `chromadb/chroma` Docker image as a separate Railway service, then point `CHROMA_HOST`/`CHROMA_PORT` (or a full URL) to it

---

## 14. Final Checklist ✅

Go through this list to confirm everything is correctly set up:

- [ ] Node.js v18+ installed (`node -v` shows v18 or higher)
- [ ] MongoDB is running (`mongosh` connects successfully, or Atlas connection string is ready)
- [ ] (Optional) ChromaDB running on port 8000 (`http://localhost:8000/api/v1/heartbeat` responds)
- [ ] `backend/.env` file created with all required keys
- [ ] `frontend/.env` file created with `VITE_API_URL`
- [ ] Ran `npm install` inside `ai-meeting-memory/backend`
- [ ] Ran `npm install` inside `ai-meeting-memory/frontend`
- [ ] (Optional) Ran `node scripts/seed.js` from `backend/` for demo data
- [ ] Backend running via `npm run dev` in `backend/` — shows "🚀 Server running on port 5000"
- [ ] Frontend running via `npm run dev` in `frontend/` — shows "Local: http://localhost:5173"
- [ ] `http://localhost:5000/health` returns `{"status":"ok"}`
- [ ] `http://localhost:5173` loads the login page
- [ ] Successfully registered a new account OR logged in with demo credentials
- [ ] Dashboard loads with stats
- [ ] Successfully uploaded a meeting file and saw processing progress
- [ ] Meeting detail page shows Summary, Transcript, Decisions, Action Items tabs populated
- [ ] AI Chat (both on meeting page and global Chat page) responds to questions
- [ ] Search page returns results for example queries
- [ ] Profile page allows updating name/password

🎉 **If every box is checked, your AI Meeting Memory Assistant is fully operational!**

---

### Quick Command Cheat Sheet

```bash
# Terminal 1 — Backend
cd ai-meeting-memory/backend
npm install
node scripts/seed.js     # optional, one-time
npm run dev

# Terminal 2 — Frontend
cd ai-meeting-memory/frontend
npm install
npm run dev

# Terminal 3 — ChromaDB (optional)
pip install chromadb
chroma run --host localhost --port 8000 --path ./chroma-data
```
