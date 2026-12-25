# AI-For-Everyone

Progress of my school work for the next 2 years.

## Life Map

`index.html` is a mobile-friendly 3D life map for getting more done. Drag the brain to rotate it. Tap School, Money, Health, or Plans to add notes. Toggle a habit or save a note in one region, and the linked regions update. A short line then says what changed and why those regions moved.

Notes, habits, and that last link stay in the browser on the device you are using. They are saved with local storage. They are not uploaded, and they are not stored in this GitHub repository. Use the same browser and the same address each time if you want them to come back. Clearing site data for that address removes them.

### Open it on a computer

From this folder:

```bash
python3 -m http.server 8000
```

Then visit [http://localhost:8000](http://localhost:8000). Drag with the mouse to rotate. Scroll to zoom.

### Open it on a phone

The source is on GitHub: [https://github.com/roobbyythompson/AI-For-Everyone](https://github.com/roobbyythompson/AI-For-Everyone)

GitHub's file view does not run the page. On a phone, open this address in Safari or Chrome:

[https://htmlpreview.github.io/?https://github.com/roobbyythompson/AI-For-Everyone/blob/main/index.html](https://htmlpreview.github.io/?https://github.com/roobbyythompson/AI-For-Everyone/blob/main/index.html)

Wait a few seconds for the preview to load. Drag to rotate, tap a region, toggle a habit, or save a note. Watch the linked regions update, then read the short line that explains the link.

You can also copy `index.html`, `styles.css`, and `app.js` onto the phone and open `index.html`, or serve the folder on the same Wi-Fi:

```bash
python3 -m http.server 8000
```

Then on the phone, open `http://YOUR-COMPUTER-IP:8000`.
