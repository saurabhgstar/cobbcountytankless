# Test report

28 December 2026. Tested on a local copy with Node.js 22, MariaDB 10.11 and Google Chrome.

| Test | Result |
| --- | --- |
| Features (`tests/run.mjs`) | 398 checks passed |
| Browser (`tests/browser.mjs`) | 420 checks passed |
| Lighthouse, homepage, phone | Performance 98, accessibility 100, best practices 100, SEO 100 |
| Lighthouse, homepage, desktop | 100 in all four |
| Known security problems in the packages the website runs on (`npm audit`) | None |

SEO scores about 66 while the website is hidden from search engines. The 100 was measured with indexing switched on.

## Tested

- Every public page and link, old addresses, redirects and the 404 page
- Every type of content: add, edit, publish, hide, delete, and the change on the website
- Page builder: drafts, preview, publish, hide, drag with mouse and keyboard, earlier versions
- Theme, header, footer, site settings, maintenance mode, custom code and safe mode
- Media: upload, crop, replace, delete, the warning for images in use, and refusal of unsafe files
- Forms with good, bad and spam input, photos, limits, and with scripts turned off
- Email against a test mail server, including a wrong setup, a refused message and retry
- All four roles, on a range of actions each should and should not be able to do
- Sign-in, locking, two-step sign-in, backup codes, password change, reset link and server reset
- Google reviews against a stand-in for Google's service
- Cookie choices: nothing loads before consent
- Backup and restore, and a clean install from the delivered package
- 15 pages at 320, 390, 768, 1024, 1440 and 1920 pixels
- Automatic WCAG 2.2 AA checks on 15 public pages and 22 dashboard screens

## Not tested

- **The real host.** Nothing has been deployed to Hostinger
- **Safari, Firefox and Edge**, and real phones
- **Real services:** Google reviews, Analytics, Tag Manager, Meta Pixel, Turnstile and a real mail provider
- **MySQL.** Only MariaDB was used
- **Screen readers.** Automatic checks find only some accessibility problems
- **Real photos.** Layouts were tested with plain test images, so crops need checking once photos are added
- **Heavy traffic**, and an outside security review
