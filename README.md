<div align="center">

```text
██╗   ██╗ ██████╗ ██████╗ ██╗  ██╗██╗   ██╗████████╗ █████╗
██║   ██║██╔═══██╗██╔══██╗██║ ██╔╝██║   ██║╚══██╔══╝██╔══██╗
██║   ██║██║   ██║██████╔╝█████╔╝ ██║   ██║   ██║   ███████║
╚██╗ ██╔╝██║   ██║██╔══██╗██╔═██╗ ██║   ██║   ██║   ██╔══██║
 ╚████╔╝ ╚██████╔╝██║  ██║██║  ██╗╚██████╔╝   ██║   ██║  ██║
  ╚═══╝   ╚═════╝ ╚═╝  ╚═╝╚═╝  ╚═╝ ╚═════╝    ╚═╝   ╚═╝  ╚═╝
            [ 01 // REAL-TIME AIRSPACE TELEMETRY ]
```

**Monochrome ADS-B flight radar, GPS proximity scanner, and AI-powered delay estimation.**

<br />

![Status](https://img.shields.io/badge/SYS__STATUS-ONLINE-000000?style=for-the-badge&logo=statuspage&logoColor=white)
![Frontend](https://img.shields.io/badge/DEPLOY-VERCEL-171717?style=for-the-badge&logo=vercel&logoColor=white)
![Backend](https://img.shields.io/badge/API-RENDER-000000?style=for-the-badge&logo=render&logoColor=white)
![Protocol](https://img.shields.io/badge/FEED-ADS--B%201090MHz-262626?style=for-the-badge)
![Arch](https://img.shields.io/badge/ARCH-MONOREPO-000000?style=for-the-badge)

<br />

[**`LIVE DEMO`**](https://frontend-vorkuta.vercel.app) · [**`LIVE API`**](https://backend-vorkuta.onrender.com) · [**`ARCHITECTURE`**](#system-architecture) · [**`LOCAL SETUP`**](#local-setup) · [**`ROADMAP`**](#roadmap--airspace-cybersecurity)

<br />


<img src="./docs/demo-radar.gif" alt="Vorkuta Flight Radar Live Demo" width="100%" /> 

</div>

---

```text
> BOOTING VORKUTA_OS...
> CONNECTING TO ADS-B TELEMETRY FEEDS...         [ OK ]
> LINKING VERCEL CLIENT <-> RENDER LARAVEL API...  [ OK ]
> SYNCING FIREBASE AUTH + NEON POSTGRESQL...       [ OK ]
> UI THEME: STRICT MONOCHROME (LIGHT / DARK)       [ ACTIVE ]
```

## What is VORKUTA?

**Vorkuta Flight Radar** is a full-stack, real-time flight tracking platform built with a **brutalist monochrome and tactical aesthetic**. Instead of cluttered commercial radar interfaces, Vorkuta prioritizes instant telemetry readability, GPS proximity scanning, and live operational analysis of airlines and major airport hubs.

---

## Operational Modules

| Module | Code | Description |
| :--- | :---: | :--- |
| **Live Airspace Map** | `RADAR-01` | Interactive Leaflet map with live heading vectors, altitude, and ground speed telemetry. |
| **Proximity Scanner** | `PROX-02` | GPS-based scanner with configurable radius filtering to detect nearby aircraft. |
| **Airline Fleet Monitor** | `HUB-03A` | Real-time tracking for major carriers (Iberia, Vueling, Ryanair, Lufthansa, Emirates, Delta, and more): airborne count, average speed, average altitude, and airborne ratio. |
| **Global Operations Center** | `HUB-03B` | Tactical airport hub cards (`LEMD`, `LEBL`, `EGLL`, `LFPG`, `EHAM`, `EDDF`) featuring 50 km radius scanning, route resolution (`HexDB`), and AI-powered delay estimation. |
| **Monochrome UI** | `UI-04` | Strict `black / white / neutral` design system with consistent light and dark mode across every view. |


### Screenshots

| Aviation Data Hub | Proximity Scanner |
| :---: | :---: |
| <img src="./docs/data-hub.png" alt="Aviation Data Hub" width="100%" /> | <img src="./docs/scanner.png" alt="Proximity Scanner" width="100%" /> |


---

## System Architecture

The repository is structured as a **monorepo** with a containerized Laravel backend and a decoupled React + Vite frontend:

```text
VorkutaFlightRadar/
│
├── backend-VORKUTA/                  # Containerized Laravel REST API (Render + Neon)
│   ├── app/
│   │   └── Http/Controllers/         # Flights, HexDB proxy, delay prediction & auth logic
│   ├── bootstrap/                    # Framework bootstrap & cache
│   ├── config/
│   │   └── cors.php                  # CORS policy for Vercel origins
│   ├── database/                     # Migrations, factories & seeders (PostgreSQL)
│   ├── public/                       # Front controller & public assets
│   ├── resources/                    # Views & backend assets
│   ├── routes/
│   │   └── api.php                   # REST endpoints under /api/v1
│   ├── storage/                      # Logs & framework cache
│   ├── tests/                        # Automated test suite
│   ├── .editorconfig
│   ├── .env.example                  # Environment variables template
│   ├── .gitattributes
│   ├── .gitignore
│   ├── artisan                       # Laravel CLI
│   ├── composer.json                 # PHP dependencies
│   ├── composer.lock
│   ├── Dockerfile                    # Docker image definition for Render
│   ├── package.json                  # Backend tooling dependencies
│   ├── phpunit.xml                   # PHPUnit configuration
│   ├── README.md
│   ├── render_start.sh               # Container startup script
│   ├── vhost.conf                    # Virtual host web server config
│   └── vite.config.js
│
├── frontend-VORKUTA/                 # Client workspace (Vercel)
│   ├── .github/                      # GitHub workflows / templates
│   ├── .vscode/                      # Editor settings
│   └── vite-react-app/               # React + Vite + Tailwind CSS + Leaflet SPA
│       ├── public/                   # Static assets
│       ├── src/                      # Views (Map, Scanner, Data Hub), AuthContext & API client
│       ├── .gitignore
│       ├── index.html
│       ├── package.json
│       ├── README.md
│       ├── tailwind.config.js
│       ├── vercel.json               # SPA rewrites for React Router
│       └── vite.config.js            # Build config + local dev proxy
│
├── docs/                             # Demo GIF & screenshots for README
└── README.md
```

### Production Deployment

* **Frontend:** Vercel (`Root Directory: frontend-VORKUTA/vite-react-app`)
* **Backend API:** Render via Docker (`Root Directory: backend-VORKUTA`, configured with `Dockerfile`, `render_start.sh`, and `vhost.conf`)
* **Database:** Neon (PostgreSQL)
* **Authentication:** Firebase Authentication + Laravel session tokens

> **Note:** The backend runs on Render's free tier. After a period of inactivity, the first request may take roughly 30–50 seconds while the container wakes up.

### Tech Stack

<div align="center">

![React](https://img.shields.io/badge/React-000000?style=flat-square&logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-171717?style=flat-square&logo=vite&logoColor=white)
![TailwindCSS](https://img.shields.io/badge/Tailwind_CSS-000000?style=flat-square&logo=tailwindcss&logoColor=white)
![Leaflet](https://img.shields.io/badge/Leaflet-171717?style=flat-square&logo=leaflet&logoColor=white)
![Axios](https://img.shields.io/badge/Axios-000000?style=flat-square&logo=axios&logoColor=white)
![Laravel](https://img.shields.io/badge/Laravel-171717?style=flat-square&logo=laravel&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-000000?style=flat-square&logo=docker&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/Neon_PostgreSQL-171717?style=flat-square&logo=postgresql&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-000000?style=flat-square&logo=firebase&logoColor=white)

</div>
### Tech Stack

<div align="center">

![React](https://img.shields.io/badge/React-000000?style=flat-square&logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-171717?style=flat-square&logo=vite&logoColor=white)
![TailwindCSS](https://img.shields.io/badge/Tailwind_CSS-000000?style=flat-square&logo=tailwindcss&logoColor=white)
![Leaflet](https://img.shields.io/badge/Leaflet-171717?style=flat-square&logo=leaflet&logoColor=white)
![Axios](https://img.shields.io/badge/Axios-000000?style=flat-square&logo=axios&logoColor=white)
![Laravel](https://img.shields.io/badge/Laravel-171717?style=flat-square&logo=laravel&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/Neon_PostgreSQL-000000?style=flat-square&logo=postgresql&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-171717?style=flat-square&logo=firebase&logoColor=white)

</div>

---

## Local Setup

<details>
<summary><b>1. Clone the repository</b></summary>

```bash
git clone [https://github.com/an4s3crwt/VorkutaFlightRadar.git](https://github.com/an4s3crwt/VorkutaFlightRadar.git)
cd VorkutaFlightRadar
```

</details>

<details>
<summary><b>2. Backend (Laravel)</b></summary>

```bash
cd backend-VORKUTA
composer install
cp .env.example .env
php artisan key:generate
php artisan migrate
php artisan serve
```

</details>

<details>
<summary><b>3. Frontend (React + Vite)</b></summary>

```bash
cd frontend-VORKUTA/vite-react-app
npm install
# Configure VITE_API_URL and your Firebase keys in .env
npm run dev
```

</details>

---

## Roadmap // Airspace Cybersecurity

Planned phases focused on **aviation OSINT and active defense**:

- [ ] **GPS Jamming Detector:** Analyze real `nic` and `nac_p` ADS-B fields to visualize potential signal interference zones.
- [ ] **Emergency Squawk Alerts:** Highlight aircraft broadcasting `7500` (hijack), `7600` (radio failure), and `7700` (general emergency).
- [ ] **Defense / OSINT Mode:** Dedicated filter for military and government aircraft in real time (`/v2/mil`).
- [ ] **Laravel Anti-Attack Shield:** Strict rate limiting and HTTP security headers (`CSP`, `HSTS`, `X-Frame-Options`).
- [ ] **Honeypot Routes & Admin Logs:** Decoy endpoints logging attacker IPs/metadata into Neon with a real-time admin security view.
- [ ] **`SECURITY.md` Documentation:** Overview of implemented safeguards (OWASP Top 10, ADS-B anomaly detection, and honeypot architecture).

---

<div align="center">

<sub><b>VORKUTA FLIGHT RADAR</b> — Built by <a href="https://github.com/an4s3crwt">@an4s3crwt</a></sub><br />
<sub><code>END OF TRANSMISSION // 1090MHz</code></sub>

</div>
