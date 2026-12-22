# MediSlot deployment guide

## Local development

1. Copy `backend/.env.example` to `backend/.env`.
2. Configure `DATABASE_URL` for a local PostgreSQL database.
3. Configure a random `SESSION_SECRET` of at least 32 characters.
4. Copy `frontend/.env.example` to `frontend/.env`.
5. Keep `VITE_USE_DEMO_DATA=false` for real API usage.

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

```powershell
cd frontend
npm install
npm run dev
npm run build
```

## Production configuration

Set these backend variables in the hosting platform:

- `DATABASE_URL`
- `PORT`
- `NODE_ENV=production`
- `APP_URL`
- `CORS_ORIGIN`
- `SESSION_SECRET`
- `SESSION_COOKIE_NAME`
- `RAZORPAY_KEY_ID`
- `RAZORPAY_KEY_SECRET`
- `RAZORPAY_WEBHOOK_SECRET`
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `FROM_EMAIL`
- `PRIVATE_STORAGE_DIR`, `MAX_UPLOAD_BYTES`
- `SMS_PROVIDER`, `SMS_PROVIDER_API_KEY`, `SMS_PROVIDER_FROM`
- `WHATSAPP_PROVIDER`, `WHATSAPP_PROVIDER_API_KEY`, `WHATSAPP_PHONE_NUMBER_ID`

The frontend `VITE_API_BASE_URL` must use the public backend API URL, including `/api/v1`.
Do not set `VITE_USE_DEMO_DATA=true` in production.

## Database

Deploy migrations without replacing or deleting existing data:

```powershell
cd backend
npx prisma migrate deploy
npx prisma generate
```

Run production backups outside the application before migrations or upgrades.

## External integrations

Razorpay is not activated until credentials and webhook verification are configured.
SMTP, SMS and WhatsApp providers are not claimed to be operational without credentials.
Medical document storage must use private, encrypted object storage with server-side authorization.

## Security checks

- Serve the frontend and backend over HTTPS.
- Set an exact frontend origin in `CORS_ORIGIN`.
- Never commit `.env` files or credentials.
- Keep `SESSION_SECRET` random and rotate it deliberately.
- Protect PostgreSQL network access.
- Review applicable Indian healthcare and data protection requirements before production use.
