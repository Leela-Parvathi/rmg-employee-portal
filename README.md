# RMG Employee Resource Management Portal (v1.0)

Internal company portal for managing employee profiles, skills, project experience, availability, project allocations, interviews, and workforce reports.

## Tech Stack

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, React Router, Recharts, Axios
- **Backend**: Node.js, Express, TypeScript, Zod, Multer, ExcelJS, bcrypt, JWT, nodemailer
- **Database**: PostgreSQL + Prisma ORM (migrations in `backend/prisma/migrations`); resumes & certificates are stored in PostgreSQL
- **Testing**: Vitest + Supertest

## Setup & Running Locally

### 1. Configure PostgreSQL

Create a PostgreSQL database named `rmg_portal` and update `backend/.env` with your local `DATABASE_URL`:

```env
DATABASE_URL="postgresql://postgres:<YOUR_PASSWORD>@localhost:5432/rmg_portal?schema=public"
```

### 2. Backend Setup, Migration & Seed

```bash
cd backend
cp .env.example .env   # then fill in your DATABASE_URL, JWT_SECRET and SMTP values
npm install
npx prisma migrate deploy
npx prisma generate
npm run prisma:seed
npm run dev
```

Default seeded accounts:
- **Admin / RMG**: `rmg.admin@company.com` / `Admin@123` (change this password after first login)

### 3. Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

### 4. Run Automated Security & API Tests

```bash
cd backend
npm test
```
