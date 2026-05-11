# 🏈 Mater Dei Catholic Crusaders — Team Recruiting Hub

Multi-player football recruiting web app for the Mater Dei Catholic Crusaders.

## Quick Start

### Backend (Port 3025)
```bash
cd backend
npm install
npm run dev      # development (hot reload)
npm start        # production
```

### Frontend (Port 5180)
```bash
cd frontend
npm install
npm run dev      # development
npm run build    # production build
```

## Default Accounts

| Role  | Email                  | Password       |
|-------|------------------------|----------------|
| Coach | coach@materdei.com     | Crusaders2026! |

Players self-register at the login page.

## Tech Stack
- **Backend:** Express + SQLite (better-sqlite3) + Socket.io + JWT + bcrypt
- **Frontend:** React 19 + Vite + Tailwind 4
- **Backend port:** 3025
- **Frontend dev port:** 5180

## Features

### Player Features
- 🔐 JWT auth (register/login)
- 📊 Personal dashboard (stats, pros/cons, checklist progress)
- 👤 Full profile (academic + physical measurements, photo, highlights)
- 🏫 Schools browser (587 schools, search/filter by state/division/conference)
- 📋 School comparison (side-by-side, up to 4 schools)
- 💰 Scholarship/eligibility calculator (NAIA 2-of-3 criteria)
- ✅ Personal recruiting checklist (12 items, per-player)
- 📞 Coach contacts tracker
- 🧠 AI assessment (academic + physical grading, position-specific benchmarks)

### Coach Features
- 👥 Team dashboard — all players table (sortable, searchable, filterable)
- 🔍 Player detail view — full profile, schools, contacts, checklist, assessment
- 📈 Team stats — avg GPA, position breakdown, eligibility status, most popular schools

## Branding
- Navy (#1a2744) + Gold (#c9a84c) + Dark theme
- Mater Dei Catholic Crusaders, Chula Vista CA
