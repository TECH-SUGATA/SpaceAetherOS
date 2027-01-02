<div align="center">

<img src="frontend/icon-192.png" width="96" alt="AetherOS logo"/>

# AetherOS

**Space data in your pocket: the Space Station, rocket launches, asteroids, the night sky and an AI guide, in one installable web app.**

[![Live App](https://img.shields.io/badge/Live_App-Open_AetherOS-14b8a6?style=for-the-badge)](https://space-aether-os.vercel.app/aether_os.html)

![Node.js](https://img.shields.io/badge/Node.js-18+-339933?style=flat-square&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-4-000000?style=flat-square&logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248?style=flat-square&logo=mongodb&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-Auth-DD2C00?style=flat-square&logo=firebase&logoColor=white)
![Gemini](https://img.shields.io/badge/Google-Gemini-4285F4?style=flat-square&logo=googlegemini&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-Installable-5A0FC8?style=flat-square&logo=pwa&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-blue?style=flat-square)

<br/>

<img src="docs/screenshots/login.png" width="23%" alt="Login screen"/>
<img src="docs/screenshots/menu.png" width="23%" alt="More menu"/>
<img src="docs/screenshots/moon.png" width="23%" alt="Moon phase"/>
<img src="docs/screenshots/developer.png" width="23%" alt="Developer page"/>

</div>

---

## Contents

[Features](#features) · [Architecture](#architecture) · [Tech stack](#tech-stack) · [Getting started](#getting-started) · [Configuration](#configuration) · [API](#api-reference) · [Deployment](#deployment) · [Security](#security) · [Developer](#developer)

## Features

| Area | What you get |
|---|---|
| **Space Station** | Live position on satellite, dark or street maps, with orbit path, night shading and visibility circle |
| **Pass times** | Calculated on your device, with a calendar reminder for each pass |
| **Launches** | Upcoming rocket launches with countdowns, saved to your personal watchlist |
| **AI Oracle** | Space questions answered by Google Gemini, instant answers for common ones, and read-aloud |
| **Sky tonight** | A stargazing score from cloud cover and Moon brightness |
| **Asteroids and news** | Near-Earth objects from NASA and the latest spaceflight headlines |
| **Extras** | Moon phase, space quiz, your weight on other worlds and section search (`Ctrl` + `K`) |
| **Accounts** | Google or email sign-in, email verification, password reset and "Keep me signed in" |
| **App experience** | Installable on Android, iOS and desktop, with layouts for phone and large screens |

## Architecture

```mermaid
flowchart LR
    U([User]) --> F["Web app (PWA)<br/>Vercel"]
    F -->|REST + JWT| B["API<br/>Node.js / Express<br/>Render"]
    F -->|Sign in| A[Firebase Auth]
    B -->|Verify ID token| A
    B --> D[(MongoDB Atlas)]
    B --> G[Google Gemini]
    B --> N[NASA and Spaceflight News]
    F --> P["ISS, launch, weather<br/>and map services"]
```

## Tech stack

| Layer | Technologies |
|---|---|
| Frontend | HTML, CSS, JavaScript (no framework or build step), Leaflet, satellite.js, Service Worker |
| Backend | Node.js, Express, Mongoose, Socket.io, JSON Web Tokens, Helmet, express-validator |
| Data and auth | MongoDB Atlas, Firebase Authentication, Firebase Admin SDK |
| AI | Google Gemini |
| Hosting | Vercel (frontend), Render (backend) |

**Data sources:** [NASA](https://api.nasa.gov) · [Where the ISS at](https://wheretheiss.at) · [Launch Library 2](https://thespacedevs.com/llapi) · [Spaceflight News](https://spaceflightnewsapi.net) · [Open-Meteo](https://open-meteo.com) · [OpenStreetMap](https://www.openstreetmap.org) · [Esri World Imagery](https://www.esri.com)

## Project structure

```text
SpaceAetherOS/
├── frontend/
│   ├── aether_os.html          App entry point
│   ├── app.js                  Screens and features
│   ├── auth.js                 Firebase sign-in
│   ├── app.css                 Theme and layout
│   └── sw.js                   Service worker
├── backend/src/
│   ├── server.js · app.js      Server and middleware
│   ├── routes/ · controllers/  HTTP endpoints
│   ├── services/               Business logic and external APIs
│   ├── models/                 MongoDB schemas
│   ├── middleware/             Auth, validation, rate limits
│   └── sockets/ · jobs/        Live updates and scheduled tasks
├── docs/screenshots/
└── render.yaml
```

## Getting started

**You need:** Node.js 18+, a MongoDB database, a Firebase project and a Gemini API key.

```bash
git clone https://github.com/TECH-SUGATA/SpaceAetherOS.git
cd SpaceAetherOS/backend
npm install
cp .env.example .env      # fill in your values
npm run dev               # http://localhost:5000
```

In a second terminal, serve the frontend from the project root:

```bash
npx serve frontend -l 5500
```

Then open `http://localhost:5500/aether_os.html`.

To use your own services, set the API address in `frontend/app.js` and the Firebase web configuration in `frontend/auth.js`. In Firebase Authentication, enable **Google** and **Email/Password**, and add your domain to **Authorized domains**.

## Configuration

| Variable | Required | Purpose |
|---|---|---|
| `MONGODB_URI` | Yes | Database connection string |
| `JWT_SECRET` | Yes | Long random string used to sign sessions |
| `JWT_EXPIRE` | No | Session length (default `7d`) |
| `FIREBASE_PROJECT_ID` | Yes, for sign-in | Firebase Admin project |
| `FIREBASE_CLIENT_EMAIL` | Yes, for sign-in | Firebase service account |
| `FIREBASE_PRIVATE_KEY` | Yes, for sign-in | Firebase service account key |
| `GEMINI_API_KEY` | For the AI Oracle | Gemini access |
| `GEMINI_MODEL` | No | Override the default model |
| `NASA_API_KEY` | No | Defaults to the limited `DEMO_KEY` |
| `FRONTEND_URL` | For a custom domain | Extra allowed origin (CORS) |

Never commit `.env` or service account keys.

## API reference

Base URL: `https://spaceaetheros.onrender.com`

| Method | Endpoint | Auth | Description |
|---|---|:---:|---|
| `POST` | `/api/auth/firebase` | | Sign in with a Firebase ID token |
| `POST` | `/api/auth/login` | | Sign in for older password accounts |
| `POST` | `/api/auth/forgot-password` | | Prepare a password reset |
| `GET` | `/api/auth/me` | Yes | Current user |
| `GET` | `/api/iss/position` · `/api/iss/crew` | | ISS position and crew |
| `GET` | `/api/nasa/apod` · `/api/nasa/asteroids` | | NASA picture of the day and near-Earth objects |
| `GET` | `/api/news` | | Spaceflight news |
| `POST` | `/api/chatbot` | | Ask the AI Oracle |
| `GET` `POST` | `/api/dashboard/favorites` | Yes | Read and add watchlist items |
| `DELETE` | `/api/dashboard/favorites/:launchId` | Yes | Remove a watchlist item |
| `GET` | `/health` | | Service status |

## Deployment

| Part | Platform | Settings |
|---|---|---|
| Backend | Render | Build `cd backend && npm install`, start `cd backend && npm start`, then add the variables above |
| Frontend | Vercel | Root directory `frontend`, framework preset "Other" |
| Database | MongoDB Atlas | Allow network access from your backend |

> On Render's free plan the server sleeps when idle, so the first request can take up to a minute.

## Security

- Email and Google sign-in are handled by Firebase, and the server verifies each ID token and requires a verified email.
- Passwords of older accounts are stored only as bcrypt hashes.
- Sessions use signed, expiring tokens.
- Sensitive endpoints are rate limited, CORS uses an exact allow list, and Helmet sets security headers.
- Location is requested only when you press a button. "Sky tonight" sends a rounded location to Open-Meteo.

## Developer

**Sugata Nayak**, AI/ML Engineer and Full Stack Developer

[GitHub](https://github.com/TECH-SUGATA) · [LinkedIn](https://linkedin.com/in/sugata-nayak-343099322) · [Email](mailto:sugatanayak65@gmail.com)

**More apps:** [StockVision](https://live-stock-market-dashboard-app.vercel.app/markets) · [Aurevia](https://aurevia-swart-mu.vercel.app/)

## License

Released under the MIT License.

<div align="center">
<sub>Designed and developed by Sugata Nayak. If you like AetherOS, give it a star.</sub>
</div>
