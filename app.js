(function () {
  const STORAGE_KEY = "lifeMap.notes.v1";
  const HABIT_KEY = "lifeMap.habits.v1";
  const ECHO_KEY = "lifeMap.echo.v1";
  const REGION_IDS = ["school", "money", "health", "plans"];
  const DEFAULT_HABITS = {
    school: "Study",
    money: "Check spend",
    health: "Rest",
    plans: "Next step",
  };
  const LINKS = [
    { a: "school", b: "health", text: "Rest helps focus." },
    { a: "school", b: "plans", text: "Learning shapes next steps." },
    { a: "school", b: "money", text: "Skills affect money choices." },
    { a: "health", b: "plans", text: "Energy helps follow through." },
    { a: "health", b: "money", text: "Feeling well supports steady choices." },
    { a: "money", b: "plans", text: "Plans need a money check." },
  ];
  const reduceMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  const regions = {
    school: {
      name: "School",
      rgb: [168, 154, 122],
      kicker: "Learning",
      extra:
        "First Model Lab is a finished course project: look at data, clean it, pick clues, teach a model, and test one day.",
      anchor: { x: -0.32, y: 0.34, z: 0.38 },
    },
    money: {
      name: "Money",
      rgb: [176, 142, 96],
      kicker: "Choices",
      extra: "",
      anchor: { x: 0.32, y: 0.34, z: 0.38 },
    },
    health: {
      name: "Health",
      rgb: [150, 118, 108],
      kicker: "Wellbeing",
      extra: "",
      anchor: { x: -0.34, y: 0.08, z: 0.22 },
    },
    plans: {
      name: "Plans",
      rgb: [132, 138, 132],
      kicker: "Next steps",
      extra: "",
      anchor: { x: 0.34, y: 0.08, z: 0.22 },
    },
  };

  const canvas = document.getElementById("brain");
  const ctx = canvas.getContext("2d");
  const app = document.querySelector(".app");
  const panel = document.getElementById("panel");
  const panelTitle = document.getElementById("panel-title");
  const panelKicker = document.getElementById("panel-kicker");
  const panelExtra = document.getElementById("panel-extra");
  const hint = document.getElementById("hint");
  const echoEl = document.getElementById("echo");
  const closeBtn = document.getElementById("panel-close");
  const panelActions = document.getElementById("panel-actions");
  const noteForm = document.getElementById("note-form");
  const noteInput = document.getElementById("note-input");
  const noteSave = document.getElementById("note-save");
  const noteCancel = document.getElementById("note-cancel");
  const noteList = document.getElementById("note-list");
  const habitForm = document.getElementById("habit-form");
  const habitName = document.getElementById("habit-name");
  const habitLog = document.getElementById("habit-log");
  const habitState = document.getElementById("habit-state");
  const linkList = document.getElementById("link-list");
  const saveJson = document.getElementById("save-json");
  const loadJson = document.getElementById("load-json");
  const toolStatus = document.getElementById("tool-status");
  const regionButtons = Array.from(document.querySelectorAll(".region-btn"));

  const mesh = buildBrainMesh();

  let yaw = 0.55;
  let pitch = -0.22;
  let zoom = 1;
  let activeRegion = null;
  let editingId = null;
  let dragging = false;
  let dragMoved = false;
  let lastX = 0;
  let lastY = 0;
  let pinchStart = 0;
  let zoomStart = 1;
  let idleSpin = !reduceMotion;
  let projectedAnchors = {};
  let notes = loadNotes();
  let habits = loadHabits();
  let echo = loadEcho();
  let pulseUntil = 0;
  let pulseIds = [];

  function emptyNotes() {
    return { school: [], money: [], health: [], plans: [] };
  }

  function cleanNote(item) {
    if (!item || typeof item.text !== "string" || !item.text.trim()) {
      return null;
    }
    return {
      id: String(item.id || Date.now()),
      text: String(item.text).slice(0, 800),
      createdAt: String(item.createdAt || ""),
      updatedAt: String(item.updatedAt || ""),
    };
  }

  function cleanNotes(parsed) {
    const clean = emptyNotes();
    if (!parsed || typeof parsed !== "object") {
      return clean;
    }
    REGION_IDS.forEach(function (id) {
      const list = Array.isArray(parsed[id]) ? parsed[id] : [];
      clean[id] = list.map(cleanNote).filter(Boolean);
    });
    return clean;
  }

  function loadNotes() {
    try {
      return cleanNotes(JSON.parse(localStorage.getItem(STORAGE_KEY) || "null"));
    } catch (error) {
      return emptyNotes();
    }
  }

  function saveNotes() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
  }

  function emptyHabits() {
    const clean = {};
    REGION_IDS.forEach(function (id) {
      clean[id] = { name: DEFAULT_HABITS[id], on: false, loggedAt: "" };
    });
    return clean;
  }

  function cleanHabits(parsed) {
    const clean = emptyHabits();
    if (!parsed || typeof parsed !== "object") {
      return clean;
    }
    REGION_IDS.forEach(function (id) {
      const value = parsed[id];
      if (typeof value === "boolean") {
        clean[id].on = value;
        return;
      }
      if (!value || typeof value !== "object") {
        return;
      }
      if (typeof value.name === "string" && value.name.trim()) {
        clean[id].name = value.name.trim().slice(0, 40);
      }
      clean[id].on = Boolean(value.on);
      clean[id].loggedAt = typeof value.loggedAt === "string" ? value.loggedAt : "";
    });
    return clean;
  }

  function loadHabits() {
    try {
      return cleanHabits(JSON.parse(localStorage.getItem(HABIT_KEY) || "null"));
    } catch (error) {
      return emptyHabits();
    }
  }

  function saveHabits() {
    localStorage.setItem(HABIT_KEY, JSON.stringify(habits));
    refreshButtons();
    syncHabitForm();
  }

  function neighbors(regionId) {
    return LINKS.filter(function (link) {
      return link.a === regionId || link.b === regionId;
    }).map(function (link) {
      return link.a === regionId ? link.b : link.a;
    });
  }

  function linkText(a, b) {
    const link = LINKS.find(function (item) {
      return (item.a === a && item.b === b) || (item.a === b && item.b === a);
    });
    return link ? link.text : "";
  }

  function regionPower(regionId) {
    let power = notes[regionId].length * 0.45 + (habits[regionId].on ? 1.2 : 0);
    neighbors(regionId).forEach(function (other) {
      power += notes[other].length * 0.12 + (habits[other].on ? 0.4 : 0);
    });
    return power;
  }

  function loadEcho() {
    try {
      const parsed = JSON.parse(localStorage.getItem(ECHO_KEY) || "null");
      if (!parsed || typeof parsed.message !== "string") {
        return null;
      }
      return {
        message: parsed.message.slice(0, 280),
        affected: Array.isArray(parsed.affected) ? parsed.affected : [],
      };
    } catch (error) {
      return null;
    }
  }

  function saveEcho(next) {
    echo = next;
    if (echo) {
      localStorage.setItem(ECHO_KEY, JSON.stringify(echo));
    } else {
      localStorage.removeItem(ECHO_KEY);
    }
    renderEcho();
  }

  function renderEcho() {
    if (!echo) {
      echoEl.hidden = true;
      echoEl.textContent = "";
      regionButtons.forEach(function (button) {
        button.classList.remove("is-lifted");
      });
      return;
    }
    echoEl.hidden = false;
    echoEl.textContent = echo.message;
    regionButtons.forEach(function (button) {
      const id = button.getAttribute("data-region");
      button.classList.toggle("is-lifted", echo.affected.indexOf(id) !== -1);
    });
  }

  function refreshButtons() {
    regionButtons.forEach(function (button) {
      const id = button.getAttribute("data-region");
      let meta = button.querySelector(".meta");
      if (!meta) {
        meta = document.createElement("span");
        meta.className = "meta";
        button.appendChild(meta);
      }
      const power = regionPower(id);
      const lift = power >= 1.2 ? "strong" : power > 0.05 ? "up" : "steady";
      meta.textContent = habits[id].on ? habits[id].name : lift;
    });
  }

  function recordChange(regionId, kind, turningOn) {
    const affected = neighbors(regionId);
    const names = affected
      .map(function (id) {
        return regions[id].name;
      })
      .join(", ");
    const reasons = affected
      .map(function (other) {
        return linkText(regionId, other);
      })
      .join(" ");
    let lead = "";
    if (kind === "habit") {
      lead = turningOn
        ? "After logging " + habits[regionId].name + " in " + regions[regionId].name + ", "
        : "After clearing " + habits[regionId].name + " in " + regions[regionId].name + ", ";
    } else if (kind === "habit-name") {
      lead = "After changing the " + regions[regionId].name + " habit, ";
    } else if (kind === "note-add") {
      lead = "After a " + regions[regionId].name + " note, ";
    } else if (kind === "note-edit") {
      lead = "After changing a " + regions[regionId].name + " note, ";
    } else {
      lead = "After removing a " + regions[regionId].name + " note, ";
    }
    const verb =
      (kind === "habit" && !turningOn) || kind === "note-delete"
        ? " eased too. "
        : " updated too. ";
    saveEcho({
      message: lead + names + verb + reasons,
      affected: affected,
    });
    pulseIds = [regionId].concat(affected);
    pulseUntil = Date.now() + 1600;
    refreshButtons();
  }

  function fold(x, y, z) {
    const gyri =
      0.028 * Math.sin(7.2 * z + 4.4 * y) * Math.cos(5.6 * x + 1.2) +
      0.02 * Math.sin(11.5 * y - 6.2 * z + 2.4 * x) +
      0.014 * Math.cos(15.5 * z + 8.5 * x) +
      0.01 * Math.sin(19 * y + 12 * z);
    const fissure = Math.exp(-(x * x) / 0.008) * Math.max(0, 0.2 + y) * 0.14;
    return gyri - fissure;
  }

  function brainPoint(theta, phi) {
    let x = Math.sin(phi) * Math.cos(theta);
    let y = Math.cos(phi);
    let z = Math.sin(phi) * Math.sin(theta);

    x *= 0.7;
    y *= 0.58;
    z *= 0.92;

    if (z > 0.2) {
      const front = (z - 0.2) / 0.75;
      x *= 1 - front * 0.16;
      y *= 1 - front * 0.06;
    }
    if (z < -0.35) {
      y *= 0.96;
      x *= 0.98;
    }
    if (y < 0) {
      y *= 0.9;
    }

    const temporal =
      Math.exp(-((y + 0.16) * (y + 0.16)) / 0.045) *
      Math.exp(-((z - 0.02) * (z - 0.02)) / 0.16);
    y -= temporal * 0.1;
    x += Math.sign(x || 1) * temporal * 0.05;

    const bump = fold(x, y, z);
    const len = Math.hypot(x, y, z) || 1;
    x += (x / len) * bump;
    y += (y / len) * bump;
    z += (z / len) * bump;

    return { x: x, y: y + 0.12, z: z, fold: bump };
  }

  function addSphere(faces, center, radius, squash, segs, kind) {
    const rings = segs;
    const slices = segs * 2;
    for (let i = 0; i < rings; i += 1) {
      const phi0 = (i / rings) * Math.PI;
      const phi1 = ((i + 1) / rings) * Math.PI;
      for (let j = 0; j < slices; j += 1) {
        const th0 = (j / slices) * Math.PI * 2;
        const th1 = ((j + 1) / slices) * Math.PI * 2;
        const pts = [
          spherePoint(center, radius, squash, th0, phi0, kind),
          spherePoint(center, radius, squash, th1, phi0, kind),
          spherePoint(center, radius, squash, th1, phi1, kind),
          spherePoint(center, radius, squash, th0, phi1, kind),
        ];
        faces.push({ pts: [pts[0], pts[1], pts[2]], kind: kind });
        faces.push({ pts: [pts[0], pts[2], pts[3]], kind: kind });
      }
    }
  }

  function spherePoint(center, radius, squash, theta, phi, kind) {
    let x = Math.sin(phi) * Math.cos(theta);
    let y = Math.cos(phi);
    let z = Math.sin(phi) * Math.sin(theta);
    let ridge = 0;
    if (kind === "cerebellum") {
      ridge = 0.045 * Math.sin(y * 28);
      x += x * ridge;
      z += z * ridge;
    }
    return {
      x: center.x + x * radius * squash.x,
      y: center.y + y * radius * squash.y,
      z: center.z + z * radius * squash.z,
      fold: ridge,
    };
  }

  function buildBrainMesh() {
    const faces = [];
    const rings = 32;
    const slices = 44;
    for (let i = 0; i < rings; i += 1) {
      const phi0 = (i / rings) * Math.PI;
      const phi1 = ((i + 1) / rings) * Math.PI;
      for (let j = 0; j < slices; j += 1) {
        const th0 = (j / slices) * Math.PI * 2;
        const th1 = ((j + 1) / slices) * Math.PI * 2;
        const a = brainPoint(th0, phi0);
        const b = brainPoint(th1, phi0);
        const c = brainPoint(th1, phi1);
        const d = brainPoint(th0, phi1);
        faces.push({ pts: [a, b, c], kind: "cortex" });
        faces.push({ pts: [a, c, d], kind: "cortex" });
      }
    }

    addSphere(
      faces,
      { x: 0, y: -0.34, z: -0.62 },
      0.28,
      { x: 1.15, y: 0.62, z: 0.78 },
      16,
      "cerebellum"
    );

    for (let i = 0; i < 10; i += 1) {
      const y0 = -0.46 - i * 0.055;
      const y1 = y0 - 0.055;
      const r0 = 0.075 - i * 0.002;
      const r1 = 0.07 - i * 0.002;
      for (let j = 0; j < 12; j += 1) {
        const t0 = (j / 12) * Math.PI * 2;
        const t1 = ((j + 1) / 12) * Math.PI * 2;
        const point = function (t, y, r) {
          return {
            x: Math.cos(t) * r,
            y: y,
            z: -0.2 + Math.sin(t) * r * 0.72,
            fold: 0,
          };
        };
        faces.push({
          pts: [point(t0, y0, r0), point(t1, y0, r0), point(t1, y1, r1)],
          kind: "stem",
        });
        faces.push({
          pts: [point(t0, y0, r0), point(t1, y1, r1), point(t0, y1, r1)],
          kind: "stem",
        });
      }
    }

    return faces;
  }

  function nearestRegion(point) {
    let best = "school";
    let bestD = Infinity;
    REGION_IDS.forEach(function (id) {
      const a = regions[id].anchor;
      const d =
        (point.x - a.x) * (point.x - a.x) +
        (point.y - a.y) * (point.y - a.y) +
        (point.z - a.z) * (point.z - a.z);
      if (d < bestD) {
        bestD = d;
        best = id;
      }
    });
    return best;
  }

  function centroid(pts) {
    return {
      x: (pts[0].x + pts[1].x + pts[2].x) / 3,
      y: (pts[0].y + pts[1].y + pts[2].y) / 3,
      z: (pts[0].z + pts[1].z + pts[2].z) / 3,
      fold: ((pts[0].fold || 0) + (pts[1].fold || 0) + (pts[2].fold || 0)) / 3,
    };
  }

  function rotate(point) {
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    const x1 = point.x * cy + point.z * sy;
    const z1 = -point.x * sy + point.z * cy;
    const y2 = point.y * cp - z1 * sp;
    const z2 = point.y * sp + z1 * cp;
    return { x: x1, y: y2, z: z2, fold: point.fold };
  }

  function normalOf(pts) {
    const ax = pts[1].x - pts[0].x;
    const ay = pts[1].y - pts[0].y;
    const az = pts[1].z - pts[0].z;
    const bx = pts[2].x - pts[0].x;
    const by = pts[2].y - pts[0].y;
    const bz = pts[2].z - pts[0].z;
    const nx = ay * bz - az * by;
    const ny = az * bx - ax * bz;
    const nz = ax * by - ay * bx;
    const len = Math.hypot(nx, ny, nz) || 1;
    return { x: nx / len, y: ny / len, z: nz / len };
  }

  function resize() {
    const stage = canvas.parentElement;
    const rect = stage.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.style.width = rect.width + "px";
    canvas.style.height = rect.height + "px";
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function project(point, width, height) {
    const depth = 2.7 - point.z * zoom;
    const scale = (Math.min(width, height) * 0.78 * zoom) / depth;
    return {
      x: width / 2 + point.x * scale,
      y: height / 2 - point.y * scale + height * 0.02,
      z: point.z,
      scale: scale,
    };
  }

  function faceColor(face) {
    const n = rotate(normalOf(face.pts));
    const ndot = Math.max(0.08, n.x * -0.42 + n.y * 0.58 + n.z * 0.68);
    const rim = Math.max(0, n.x * 0.55 + n.z * 0.2);
    let base = [118, 108, 96];
    if (face.kind === "cerebellum") {
      base = [104, 96, 86];
    } else if (face.kind === "stem") {
      base = [86, 80, 72];
    }
    const c = centroid(face.pts);
    const groove = Math.max(0, 0.012 - (c.fold || 0));
    const shadeGroove = 1 - Math.min(0.42, groove * 8);
    const regionId = face.kind === "cortex" ? nearestRegion(c) : null;
    let rgb = base.slice();
    if (regionId) {
      const region = regions[regionId];
      const anchor = region.anchor;
      const dist = Math.hypot(c.x - anchor.x, c.y - anchor.y, c.z - anchor.z);
      const influence = Math.max(0, 1 - dist / 0.62);
      const lit = !activeRegion || activeRegion === regionId;
      const pulsing = Date.now() < pulseUntil && pulseIds.indexOf(regionId) !== -1;
      const mix = lit
        ? influence * (activeRegion ? 0.55 : 0.18 + (habits[regionId].on ? 0.16 : 0) + (pulsing ? 0.18 : 0))
        : influence * 0.06;
      rgb = [
        base[0] * (1 - mix) + region.rgb[0] * mix,
        base[1] * (1 - mix) + region.rgb[1] * mix,
        base[2] * (1 - mix) + region.rgb[2] * mix,
      ];
    }
    const shade = (0.34 + ndot * 0.7) * shadeGroove;
    const warm = rim * 28;
    return (
      "rgb(" +
      Math.round(Math.min(255, rgb[0] * shade + warm)) +
      "," +
      Math.round(Math.min(255, rgb[1] * shade + warm * 0.72)) +
      "," +
      Math.round(Math.min(255, rgb[2] * shade + warm * 0.4)) +
      ")"
    );
  }

  function draw() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    ctx.clearRect(0, 0, width, height);

    const drawn = mesh.map(function (face) {
      const pts = face.pts.map(rotate);
      return {
        face: face,
        pts: pts,
        depth: (pts[0].z + pts[1].z + pts[2].z) / 3,
      };
    });
    drawn.sort(function (a, b) {
      return a.depth - b.depth;
    });

    drawn.forEach(function (item) {
      const n = normalOf(item.pts);
      if (n.z < -0.02) {
        return;
      }
      const a = project(item.pts[0], width, height);
      const b = project(item.pts[1], width, height);
      const c = project(item.pts[2], width, height);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.lineTo(c.x, c.y);
      ctx.closePath();
      ctx.fillStyle = faceColor(item.face);
      ctx.fill();
    });

    drawLinks(width, height);

    projectedAnchors = {};
    REGION_IDS.forEach(function (id) {
      const rotated = rotate(regions[id].anchor);
      const screen = project(rotated, width, height);
      projectedAnchors[id] = {
        x: screen.x,
        y: screen.y,
        z: rotated.z,
        front: rotated.z > -0.02,
      };
      if (!projectedAnchors[id].front || height < 120) {
        return;
      }
      ctx.beginPath();
      ctx.fillStyle = activeRegion === id ? "#e7e1d6" : "rgba(231, 225, 214, 0.72)";
      ctx.font = "500 11px Helvetica, Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(regions[id].name, screen.x, screen.y - 8);
    });
  }

  function drawLinks(width, height) {
    LINKS.forEach(function (link) {
      const from = rotate(regions[link.a].anchor);
      const to = rotate(regions[link.b].anchor);
      if (from.z < -0.15 && to.z < -0.15) {
        return;
      }
      const start = project(from, width, height);
      const end = project(to, width, height);
      const active =
        !activeRegion || activeRegion === link.a || activeRegion === link.b;
      const pulsing =
        Date.now() < pulseUntil &&
        (pulseIds.indexOf(link.a) !== -1 || pulseIds.indexOf(link.b) !== -1);
      ctx.beginPath();
      ctx.moveTo(start.x, start.y);
      ctx.lineTo(end.x, end.y);
      ctx.strokeStyle = active
        ? "rgba(196, 165, 116," + (pulsing ? 0.7 : 0.32) + ")"
        : "rgba(196, 165, 116, 0.1)";
      ctx.lineWidth = pulsing ? 1.4 : 1;
      ctx.stroke();
    });
  }

  function renderLinks() {
    linkList.innerHTML = "";
    if (!activeRegion) {
      return;
    }
    LINKS.filter(function (link) {
      return link.a === activeRegion || link.b === activeRegion;
    }).forEach(function (link) {
      const other = link.a === activeRegion ? link.b : link.a;
      const item = document.createElement("li");
      item.className = "link-item";
      item.textContent = regions[other].name + ": " + link.text;
      linkList.appendChild(item);
    });
  }

  function tick() {
    if (idleSpin && !dragging) {
      yaw += 0.0024;
    }
    draw();
    requestAnimationFrame(tick);
  }

  function hitRegion(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    let best = null;
    let bestD = 42;
    REGION_IDS.forEach(function (id) {
      const anchor = projectedAnchors[id];
      if (!anchor || !anchor.front) {
        return;
      }
      const d = Math.hypot(anchor.x - x, anchor.y - y);
      if (d < bestD) {
        bestD = d;
        best = id;
      }
    });
    return best;
  }

  function formatTime(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return "";
    }
    return date.toLocaleString();
  }

  function syncHabitForm() {
    if (!activeRegion) {
      return;
    }
    const habit = habits[activeRegion];
    if (document.activeElement !== habitName) {
      habitName.value = habit.name;
    }
    habitLog.textContent = habit.on ? "Clear log" : "Log habit";
    habitState.textContent = habit.on
      ? "Logged" + (habit.loggedAt ? " · " + formatTime(habit.loggedAt) : "")
      : "Not logged";
  }

  function resetNoteForm() {
    editingId = null;
    noteInput.value = "";
    noteSave.textContent = "Save note";
    noteCancel.hidden = true;
  }

  function renderNotes() {
    noteList.innerHTML = "";
    if (!activeRegion) {
      return;
    }
    const list = notes[activeRegion];
    if (list.length === 0) {
      const empty = document.createElement("li");
      empty.className = "note-item";
      empty.textContent = "No notes yet.";
      noteList.appendChild(empty);
      return;
    }
    list
      .slice()
      .reverse()
      .forEach(function (item) {
        const li = document.createElement("li");
        li.className = "note-item";
        const text = document.createElement("p");
        text.className = "note-text";
        text.textContent = item.text;
        const meta = document.createElement("div");
        meta.className = "note-meta";
        const time = document.createElement("span");
        time.textContent = formatTime(item.updatedAt || item.createdAt);
        const actions = document.createElement("div");
        actions.className = "note-actions";
        const edit = document.createElement("button");
        edit.type = "button";
        edit.className = "note-edit-btn";
        edit.textContent = "Change";
        edit.addEventListener("click", function () {
          editingId = item.id;
          noteInput.value = item.text;
          noteSave.textContent = "Update note";
          noteCancel.hidden = false;
          noteInput.focus();
        });
        const del = document.createElement("button");
        del.type = "button";
        del.className = "note-delete";
        del.textContent = "Delete";
        del.addEventListener("click", function () {
          notes[activeRegion] = notes[activeRegion].filter(function (note) {
            return note.id !== item.id;
          });
          if (editingId === item.id) {
            resetNoteForm();
          }
          saveNotes();
          renderNotes();
          recordChange(activeRegion, "note-delete", false);
        });
        actions.appendChild(edit);
        actions.appendChild(del);
        meta.appendChild(time);
        meta.appendChild(actions);
        li.appendChild(text);
        li.appendChild(meta);
        noteList.appendChild(li);
      });
  }

  function showPanel(regionId) {
    const region = regions[regionId];
    activeRegion = regionId;
    idleSpin = false;
    app.classList.add("is-open");
    panel.hidden = false;
    panelActions.hidden = false;
    panelKicker.textContent = region.kicker;
    panelTitle.textContent = region.name;
    if (region.extra) {
      panelExtra.hidden = false;
      panelExtra.textContent = region.extra;
    } else {
      panelExtra.hidden = true;
      panelExtra.textContent = "";
    }
    hint.textContent = region.name + " is open. Drag to rotate.";
    renderLinks();
    regionButtons.forEach(function (button) {
      button.classList.toggle(
        "is-active",
        button.getAttribute("data-region") === regionId
      );
    });
    resetNoteForm();
    syncHabitForm();
    renderNotes();
    panel.scrollTop = 0;
    resize();
  }

  function clearPanel() {
    activeRegion = null;
    idleSpin = !reduceMotion;
    app.classList.remove("is-open");
    panel.hidden = true;
    panelActions.hidden = true;
    hint.textContent = "Drag to rotate. Open a region to type.";
    regionButtons.forEach(function (button) {
      button.classList.remove("is-active");
    });
    resetNoteForm();
    resize();
  }

  function setStatus(message) {
    toolStatus.hidden = !message;
    toolStatus.textContent = message || "";
  }

  function exportData() {
    return {
      app: "life-map",
      version: 2,
      savedAt: new Date().toISOString(),
      notes: notes,
      habits: habits,
      echo: echo,
    };
  }

  function downloadJson() {
    const blob = new Blob([JSON.stringify(exportData(), null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "life-map.json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setStatus("Saved a JSON file of notes and habits.");
  }

  function applyLoaded(parsed) {
    if (!parsed || typeof parsed !== "object") {
      throw new Error("That file is not a life map.");
    }
    const nextNotes = parsed.notes ? cleanNotes(parsed.notes) : null;
    const nextHabits = parsed.habits ? cleanHabits(parsed.habits) : null;
    if (!nextNotes && !nextHabits) {
      throw new Error("That file has no notes or habits.");
    }
    if (nextNotes) {
      notes = nextNotes;
      saveNotes();
    }
    if (nextHabits) {
      habits = nextHabits;
      localStorage.setItem(HABIT_KEY, JSON.stringify(habits));
    }
    if (parsed.echo && typeof parsed.echo.message === "string") {
      saveEcho({
        message: parsed.echo.message.slice(0, 280),
        affected: Array.isArray(parsed.echo.affected) ? parsed.echo.affected : [],
      });
    }
    refreshButtons();
    if (activeRegion) {
      syncHabitForm();
      renderNotes();
    }
    setStatus("Loaded notes and habits from the file.");
  }

  function bindPointer() {
    canvas.addEventListener("pointerdown", function (event) {
      canvas.setPointerCapture(event.pointerId);
      dragging = true;
      dragMoved = false;
      lastX = event.clientX;
      lastY = event.clientY;
      idleSpin = false;
    });

    canvas.addEventListener("pointermove", function (event) {
      if (!dragging) {
        return;
      }
      const dx = event.clientX - lastX;
      const dy = event.clientY - lastY;
      if (Math.hypot(dx, dy) > 5) {
        dragMoved = true;
      }
      yaw += dx * 0.01;
      pitch += dy * 0.01;
      pitch = Math.max(-1.1, Math.min(1.1, pitch));
      lastX = event.clientX;
      lastY = event.clientY;
    });

    function endPointer(event) {
      if (!dragging) {
        return;
      }
      dragging = false;
      if (!dragMoved) {
        const regionId = hitRegion(event.clientX, event.clientY);
        if (regionId) {
          showPanel(regionId);
          return;
        }
      }
      if (!activeRegion) {
        idleSpin = !reduceMotion;
      }
    }

    canvas.addEventListener("pointerup", endPointer);
    canvas.addEventListener("pointercancel", function () {
      dragging = false;
    });

    canvas.addEventListener(
      "wheel",
      function (event) {
        event.preventDefault();
        zoom = Math.max(0.72, Math.min(1.55, zoom + (event.deltaY > 0 ? -0.06 : 0.06)));
      },
      { passive: false }
    );

    canvas.addEventListener(
      "touchstart",
      function (event) {
        if (event.touches.length === 2) {
          pinchStart = Math.hypot(
            event.touches[0].clientX - event.touches[1].clientX,
            event.touches[0].clientY - event.touches[1].clientY
          );
          zoomStart = zoom;
        }
      },
      { passive: true }
    );

    canvas.addEventListener(
      "touchmove",
      function (event) {
        if (event.touches.length === 2 && pinchStart) {
          const dist = Math.hypot(
            event.touches[0].clientX - event.touches[1].clientX,
            event.touches[0].clientY - event.touches[1].clientY
          );
          zoom = Math.max(0.72, Math.min(1.55, zoomStart * (dist / pinchStart)));
        }
      },
      { passive: true }
    );
  }

  regionButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      showPanel(button.getAttribute("data-region"));
    });
  });

  closeBtn.addEventListener("click", clearPanel);
  noteCancel.addEventListener("click", resetNoteForm);
  saveJson.addEventListener("click", downloadJson);

  loadJson.addEventListener("change", function () {
    const file = loadJson.files && loadJson.files[0];
    loadJson.value = "";
    if (!file) {
      return;
    }
    const reader = new FileReader();
    reader.onload = function () {
      try {
        applyLoaded(JSON.parse(String(reader.result || "")));
      } catch (error) {
        setStatus(error && error.message ? error.message : "Could not load that file.");
      }
    };
    reader.onerror = function () {
      setStatus("Could not read that file.");
    };
    reader.readAsText(file);
  });

  habitForm.addEventListener("submit", function (event) {
    event.preventDefault();
    if (!activeRegion) {
      return;
    }
    const name = habitName.value.trim().slice(0, 40);
    if (!name) {
      habitName.focus();
      return;
    }
    const changed = habits[activeRegion].name !== name;
    habits[activeRegion].name = name;
    saveHabits();
    if (changed) {
      recordChange(activeRegion, "habit-name", true);
    }
  });

  habitLog.addEventListener("click", function () {
    if (!activeRegion) {
      return;
    }
    const name = habitName.value.trim().slice(0, 40);
    if (name) {
      habits[activeRegion].name = name;
    }
    habits[activeRegion].on = !habits[activeRegion].on;
    habits[activeRegion].loggedAt = habits[activeRegion].on
      ? new Date().toISOString()
      : "";
    saveHabits();
    recordChange(activeRegion, "habit", habits[activeRegion].on);
  });

  noteForm.addEventListener("submit", function (event) {
    event.preventDefault();
    if (!activeRegion) {
      return;
    }
    const text = noteInput.value.trim();
    if (!text) {
      return;
    }
    if (editingId) {
      notes[activeRegion] = notes[activeRegion].map(function (note) {
        if (note.id !== editingId) {
          return note;
        }
        return {
          id: note.id,
          text: text.slice(0, 800),
          createdAt: note.createdAt,
          updatedAt: new Date().toISOString(),
        };
      });
      saveNotes();
      resetNoteForm();
      renderNotes();
      recordChange(activeRegion, "note-edit", true);
      return;
    }
    notes[activeRegion].push({
      id: String(Date.now()) + "-" + Math.random().toString(16).slice(2),
      text: text.slice(0, 800),
      createdAt: new Date().toISOString(),
      updatedAt: "",
    });
    resetNoteForm();
    saveNotes();
    renderNotes();
    recordChange(activeRegion, "note-add", true);
    const newest = noteList.querySelector(".note-item");
    if (newest) {
      newest.scrollIntoView({ block: "nearest" });
    }
  });

  window.addEventListener("resize", resize);

  refreshButtons();
  renderEcho();
  bindPointer();
  resize();
  tick();
})();
