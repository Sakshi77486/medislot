
# MediSlot

Smart Doctor Appointment and Clinic Management SaaS.

## Technology Stack

- Frontend: React, TypeScript, Vite, Tailwind CSS
- Backend: Node.js, TypeScript, Express.js
- Database: PostgreSQL, Prisma ORM
- Authentication: Secure session-based authentication

## Project Structure

- frontend/ — React application
- backend/ — Express API
- docs/ — Technical documentation

## Development Status

## Implementation status

- [x] Phase 1: Project audit
- [x] Phase 2: PostgreSQL and Prisma migration
- [x] Phase 3: Backend foundation and authentication
- [x] Phase 4: Clinic and business modules
- [x] Phase 5: Frontend-backend integration
- [x] Phase 6: Expanded testing
- [x] Phase 7: Final deployment verification

## Backend commands

```powershell
cd backend
npm install
npx prisma generate
npx prisma migrate deploy
npm run db:seed
npm run dev
npm test
npm run build
```

## Frontend E2E tests

```powershell
cd backend
# Configure DATABASE_URL in backend/.env first.
cd ../frontend
npm run test:e2e:install
npm run test:e2e
```

The API listens on `http://localhost:4000` by default. Copy `backend/.env.example` to `backend/.env` and configure the local PostgreSQL `DATABASE_URL`.

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for production environment, migration and external-integration setup.