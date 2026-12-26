# AI-For-Everyone

Progress of my school work for the next 2 years.

## Life Map

`index.html` is a mobile-friendly brain map in space. The background is a dark field of distant stars. The life map sits inside a brain outline that floats in that field. Controls float over the field. Curved links carry energy between the luminous life-map nodes. School, Money, Health, Plans, habits, and saved notes connect around a goal you type on the page. The controls follow one daily path toward that goal: set the goal, choose today's next step, do the related note or habit, then log the daily update. Each field is labeled in plain words and says how it affects the goal. One short line says what is still needed to keep the goal circuit alive. The goal circuit stays fully alive only after today's step and today's update are both done: it pulses, particles move, and energy travels toward the goal. If either is missing, that circuit dims and slows. The chosen step appears near the goal controls. A week view shows the last seven days of daily updates. Notes can have due dates. Overdue notes light up on the map and are easy to find in the node panel. Search looks across notes and habits, highlights a match, and can focus it. Drag empty space to move the field anywhere, drag a node to place it, pinch or use the zoom buttons, and tap a node to open it. On a phone the zoom and Fit buttons sit with the lower controls, so they stay off the node names. Fit brings the life-map nodes back into view, including when styles arrive late. The first view shows the daily path, and steps 1 through 4 stay reachable in that path without opening a node panel. A change in one region updates the linked regions, and a short line says what changed.

The goal, notes, habits, daily updates, daily plan, and due dates stay in the browser on the device you are using. They are saved with local storage. One short update and one next step are kept for each calendar day. The latest update, the last seven days, and today's chosen step appear near the goal controls. Use Save JSON to download a copy, and Load JSON to read that file back into the app. The file stays on the device. The goal, notes, habits, daily updates, plan, and due dates are not uploaded, and they are not stored in this GitHub repository. Use the same browser and the same address each time if you want the browser copy to come back. Clearing site data for that address removes the browser copy. The JSON file is a separate backup.

### Open it on a computer

From this folder:

```bash
python3 -m http.server 8000
```

Then visit [http://localhost:8000](http://localhost:8000). Drag the graph, tap a note, or use a region button.

### Open it on a phone

The source is on GitHub: [https://github.com/roobbyythompson/AI-For-Everyone](https://github.com/roobbyythompson/AI-For-Everyone)

GitHub's file view does not run the page. On a phone, open this address in Safari or Chrome:

[https://htmlpreview.github.io/?https://github.com/roobbyythompson/AI-For-Everyone/blob/cursor/deep-space-life-map-5418/index.html](https://htmlpreview.github.io/?https://github.com/roobbyythompson/AI-For-Everyone/blob/cursor/deep-space-life-map-5418/index.html)

Wait a few seconds for the preview to load. Type a goal, pick today's step, log today's update, drag the graph, tap a note, type a note with a due date, search notes and habits, or log a habit. Save JSON downloads the goal, notes, habits, daily updates, plan, and due dates. Load JSON reads that file back.

You can also copy `index.html`, `styles.css`, and `app.js` onto the phone and open `index.html`, or serve the folder on the same Wi-Fi:

```bash
python3 -m http.server 8000
```

Then on the phone, open `http://YOUR-COMPUTER-IP:8000`.
