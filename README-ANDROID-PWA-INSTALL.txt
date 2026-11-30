ANDROID PWA INSTALL FIX

This update adds the missing Web App Manifest and Service Worker required for an installable PWA.
Files added: manifest.webmanifest, sw.js, icons/icon-192.png, icons/icon-512.png, icons/icon-512-maskable.png.
index.html now links the manifest and registers the service worker using relative paths, suitable for the GitHub Pages project path /Learning-Life-/.

DEPLOYMENT:
1. Extract the ZIP.
2. Upload the CONTENTS of the Learning-Life--main folder to the root of the GitHub repository (do not upload the outer folder as an extra nested directory).
3. Wait for GitHub Pages deployment to finish.
4. Open https://keialaskova.github.io/Learning-Life-/ in Chrome, reload, and allow a short moment for the service worker to install. If Chrome still shows the old install state, clear this site's cached data or try again in a fresh Chrome tab after deployment.
5. Use Chrome menu > Install app.

NOTE: This makes the website an installable PWA, not a separately signed APK. Browser installation still depends on successful HTTPS deployment and Chrome recognizing the manifest/service worker.
