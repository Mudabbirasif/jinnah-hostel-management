# Jinnah Hostel API

Express + MongoDB API for student registration, room availability, bookings, payments, complaints, reviews, facilities, and hostel administration. The API also serves the website from `../frontend`.

## Run with local MongoDB

1. Install MongoDB Community Server and make sure its Windows service is running and listening on `127.0.0.1:27017`.
2. From this folder, install dependencies and create your local environment file:
   ```powershell
   npm install
   Copy-Item .env.example .env
   ```
3. Set a private, long random `JWT_SECRET` in `.env`. The default database is `mongodb://127.0.0.1:27017/jinnah_hostel`. For MongoDB Atlas/Compass, replace only `MONGO_URI` with your own Atlas connection string in this local, ignored `.env` file; never paste credentials into source code or commit them.
4. Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, and `SMTP_PASS` to a real email provider; `MAIL_FROM` is optional and defaults to `SMTP_USER`. For Gmail, use an app password, not your Google account password. Email verification and email-code login return a clear service error until SMTP is configured.
5. Verify the database, seed the initial hostel/admin/rooms/facilities, and start the web app:
   ```powershell
   npm run db:check
   npm run seed
   npm start
   ```
6. To create only an admin on an already-seeded database, set `ADMIN_NAME`, `ADMIN_PHONE`, optional `ADMIN_EMAIL`, and a strong `ADMIN_PASSWORD` in `.env`, then run `npm run admin:setup`. It won't change hostel settings or overwrite an active admin. Use unique phone/email values. Open `http://localhost:4000` and sign in with the configured phone or email and password.

The API will fail to start if `JWT_SECRET` is missing or MongoDB cannot be reached. A local MongoDB server must be installed and running; setting `MONGO_URI` only configures the connection address.

## Deploy backend to Render

The repository includes a Render Blueprint at `../render.yaml`. In Render, create a new Blueprint from this repository and provide the requested environment values:

- `MONGO_URI`: the rotated MongoDB Atlas connection string. The backend reads this exact variable name (`MONGODB_URI` is not currently used).
- `CLIENT_ORIGIN`: the deployed Vercel production origin, such as `https://<your-project>.vercel.app`.
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and optionally `MAIL_FROM`: configure these only if email verification and email-code login should work. Without SMTP, those email features return a service error.

Render generates `JWT_SECRET`. Do not add these backend secrets to Vercel or commit them. Render assigns `PORT` automatically. The Blueprint uses a paid web service with a 1 GB persistent disk mounted at `backend/uploads`, required to preserve private booking files across deploys. Its health check is `/api/health`.

For Atlas connection failures, verify the `MONGO_URI` value and allow the deployed backend's outbound IP addresses in Atlas **Network Access**. Do not use `localhost` for a hosted database URI. For Vercel-hosted functions, outbound IPs may be dynamic; the recommended setup here is to run the API on Render and keep only the frontend on Vercel.

The upload service uses `/tmp/uploads` when running under Vercel to avoid read-only filesystem errors. Vercel's temporary storage is not durable and may not be available to a later function invocation, so use the Render persistent disk for private booking uploads.

After the Render service is live, set Vercel's `API_BASE_URL` to `https://<your-render-service>.onrender.com/api`. The complete frontend steps are in [the frontend README](../frontend/README.md). If this Atlas database has not been seeded yet, run `npm run seed` from the backend service once before opening the site.

## Before publishing to GitHub

The project-root `.gitignore` excludes `node_modules/`, `.env`, and `backend/uploads/`. Before pushing, verify that `backend/.env` and uploaded student files are ignored; never commit environment files, passwords, database URIs, API keys, or personal documents. Live hosting must provide persistent private storage for `backend/uploads/`.

## API

All routes are prefixed with `/api`; successful responses use `{ "data": ... }` and errors use `{ "error": "..." }`. Authenticated routes require `Authorization: Bearer <token>`. Admin routes require an admin account.

| Area | Routes |
|---|---|
| Health | `GET /health` |
| Authentication | `POST /auth/register`, `POST /auth/login`, `POST /auth/email/send-login-code`, `POST /auth/email/verify`, `POST /auth/email/resend`, `GET /auth/me` |
| Hostel and rooms | `GET /hostel`, `PATCH /hostel`, `GET /rooms`, `GET /rooms/:label`, `PATCH /rooms/:label/beds/:bed` |
| Bookings and private uploads | `POST /bookings`, `GET /bookings/mine`, `GET /bookings`, `GET /bookings/:ref`, `GET /bookings/:ref/uploads/:fileId`, `PATCH /bookings/:ref/status` |
| Admin students | `GET /admin/students`, `POST /admin/students`, `PATCH /admin/students/:id/status` (admin only) |
| Payments | `GET /payments/mine`, `GET /payments`, `POST /payments`, `POST /payments/:id/submit`, `PATCH /payments/:id/status` |
| Complaints | `POST /complaints`, `GET /complaints/mine`, `GET /complaints`, `GET /complaints/track/:ticketId`, `PATCH /complaints/:ticketId/status` |
| Facilities | `GET /facilities`, `POST /facilities`, `PATCH /facilities/:id`, `DELETE /facilities/:id` |
| Reviews | `GET /reviews`, `POST /reviews`, `PATCH /reviews/:id/approval` |
| Administration | `GET /admin/summary` |
| Notifications and news | `GET /notifications/mine`, `PATCH /notifications/read-all`, `PATCH /notifications/:id/read`, `POST /announcements` |

Student registration requires a unique Pakistan CNIC (stored in a canonical `#####-#######-#` format), email verification, and a password of 8–72 characters with uppercase, lowercase, number, and special character. Students can log in with phone/password or request a one-time email code. Codes are stored hashed, expire in 10 minutes, and allow at most five attempts.

Students submit complaints from the website's Report an issue form after signing in. Ticket status can be checked with the ticket ID without signing in; the public tracking response does not include student contact details.

The booking form accepts an optional profile photo from the gallery or live camera and up to three optional attachments for CNIC/student-card photos or supporting documents. Images and PDFs are limited to 5 MB each, checked by file signature, stored under the private `backend/uploads/` directory, and served only to the booking student or an admin. Camera capture requires HTTPS on a deployed site.

Each successful bed booking automatically creates an initial-month rent invoice. The booking confirmation displays the supplied payment QR, configured bank/wallet details, and a transaction-reference form immediately. The student portal lists invoices and notifications if the confirmation is closed.

Admins can add a student account and assign an available room/bed from the Students dashboard. The API creates a checked-in booking and initial rent invoice, and returns a generated temporary password once for the admin to share securely. Removing a student deactivates the account, cancels active bookings, releases its bed, and retains historical bookings and invoices. Student records and all-booking details are returned only by admin-protected routes; public room availability contains bed status only, and students can view only their own bookings.

A free in-process scheduler checks monthly booking anniversaries at 9:00 AM Asia/Karachi and once on startup, creates each rent invoice at most once, and adds a notification. When SMTP is configured it also emails verified student accounts. Admin announcements appear in each student's notification inbox and are emailed to verified students when SMTP is configured. The site polls for notification updates while the user is logged in; keep the API process running for scheduled reminders.

Admins create monthly invoices from the dashboard, configure bank/Easypaisa/JazzCash transfer-account details, and verify student-submitted transaction references. A student transfer stays `awaiting_verification` until an admin marks it `paid`. These are manual bank/wallet transfers, not automatic payment-gateway transactions: set up the merchant contracts and a trusted callback integration before advertising automatic online payment.

Room booking claims an available bed atomically and rolls the claim back if booking creation fails, preventing concurrent double-booking. Students can cancel their own pending bookings; admins can confirm, check in, complete, or cancel bookings. Completing or cancelling an active booking releases its bed.

## Tests

`npm test` validates model rules and room behavior without requiring a running MongoDB server.
