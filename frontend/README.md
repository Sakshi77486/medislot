# MediSlot — Multi-Tenant Clinic Management & Appointment SaaS Frontend

MediSlot is a multi-tenant healthcare SaaS frontend designed for Indian clinics, independent doctors, front-desk receptionists, patients, and platform administrators.

## Architecture & Portals

- **Public Website (`/`, `/find-doctors`, `/find-clinics`, `/doctors/:doctorId`, `/clinics/:clinicId`, `/how-it-works`, `/for-clinics`, `/pricing`, `/contact`)**: Doctor & clinic discovery, multi-facet filtering, slot previews, and clinic onboarding inquiries.
- **Authentication (`/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`, `/access-denied`, `/session-expired`)**: Designed for HttpOnly cookie-based sessions (`credentials: 'include'`). In-memory React session state avoids storing sensitive tokens in `localStorage`.
- **Super Admin Portal (`/super-admin/*`)**: Multi-tenant clinic approvals/suspensions, user management, subscription plans, payments ledger, revenue analytics, and read-only audit logs.
- **Clinic Owner Portal (`/clinic/*`)**: Multi-branch clinic switcher, appointment calendar (Day/Week/Month), doctor affiliations & fee overrides, receptionist/staff management, live queue, medical records, billing, and clinic settings.
- **Doctor Portal (`/doctor/*`)**: Daily OPD schedule, live queue, consultation workspace (vitals, clinical notes, structured prescriptions), and weekly availability/schedule exceptions.
- **Receptionist Portal (`/reception/*`)**: 9-step conflict-checked booking flow, walk-in queue registration, live token calling, and GST-ready invoice/billing desk.
- **Patient Portal (`/patient/*`)**: Guided booking workflow, appointment management, clinic-scoped medical records, printable prescriptions, invoices, and health profile.

## Tech Stack

- React 19 + TypeScript + Vite
- Tailwind CSS v4
- React Router
- TanStack Query
- React Hook Form + Zod
- Recharts + Lucide React + date-fns

## Getting Started

1. Install dependencies:
   ```bash
   npm install
   ```

2. Configure environment variables (optional; copy `.env.example` to `.env`):
   ```bash
   VITE_API_BASE_URL=http://localhost:3000/api/v1
   VITE_USE_DEMO_DATA=true
   ```
   When `VITE_USE_DEMO_DATA=true`, the API layer (`src/api/*.api.ts`) routes requests through the clearly labeled in-memory demo store (`src/services/demoStore.ts`) so all workflows can be evaluated end-to-end before connecting the Node.js + Express + Prisma backend.

3. Run the development server:
   ```bash
   npm run dev
   ```

4. Type-check and build for production:
   ```bash
   npm run lint
   npm run build
   ```
