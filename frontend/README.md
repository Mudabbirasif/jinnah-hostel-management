# Jinnah Hostel website

This frontend is served by the backend and loads hostel, room, booking, account, complaint, facility, and review data from its API. It no longer creates demo rooms or stores account and booking records in browser storage. Room cards use locally stored Unsplash images in `images/rooms/`.

## Run locally

1. Install and start MongoDB Community Server on `127.0.0.1:27017`.
2. Follow [the backend setup](../backend/README.md) to install dependencies, configure `.env`, check MongoDB, and seed the database.
3. Start the server from the `backend` folder with `npm start`.
4. Open `http://localhost:4000`.

The frontend uses the same-origin `/api` path. Locally, open `http://localhost:4000`.

## Deploy frontend to Vercel

The backend must be deployed separately; see the Render setup in [the backend README](../backend/README.md). In Vercel, import this GitHub repository, set **Root Directory** to `frontend`, and use the included Vercel build configuration. Add this environment variable for Production (and Preview if needed):

| Variable | Value |
|---|---|
| `API_BASE_URL` | `https://<your-render-service>.onrender.com/api` |

`API_BASE_URL` is a public API address, not a secret. Deploy the backend first to get its URL. Then set `CLIENT_ORIGIN` in Render to the Vercel production domain (for example, `https://<your-project>.vercel.app`) and redeploy both services. Do not put database credentials, `JWT_SECRET`, SMTP credentials, or other private values in Vercel; those belong only in the backend host's environment.

## Settings

| What | File |
|---|---|
| API/database/JWT configuration | `../backend/.env` |
| WhatsApp number and links | `whatsapp.js` |
| Hostel phone and email | `index.html` |
| Google Maps location search and directions | `map.js` |

Students can submit complaints from the Report an issue form after signing in. Ticket tracking is available with the ticket ID and does not require signing in; student contact details are not shown by the public tracking response.

The booking form optionally accepts a profile photo from the gallery or a live camera, plus up to three CNIC/student-card or supporting-document attachments (JPG, PNG, WebP, or PDF; 5 MB each). These files are private to the booking student and hostel admins. Camera capture requires HTTPS when deployed; the host must retain the private `backend/uploads/` directory between restarts.

Gym, indoor-cricket, mess, and security facility cards open details in a new tab. Equipment lists, trainer name, meal plan, and guard profiles are illustrative demo content; confirm real facilities, menus, staff names, ranks, and contact numbers with hostel management. Guard avatars are fictional vector illustrations, and their invalid demo phone numbers are not callable. Facility photographs are representative Unsplash images, not verified photos of the hostel premises.

Students can view their bookings and invoices and submit a bank/wallet transfer reference for manual verification. Passwords are hashed by the API, tokens are stored in browser local storage, and admin actions are protected by server-side role checks. Configure real recipient accounts in the admin's Invoices & Payments tab before accepting transfers.

New student registrations require a verified email, a unique Pakistan CNIC, and a password with uppercase/lowercase/number/special character. Email-code login and registration verification need working SMTP settings in `backend/.env`; see [backend setup](../backend/README.md). Booking confirmation and the student account page display the supplied payment QR. The notification bell shows rent reminders and hostel announcements; rent reminders are scheduled by the backend while it is running.

Admins can add a student account and assign an available room/bed from the Students dashboard. The generated temporary password is shown once in that admin session. Removing a student disables the account, cancels active bookings, releases the bed, and preserves booking and invoice history. The booking form suggests universities and colleges in Sahiwal; students can type an institution not in the suggestions.
