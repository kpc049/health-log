# Health Log

A private headache and symptom log for iPhone. It runs as a web app (a PWA) that you add to your home screen.
Your data is stored **only on your phone**. Nothing is sent anywhere.

## What's in this folder

| File | What it does |
|---|---|
| `index.html` | The screens and buttons |
| `styles.css` | The look (dark theme, big buttons) |
| `app.js` | Saving, the calendar, the doctor report, export and import |
| `manifest.json` | Tells the iPhone the app's name and icon |
| `sw.js` | Lets the app open with no internet |
| `icons/` | The app icon |

---

## 1. Test it on your PC

1. Open File Explorer and go to this folder.
2. Double-click `index.html`. It opens in your web browser (Edge or Chrome).
3. To see the app at phone size, press **F12**, then **Ctrl + Shift + M**. Pick "iPhone 12 Pro" (or similar) from the list at the top.
4. Try everything: log a headache, a symptom note and a check-in. Then look at Calendar, Doctor report and Backup → Export.

Good to know:
- Anything you enter on the PC stays in that PC browser only. It never goes to your phone. Test data is fine.
- Offline mode doesn't work when you open the file directly. It starts working once the app is on GitHub Pages.

---

## 2. Put it on GitHub Pages (free)

GitHub Pages hosts the app's files so your iPhone can open them from a web address.
Only the app's **code** goes online. Your health data never leaves your phone.

### a) Create a free GitHub account
1. Go to <https://github.com/signup>.
2. Enter your email, create a password and choose a username. Your username will be part of the app's address, so keep it simple.
3. Solve the puzzle. Then enter the code GitHub emails you.
4. If it asks about plans, pick **Free**.

### b) Create a repository (a project folder on GitHub)
1. Click the **+** at the top right, then **New repository**.
2. Repository name: `health-log`.
3. Choose **Public**. Free GitHub Pages needs this. Only the app code is public.
4. Click **Create repository**.

### c) Upload the files
1. On the new repository page, click the link **uploading an existing file**.
2. In File Explorer, select **everything** in this folder, including the `icons` folder. Drag it onto the GitHub page.
3. Check that the list shows `index.html`, `app.js`, `styles.css`, `manifest.json`, `sw.js`, `README.md` and the 3 files in `icons/`.
4. Click **Commit changes**.

### d) Turn on GitHub Pages
1. In the repository, click **Settings**, then **Pages** in the left menu.
2. Under "Build and deployment" → Source, choose **Deploy from a branch**.
3. Branch: **main**, folder: **/ (root)**. Click **Save**.
4. Wait 1–2 minutes and refresh. You'll see "Your site is live at `https://YOUR-USERNAME.github.io/health-log/`".
5. Open that address on your PC to check that it works.

---

## 3. Add it to your iPhone home screen

1. On your iPhone, open **Safari**. This has to be Safari.
2. Go to `https://YOUR-USERNAME.github.io/health-log/`.
3. Tap the **Share** button (the square with an arrow pointing up). On newer iOS, you may need to tap **⋯** first.
4. Scroll down and tap **Add to Home Screen**. If you see **Open as Web App**, leave it on.
5. Tap **Add**. The Health Log icon appears on your home screen.

**Important:** always open the app from the **home-screen icon**. The home-screen app keeps its own data, separate from the Safari tab, so entries made in Safari won't show up in the app.

### Check that offline mode works
Open the app from the icon once. Close it, turn on Airplane Mode and open it again. It should still load. Turn Airplane Mode off afterwards.

---

## 4. Backups (please do this weekly)

Your data lives inside the app on your phone. If you delete the app, reset the phone or get a new one, the data is gone unless you have a backup.

- **Export:** Backup tab → **Export** → **Save to Files** → **iCloud Drive** → pick a folder (for example "Health Log") → **Save**. This saves 3 CSV files: headaches, symptoms and check-ins. You can also open them in Numbers or Excel.
- **Import:** Backup tab → **Import / restore backup** → pick the 3 CSV files from iCloud Drive. Your current entries are kept. Entries that are already there get replaced instead of duplicated.
- The app shows a yellow reminder if you haven't exported for 7 days.

## Updating the app later

If you change any files, upload them to the repository again (**Add file → Upload files**). Also open `sw.js` and change `healthlog-v1` to `healthlog-v2` (then v3, and so on) so phones pick up the new version. Close the app and reopen it once or twice to get the update.
