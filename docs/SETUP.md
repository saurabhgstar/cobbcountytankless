# Setup and deployment

## 1. Before you start

Check that the hosting plan has:

- Node.js 20.9 or newer (22 is a good choice)
- MySQL 8 or MariaDB 10.5 or newer. This was tested on MariaDB 10.11
- A folder outside the website's folder for uploads and private files

## 2. Settings on the host

Enter these as environment variables. `.env.example` explains each one.

| Name | Notes |
| --- | --- |
| `DATABASE_URL` | Use `127.0.0.1`, not `localhost`. Encode special characters in the password (`@` becomes `%40`) |
| `APP_KEY` | 64 characters. Keep a copy somewhere safe. It unlocks the saved email and API keys |
| `SITE_URL` | The full address with `https://` and no slash at the end |
| `STORAGE_DIR` | Outside the folder that a deployment replaces, and outside `public_html` |
| `ADMIN_USERNAME`, `ADMIN_EMAIL` | Used once, for the first administrator |
| `TRUSTED_PROXIES` | Usually `1`. Used for rate limits. See the check in step 4 |

## 3. Staging on Hostinger

1. Create a **new** website on a free `hostingersite.com` address. Do not use an existing one.
2. Create a database for it.
3. Add the settings above.
4. Deploy this source code as a Node.js app. Framework: Next.js. Build command: `npm run build`. Start command: `npm start`.
5. Open the address, then `/admin/`.

`npm run build` updates the database, adds starting content **only if there is none**, and builds. Running it again never changes anything edited in the dashboard.

If the database cannot be reached while the host builds, run `npm run db:migrate` and `npm run db:seed` over SSH, and use `npm run build:only` as the build command.

Staging is hidden from search engines until you turn on indexing in Site settings.

## 4. First sign-in

1. On the server, open `STORAGE_DIR/private/first-login.txt`. It holds the user name and password.
2. Sign in at `/admin/`, open **Account** and change the password.
3. Turn on two-step sign-in and save the backup codes.
4. Delete the file.
5. Under Account, check that the network address shown for your device is your own. If it is not, change `TRUSTED_PROXIES`.

**The file is only a note. Editing it does not change the login.** The password can be changed only in the dashboard or with the command below.

## 5. Lost password

- Use **Forgot password** on the sign-in page. This needs working email.
- Or run this on the server:

```
npm run admin:reset -- USERNAME
```

It saves a new password in `STORAGE_DIR/private/password-reset.txt` and signs out every device. Add `--disable-two-step` if the phone is lost too.

## 6. Backup and restore

```
npm run backup
```

This saves two files in `STORAGE_DIR/backups`: the database and the uploads. They contain customer details, so download them, keep them private and store them somewhere else. Keep a copy of `APP_KEY` too.

To restore, which **replaces everything**:

```
npm run restore -- /path/database-DATE.sql /path/uploads-DATE.tar.gz --yes
```

Then restart the website. Both commands need `mariadb-dump` or `mysqldump` on the server.

## 7. Launch

1. Back up the old website.
2. Finish the list in `OPEN-ITEMS.md`.
3. Connect the domain and install SSL. Change `SITE_URL` to the real address and rebuild.
4. Turn on **Let search engines list this website** in Site settings.
5. Open several old addresses and check they arrive at the right page.
6. Submit `/sitemap.xml` in Google Search Console.

## 8. If something goes wrong

- **Custom code broke the website:** switch on safe mode under Custom code, or set `CUSTOM_CODE_SAFE_MODE=1` and restart.
- **Emails do not arrive:** open Email log. The enquiry itself is always saved.
- **An update went wrong:** restore the last backup.

## 9. Tests

Use a local copy only. The tests create and delete records, and clear enquiries, statistics and logs.

```
GOOGLE_PLACES_URL=http://127.0.0.1:4010 npm start
TEST_OK=1 npm test
CHROME=/path/to/chrome node tests/browser.mjs
```
