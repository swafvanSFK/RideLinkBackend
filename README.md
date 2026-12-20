# RideLink Backend (`D:\riderline\Backend`)

Express + TypeScript + Prisma + **Local PostgreSQL 17** + **Firebase Authentication (Google Sign-In)**.

---

## 1. Install Dependencies
```powershell
cd D:\riderline\Backend
npm install
```

## 2. Create `.env`
```powershell
Copy-Item .env.example .env
```

## 3. Configure Local PostgreSQL 17
Open **pgAdmin** or **psql** and create the `ridelink` database:
```sql
CREATE DATABASE ridelink;
```
Then update `DATABASE_URL` in `.env` with your PostgreSQL 17 username and password:
```env
DATABASE_URL="postgresql://postgres:YOUR_POSTGRES_PASSWORD@localhost:5432/ridelink?schema=public"
```
Push the Prisma schema and generate the client:
```powershell
npm run prisma:generate
npm run prisma:push
```

## 4. Configure Firebase (Google Sign-In)
1. Go to [Firebase Console](https://console.firebase.google.com/) and create/select your project.
2. Go to **Authentication -> Sign-in method -> Google -> Enable**, choose a support email, and click **Save**.
3. Go to **Project Settings -> Service accounts -> Generate new private key**.
4. Save the downloaded JSON file as:
   ```
   D:\riderline\Backend\secrets\firebase-service-account.json
   ```
   *(Already ignored by `.gitignore` — never commit this file!)*
5. Ensure `.env` points to it:
   ```env
   FIREBASE_SERVICE_ACCOUNT_PATH=./secrets/firebase-service-account.json
   ```

## 5. Run the Server
```powershell
npm run dev
```
Verify health check:
- `GET http://localhost:3001/health`

## API Endpoints (Phase 1)
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/health` | Public | Server, PostgreSQL & Firebase config status |
| `POST` | `/auth/google` | Bearer Firebase ID Token | Verifies Google sign-in token and upserts rider in PostgreSQL |
| `GET` | `/auth/me` | Bearer Firebase ID Token | Returns authenticated rider profile |
| `PATCH` | `/auth/me` | Bearer Firebase ID Token | Updates `displayName` or `defaultVehicleType` (`MOTORCYCLE` \| `CAR`) |

## Useful Commands
- `npm run dev` — Start dev server with auto-reload
- `npm run typecheck` — TypeScript check
- `npm run build` — Compile to `dist/`
- `npm run prisma:studio` — Visual database browser
