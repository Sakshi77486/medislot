# MediSlot — Smart Clinic Management Platform

**One platform. Every clinic operation. Simplified.**

MediSlot is a multi-tenant clinic management platform designed to simplify healthcare operations for clinics, doctors, and patients across India.

It brings appointment scheduling, patient management, doctor workflows, queue management, and clinic administration into one centralized platform.

The goal is to reduce administrative workload, improve appointment accessibility, prevent scheduling conflicts, and make clinic operations more efficient.

---

## Overview

Traditional clinic management often involves disconnected tools, manual appointment registers, phone-based bookings, and fragmented patient records.

MediSlot aims to solve these problems through a centralized digital platform where:

- Clinics can manage their operations.
- Doctors can manage appointments and patient workflows.
- Patients can discover clinics and access appointment services.
- Administrators can manage clinic memberships and operational data.

MediSlot is designed as a multi-tenant SaaS platform, allowing multiple clinics to operate independently within the same application.

## Key Features

### Patient Management
- Patient registration and authentication.
- Secure login and session management.
- Protected patient routes.
- Patient information management.

### Appointment Management
- Appointment scheduling.
- Appointment status management.
- Prevention of overlapping confirmed appointments for the same doctor.
- Public clinic discovery and booking foundations.

### Clinic Management
- Multi-tenant clinic architecture.
- Clinic membership management.
- Clinic-level data isolation.
- Doctor and clinic management foundations.

### Queue Management
- Queue number generation.
- Unique queue numbers for each clinic and date.
- Support for clinic walk-in workflows.

### Security
- Password hashing using Argon2.
- Protected API routes.
- Session-based authentication.
- Input validation using Zod.
- Environment-based configuration.
- Clinic-level access isolation.

### Payments and Notifications — Integration Roadmap
- Razorpay payment integration.
- Subscription management.
- Email notifications.
- SMS notifications.
- WhatsApp notifications.

*These integrations depend on provider credentials and implementation status. They should not be considered production-ready solely because configuration fields exist.*

---

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, TypeScript, Vite |
| Backend | Node.js, Express.js 5 |
| Database | PostgreSQL |
| ORM | Prisma 7 |
| Authentication | Session-based authentication, Argon2 |
| Validation | Zod |
| API | REST API |
| Testing | Node.js Test Runner, Playwright |
| CI/CD | GitHub Actions |
| Version Control | Git, GitHub |

## Architecture

MediSlot follows a frontend-backend architecture.

```text
                 MEDISLOT
                     |
          +----------+----------+
          |                     |
       Frontend               Backend
      React + Vite          Express.js
          |                     |
          |                  REST API
          |                     |
          |              Authentication
          |                     |
          |              Business Logic
          |                     |
          |                 Prisma ORM
          |                     |
          +---------------- PostgreSQL
```

The application uses a multi-tenant architecture. Clinic-related records are associated with their respective clinic, helping maintain data separation between organizations.

---

## Project Structure

```text
medislot/
│
├── backend/
│   ├── prisma/
│   │   ├── migrations/
│   │   └── schema.prisma
│   │
│   ├── src/
│   │   ├── config/
│   │   ├── middleware/
│   │   ├── modules/
│   │   ├── generated/
│   │   └── server.ts
│   │
│   ├── tests/
│   ├── .env.example
│   └── package.json
│
├── frontend/
│   ├── src/
│   │   ├── api/
│   │   ├── app/
│   │   ├── features/
│   │   └── utils/
│   │
│   ├── tests/
│   │   └── e2e/
│   │
│   ├── .env.example
│   └── package.json
│
└── .github/
    └── workflows/
        └── ci.yml
```

*The generated Prisma client is created during setup and should not be manually edited.*

---

## Getting Started

### Prerequisites

Install the following:

- Node.js 24
- npm
- PostgreSQL 16 or compatible version
- Git

### 1. Clone the repository

```bash
git clone https://github.com/Sakshi77486/medislot.git

cd medislot
```

### 2. Configure the backend

```bash
cd backend
npm install
```

Create your environment file:

```bash
cp .env.example .env
```

For Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Configure your PostgreSQL connection in `backend/.env`:

```env
NODE_ENV=development
PORT=4000

DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/medislot?schema=public"

CORS_ORIGIN="http://localhost:5173"
APP_URL="http://localhost:5173"

SESSION_COOKIE_NAME="medislot_session"
SESSION_SECRET="replace-with-a-secure-secret-of-at-least-32-characters"
```

Replace the database credentials and configure a secure session secret.

### 3. Generate Prisma Client

```bash
npx prisma generate --schema prisma/schema.prisma
```

### 4. Run database migrations

```bash
npx prisma migrate deploy
```

### 5. Start the backend

```bash
npm run dev
```

The backend uses port `4000` by default.

### 6. Configure the frontend

Open another terminal:

```bash
cd frontend
npm install
```

Create the frontend environment file:

```powershell
Copy-Item .env.example .env
```

Configure:

```env
VITE_API_BASE_URL="http://localhost:4000/api/v1"
VITE_USE_DEMO_DATA=false
```

### 7. Start the frontend

```bash
npm run dev
```

Open the local URL displayed by Vite in your terminal.

---

## Testing

MediSlot includes backend tests and frontend end-to-end tests.

### Backend tests

```bash
cd backend
npm test
```

### Backend production build

```bash
npm run build
```

### Frontend end-to-end tests

```bash
cd frontend
npm run test:e2e
```

Playwright runs browser-based tests using Chromium.

### Continuous Integration

GitHub Actions automatically checks the project when code is pushed or a pull request is created.

The CI workflow includes:

- Dependency installation.
- Prisma Client generation.
- Database migrations.
- Backend tests.
- Backend TypeScript build.
- Frontend build.
- Playwright end-to-end tests.

---

## Environment Variables

Never commit actual credentials or private configuration files.

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection |
| `SESSION_SECRET` | Session security |
| `PORT` | Backend server port |
| `CORS_ORIGIN` | Allowed frontend origin |
| `APP_URL` | Application URL |
| `RAZORPAY_KEY_ID` | Razorpay configuration |
| `RAZORPAY_KEY_SECRET` | Razorpay secret |
| `SMTP_HOST` | Email server |
| `SMS_PROVIDER` | SMS provider selection |
| `WHATSAPP_PROVIDER` | WhatsApp provider selection |
| `VITE_API_BASE_URL` | Frontend API endpoint |
| `VITE_USE_DEMO_DATA` | Demo data configuration |

Use `.env.example` as the configuration template and keep actual `.env` files private.

---

## Development Roadmap

The following are planned areas for further development and production hardening:

- [ ] Complete clinic onboarding and administration.
- [ ] Complete doctor portal workflows.
- [ ] Complete patient portal workflows.
- [ ] Public appointment booking.
- [ ] Walk-in and live queue management.
- [ ] Razorpay payment integration.
- [ ] SaaS subscription and billing management.
- [ ] Email, SMS, and WhatsApp notifications.
- [ ] Clinic analytics and reporting.
- [ ] Production deployment and monitoring.
- [ ] Security and performance testing.

---

## Security Considerations

MediSlot is designed with security-conscious development practices:

- Password hashing.
- Session-based authentication.
- Protected routes and authorization middleware.
- Request validation.
- Environment-based secrets.
- Tenant-level data separation.
- Database constraints for critical scheduling rules.

Production deployment should additionally include HTTPS, secure cookie configuration, backups, monitoring, rate limiting, and a security review.

---

## Contributing

Contributions, suggestions, and bug reports are welcome.

1. Fork the repository.
2. Create a feature branch.
3. Implement your changes.
4. Run the relevant tests.
5. Submit a pull request.

Please avoid committing credentials, generated build artifacts, or private environment files.

---

## Project Information

**Project:** MediSlot  
**Category:** Healthcare Technology / SaaS  
**Architecture:** Multi-tenant clinic management platform  
**Target Market:** Clinics, doctors, and patients in India  
**Developer:** Sakshi Jain

**Repository:** (https://github.com/Sakshi77486/medislot)

---

*Built to make clinic management simpler, more organized, and more accessible.*
