# ResQ Swarm — Autonomous Emergency Response & Logistics Intelligence

> **"Every second matters. Every resource counts."**  
> *Intelligence that moves relief forward.*

ResQ Swarm is a full-stack, AI-powered emergency response and supply chain coordination platform built for the **Operation Flood Shield** simulated disaster scenario in the fictional **Riverdale Flood Basin**.

> **Simulation Disclaimer:** All locations, warehouses, vehicles, road segments, and emergency requests in this platform are simulated for demonstration and decision-support purposes. ResQ Swarm never dispatches real-world vehicles or contacts real emergency services.

---

## Chosen Vertical

**Disaster Management, Emergency Response & Humanitarian Supply Chain Logistics**  
Persona: Multi-role Emergency Operations Center (**Emergency Administrator**, **Relief Coordinator**, and **Field Operator**) managing severe flash-flooding in the simulated **Riverdale Flood Basin** (*Operation Flood Shield*).

---

## Approach and Logic

ResQ Swarm separates **AI-assisted situational interpretation** from **deterministic operational safety checks**:

1. **AI Situational Reasoning (`aiProvider.ts`):** Uses the Gemini API (`gemini-2.5-flash`) when `GEMINI_API_KEY` is configured—or an automatic **Deterministic Demo Mode** when offline/unconfigured—to summarize unstructured field reports and surface uncertainty indicators.
2. **Deterministic Priority Scoring (`priorityService.ts`):** Calculates an explainable urgency score (`0–100+`) from severity weight, affected population, wait time, medical/water/rescue urgency, and road isolation. AI cannot arbitrarily override safety scores; only authorized coordinators can apply a logged manual override.
3. **Graph Route Optimization (`routePlanner.ts`):** Models the road network as a weighted bidirectional graph and runs **Dijkstra's algorithm** to compute the fastest safe route and an alternative corridor. `BLOCKED` roads are strictly excluded from every valid route.
4. **Transactional Resource Allocation (`agents.ts`):** Warehouse inventory reservations, vehicle capacity checks, and delivery creation execute inside atomic **Prisma SQLite transactions** so negative inventory and duplicate vehicle assignments are impossible.

---

## How the Solution Works

1. **Report Intake & Triage:** Emergency requests arrive with location, severity, affected population, and required supply categories.
2. **6-Agent Swarm Pipeline (`orchestrator.ts`):** The central orchestrator runs six specialized agents sequentially and logs every input, output, duration, and status to SQLite:
   - *Emergency Intelligence Agent* → *Emergency Prioritization Agent* → *Resource Inventory Agent* → *Route Intelligence Agent* → *Logistics Coordination Agent* → *Delivery Monitoring Agent*.
3. **Human-in-the-Loop Approval:** Proposed deliveries enter `AWAITING_APPROVAL` and require a Relief Coordinator or Administrator to approve & dispatch.
4. **Adaptive Simulation & Rerouting:** As simulation ticks advance, vehicles move along their route waypoints. Blocking a road (e.g., `RD-04` Riverdale East Bridge) triggers immediate route recalculation or flags `DELAYED` if all corridors are blocked.

---

## Assumptions Made

- **Simulated Environment:** Coordinates (`Riverdale Flood Basin`), 3 warehouses, 8 affected zones, 10 vehicles, 20 road segments, and 15 baseline requests are fictional and seeded deterministically.
- **Safety Boundaries:** The platform is a decision-support prototype; it never contacts real emergency services or dispatches physical vehicles.
- **Serverless Persistence:** On Vercel Serverless deployments, the pre-seeded SQLite database (`server/prisma/dev.db`) is copied to `/tmp/dev.db` per warm instance; for persistent multi-user cloud storage, `DATABASE_URL` can be pointed to a managed database.
- **Offline / No-Key Resilience:** All 6 agents, routing, allocation, simulation, and analytics operate 100% locally without requiring paid APIs.

---

## Architecture & Tech Stack

- **Frontend:** React 18, Vite, TypeScript, Tailwind CSS, Lucide React, Recharts, Leaflet + OpenStreetMap (with local tactical SVG fallback map)
- **Backend:** Node.js, Express.js, TypeScript, JWT + bcryptjs RBAC, Zod validation, Helmet, Express Rate Limit
- **Database:** SQLite + Prisma ORM (with atomic transactions preventing negative inventory & duplicate vehicle assignments)
- **Optimization:** Deterministic Dijkstra graph shortest-path route planner (strictly excluding `BLOCKED` roads) + deterministic priority scoring
- **AI Layer:** Configurable Gemini API (`@google/genai`) with automatic **Deterministic Demo Mode** fallback when no API key is configured

---

## Six Collaborative AI Agents

1. **Emergency Intelligence Agent** — Analyzes incoming emergency reports, extracts resource requirements, and flags uncertainty indicators.
2. **Emergency Prioritization Agent** — Computes deterministic, explainable priority scores from severity, affected population, wait time, medical urgency, and isolation.
3. **Resource Inventory Agent** — Monitors warehouse stock levels, identifies shortages, and matches available supplies.
4. **Route Intelligence Agent** — Calculates shortest safe routes and alternative corridors using Dijkstra's algorithm, excluding blocked roads.
5. **Logistics Coordination Agent** — Matches warehouses, vehicles (respecting capacity), and requests inside atomic Prisma transactions, creating `AWAITING_APPROVAL` delivery plans.
6. **Delivery Monitoring Agent** — Tracks transit progress, detects newly blocked roads, triggers automatic route recalculation, and confirms completed handovers.

---

## Setup & Running Locally

### 1. Install Dependencies
```bash
npm --prefix server install
npm --prefix client install
```

### 2. Configure Environment
Edit `server/.env` (already pre-configured for local SQLite demo mode):
```env
PORT=4000
DATABASE_URL="file:./dev.db"
JWT_SECRET="resq-swarm-competition-jwt-secret-change-in-prod"
GEMINI_API_KEY=""
AI_PROVIDER="auto"
CLIENT_ORIGIN="http://localhost:5173"
```

#### Configuring Gemini AI (Optional)
- To enable live Gemini reasoning in the **Emergency Intelligence Agent**, set `GEMINI_API_KEY="your-key"` in `server/.env` and restart the backend.
- **Without an API key:** Every feature works out-of-the-box in **Deterministic Demo Mode** (all 6 agents, Dijkstra routing, transactional inventory allocation, simulation ticks, approvals, and analytics).

### 3. Run Database Migrations & Seed Demo Data
```bash
npm run db:migrate
npm run db:seed
```

### 4. Start Backend & Frontend (two terminals)
Terminal 1 (Backend API on `http://localhost:4000`):
```bash
npm run dev:server
```

Terminal 2 (Frontend UI on `http://localhost:5173`):
```bash
npm run dev:client
```

---

## Demo Login Credentials

| Role | Email | Password |
| :--- | :--- | :--- |
| **Emergency Administrator** | `admin@resqswarm.demo` | `Admin@123` |
| **Relief Coordinator** | `coordinator@resqswarm.demo` | `Coord@123` |
| **Field Operator** | `operator@resqswarm.demo` | `Oper@123` |

*(One-click demo login buttons are also available on the Login page.)*
