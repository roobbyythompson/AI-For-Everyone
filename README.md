# AI-For-Everyone

Progress of my school work for the next 2 years.

## Life Map

`index.html` is a mobile-friendly neural life map. The field is a deep black obsidian surface with a slight glassy sheen. Controls float over a dense field of faint neurons and synapses. Curved links carry energy between the luminous life-map nodes. School, Money, Health, Plans, habits, and saved notes connect around a goal you type on the page. A short daily update keeps that goal circuit alive: it pulses, particles move, and energy travels toward the goal. If today's update is missing, that circuit dims and slows until the next update. Drag empty space to move the field anywhere, drag a node to place it, pinch or use the zoom buttons, and tap a node to open it. Fit brings the life-map nodes back into view. Type a note, log a habit, or log today's update on the page. A change in one region updates the linked regions, and a short line says what changed.

The goal, notes, habits, and daily updates stay in the browser on the device you are using. They are saved with local storage. One short update is kept for each calendar day. The latest update and whether today is logged appear near the goal controls. Use Save JSON to download a copy, and Load JSON to read that file back into the app. The file stays on the device. The goal, notes, habits, and daily updates are not uploaded, and they are not stored in this GitHub repository. Use the same browser and the same address each time if you want the browser copy to come back. Clearing site data for that address removes the browser copy. The JSON file is a separate backup.

### Open it on a computer

From this folder:

```bash
python3 -m http.server 8000
```

Then visit [http://localhost:8000](http://localhost:8000). Drag the graph, tap a note, or use a region button.

### Open it on a phone

The source is on GitHub: [https://github.com/roobbyythompson/AI-For-Everyone](https://github.com/roobbyythompson/AI-For-Everyone)

GitHub's file view does not run the page. On a phone, open this address in Safari or Chrome:

[https://htmlpreview.github.io/?https://github.com/roobbyythompson/AI-For-Everyone/blob/cursor/2d-neural-network-ca52/index.html](https://htmlpreview.github.io/?https://github.com/roobbyythompson/AI-For-Everyone/blob/cursor/2d-neural-network-ca52/index.html)

Wait a few seconds for the preview to load. Type a goal, log today's update, drag the graph, tap a note, type a note, or log a habit. Save JSON downloads the goal, notes, habits, and daily updates. Load JSON reads that file back.

You can also copy `index.html`, `styles.css`, and `app.js` onto the phone and open `index.html`, or serve the folder on the same Wi-Fi:

```bash
python3 -m http.server 8000
```

Then on the phone, open `http://YOUR-COMPUTER-IP:8000`.
