# 🌐 Green Node - Web & Cloud Application Suite

This directory contains the web applications for the Green Node IoT platform, separated into modular backend and frontend services:

```text
green-node-web/
├── backend/                                   <-- Express 5 REST API, MongoDB & WebSockets (Render)
│   ├── README.md                              <-- Backend setup, MongoDB & API docs
│   ├── package.json
│   ├── tsconfig.json
│   ├── docker-compose.yml
│   ├── .env.example
│   ├── scripts/                               <-- Telemetry node simulator (simulate_node.ts)
│   ├── tests/                                 <-- Node test suite (mongodb-memory-server)
│   └── src/
│       ├── app.ts                             <-- Express + WS entry, CORS, errorMiddleware
│       ├── controllers/                       <-- Domain controllers (company, greenhouse, device, telemetry, log, hubCommand)
│       ├── services/                          <-- Domain services + ReadingService facade
│       ├── routes/                            <-- Route composition (reading, health, hubCommand)
│       ├── schemas/                           <-- Zod request validation schemas
│       ├── models/                            <-- Mongoose models
│       └── utils/                             <-- Centralized AppError/asyncHandler & deviceHealth
│
└── frontend/                                  <-- Next.js 14 Telemetry Dashboard (Vercel)
    ├── README.md                              <-- Next.js setup & Vercel deployment guide
    ├── package.json
    ├── tailwind.config.ts
    ├── .env.example
    ├── .env.local
    └── src/
        ├── app/                               <-- Next.js App Router pages (page.tsx orchestrator, analytics, registers, settings, login)
        ├── hooks/                             <-- useGreenhouseDashboard, useTelemetrySocket (exponential backoff WS)
        ├── lib/                               <-- http.ts (unified request<T> + ApiError), api/* domain modules, deviceMeta.ts
        ├── components/                        <-- AppShell & dashboard/* modular UI components
        └── context/AuthContext.tsx
```

---

## 🧪 Local Verification

```bash
# Backend typecheck + tests (uses mongodb-memory-server automatically when MONGODB_URI is unset)
cd green-node-web/backend && npx tsc --noEmit && npm test

# Frontend typecheck + lint + production build
cd green-node-web/frontend && npx tsc --noEmit && npm run lint && npm run build
```

---

## 🚀 Live Cloud Deployments

* **Backend API & Swagger Docs**: [https://blue-circle.onrender.com](https://blue-circle.onrender.com)
  * **Health Check**: `GET https://blue-circle.onrender.com/api/health`
  * **Telemetry Endpoint**: `POST https://blue-circle.onrender.com/api/readings`
  * **Swagger Documentation**: [https://blue-circle.onrender.com/docs](https://blue-circle.onrender.com/docs)
* **Frontend**: Next.js 14 dashboard deploying to Vercel.

---

## 🛠️ Deployment Guide

### 1. Backend (`backend/`) $\rightarrow$ Deploy to Render
* **Service Type**: **Web Service**
* **Build Command**: `npm install && npm run build`
* **Start Command**: `npm start`
* **Environment Variables**:
  * `PORT=4000`
  * `NODE_ENV=production`
  * `MONGODB_URI=<your_mongodb_atlas_connection_string>`
  * `FRONTEND_URL=<your_vercel_app_url>`
  * `CORS_ORIGIN=*`

### 2. Frontend (`frontend/`) $\rightarrow$ Deploy to Vercel
* **Framework Preset**: `Next.js`
* **Root Directory**: `green-node-web/frontend`
* **Build Command**: `npm run build`
* **Environment Variables**:
  * `NEXT_PUBLIC_API_URL=https://blue-circle.onrender.com`
