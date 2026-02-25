# Calendar System

Manual calendar UI per [SPEC.md](./SPEC.md): week grid, events, classes, tasks, AI chat, and optional **Neon (Postgres)** storage.

## Run

You need **two terminals** when using the API (Neon storage or AI):

1. **Terminal 1 – API server** (required for Ask AI and syllabus parsing; also for Neon storage):
   ```bash
   npm run server
   ```
   Server runs at http://localhost:3001. It reads `.env` for `OPENAI_API_KEY` and `DATABASE_URL`.

2. **Terminal 2 – Frontend**:
   ```bash
   npm install
   npm run dev
   ```
   Open the URL shown (e.g. http://localhost:5173).

If you see **"Failed to fetch"** or **"Cannot reach the API server"**, the API server is not running — start it with `npm run server` in a separate terminal.

## Storage: Neon (Postgres)

When **Neon** is configured, all data (classes, events, tasks) is stored in Postgres instead of localStorage.

1. Create a project at [neon.tech](https://neon.tech) and copy the connection string.
2. Copy `.env.example` to `.env` and set:
   - `VITE_API_URL=http://localhost:3001` (so the frontend calls your server for data)
   - `VITE_AI_API_URL=http://localhost:3001/api/chat`
3. Run the server with **DATABASE_URL** and **OPENAI_API_KEY** set:

   ```bash
   set DATABASE_URL=postgresql://...
   set OPENAI_API_KEY=your-key-here
   npm run server
   ```

The server creates `classes`, `events`, and `tasks` tables on startup and exposes REST endpoints. The frontend uses them when `VITE_API_URL` is set.

**Without Neon:** Leave `VITE_API_URL` unset. Classes and tasks use localStorage; events are in-memory (sample data on reload).

## AI integration (best model)

1. Run the server with `OPENAI_API_KEY` (and optionally `DATABASE_URL` for Neon).
2. Set `VITE_AI_API_URL` in `.env` (e.g. `http://localhost:3001/api/chat`).
3. Click a class → **Ask AI**. The AI receives the class file and full storage snapshot (Neon or localStorage).

**Security:** Never commit API keys. Use `.env` (and add `.env` to `.gitignore`). Rotate any key that was ever pasted into chat or code.

## Wipe all data

- **With Neon:** “Wipe all data” calls `POST /api/wipe` and deletes all rows in `classes`, `events`, and `tasks`, then reloads.
- **Without Neon:** Wipe clears localStorage (classes, tasks) and reloads.

## Implemented

- Week grid, week nav, Create+ (Event, Class, Assignment, Task)
- Add Event / Add Class / Add Task panels; class file storage and meeting generation (MySchool term)
- Class click → detail panel (readings, prep, assignments) and **Ask AI** pop-out
- AI: single best model, full storage context sent with each request
- Wipe all data button
