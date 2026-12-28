# Cobb County Tankless: website and dashboard

Next.js 16, React 19, TypeScript, Tailwind CSS, MySQL or MariaDB. Every page, form and setting is run from the dashboard at `/admin`.

- [Setup, deployment, backup and password reset](docs/SETUP.md)
- [Dashboard guide for the client](docs/DASHBOARD-GUIDE.md)
- [What was tested, and what was not](docs/TEST-REPORT.md)
- [Open questions, accounts and keys](docs/OPEN-ITEMS.md)

## Run it on your computer

You need Node.js 20.9 or newer and an empty MySQL or MariaDB database.

```
npm ci
cp .env.example .env      # then fill it in
npm run build             # updates the database, adds starting content, builds
npm start                 # http://localhost:3000
```

The first administrator password is saved in `STORAGE_DIR/private/first-login.txt`.

## Where things are

| Folder | What is in it |
| --- | --- |
| `src/lib/defs.ts` | Every section, content type and setting. Add a field here and it appears in the dashboard |
| `src/components/site` | The public website |
| `src/components/admin` | The dashboard screens |
| `src/lib/admin-api.ts` | Every dashboard action, with its permission |
| `src/proxy.ts` | Security headers and maintenance mode |
| `migrations` | Database changes, in order |
| `scripts` | Migrate, starting content, password reset, backup, restore |
| `tests` | Feature and browser tests |

**Why Drizzle and not Prisma:** Prisma downloads a separate program while it installs. That download was blocked where this was built, and it can also fail on shared hosting. Drizzle does the same job with nothing extra to download.
