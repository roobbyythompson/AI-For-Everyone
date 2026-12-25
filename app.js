(function () {
  const STORAGE_KEY = "lifeMap.notes.v1";
  const HABIT_KEY = "lifeMap.habits.v1";
  const ECHO_KEY = "lifeMap.echo.v1";
  const REGION_IDS = ["school", "money", "health", "plans"];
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
      color: "#5eead4",
      rgb: [94, 234, 212],
      kicker: "Learning",
      body: "This region is for classes, practice, and finished school work. It is a place to keep progress in view and decide what to study next.",
      extra:
        "First Model Lab is a finished course project: a step-by-step lab for looking at data, cleaning it, picking clues, teaching a model, and testing one day.",
      anchor: { x: -0.42, y: 0.34, z: 0.62 },
    },
    money: {
      name: "Money",
      color: "#fbbf24",
      rgb: [251, 191, 36],
      kicker: "Choices",
      body: "This region is for everyday money choices: planning, tracking, and deciding what comes next.",
      extra: "",
      anchor: { x: 0.42, y: 0.34, z: 0.62 },
    },
    health: {
      name: "Health",
      color: "#fb7185",
      rgb: [251, 113, 133],
      kicker: "Wellbeing",
      body: "This region is for sleep, movement, food, and rest. It is a reminder to notice the small routines that help you feel well.",
      extra: "",
      anchor: { x: -0.5, y: -0.08, z: 0.18 },
    },
    plans: {
      name: "Plans",
      color: "#c4b5fd",
      rgb: [196, 181, 253],
      kicker: "Next steps",
      body: "This region is for goals, ideas, and the next small action. Use it to hold what you want to do later and turn one piece into a plan.",
      extra: "",
      anchor: { x: 0.5, y: -0.08, z: 0.18 },
    },
  };

  const canvas = document.getElementById("brain");
  const ctx = canvas.getContext("2d");
  const app = document.querySelector(".app");
  const panel = document.getElementById("panel");
  const panelTitle = document.getElementById("panel-title");
  const panelKicker = document.getElementById("panel-kicker");
  const panelBody = document.getElementById("panel-body");
  const panelExtra = document.getElementById("panel-extra");
  const hint = document.getElementById("hint");
  const savedCount = document.getElementById("saved-count");
  const echoEl = document.getElementById("echo");
  const closeBtn = document.getElementById("panel-close");
  const panelActions = document.getElementById("panel-actions");
  const noteForm = document.getElementById("note-form");
  const noteInput = document.getElementById("note-input");
  const noteList = document.getElementById("note-list");
  const linkList = document.getElementById("link-list");
  const regionButtons = Array.from(document.querySelectorAll(".region-btn"));
  const habitButtons = Array.from(document.querySelectorAll(".habit-btn"));

  const mesh = buildBrainMesh();
  const nodes = buildNodes(mesh);

  let yaw = 0.55;
  let pitch = -0.18;
  let zoom = 1;
  let activeRegion = null;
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

  function loadNotes() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return emptyNotes();
      }
      const parsed = JSON.parse(raw);
      const clean = emptyNotes();
      REGION_IDS.forEach(function (id) {
        const list = Array.isArray(parsed[id]) ? parsed[id] : [];
        clean[id] = list
          .filter(function (item) {
            return item && typeof item.text === "string" && item.text.trim();
          })
          .map(function (item) {
            return {
              id: String(item.id || Date.now()),
              text: String(item.text).slice(0, 800),
              createdAt: String(item.createdAt || ""),
            };
          });
      });
      return clean;
    } catch (error) {
      return emptyNotes();
    }
  }

  function saveNotes() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
    updateSavedCount();
  }

  function totalNotes() {
    return REGION_IDS.reduce(function (sum, id) {
      return sum + notes[id].length;
    }, 0);
  }

  function updateSavedCount() {
    const count = totalNotes();
    savedCount.textContent =
      count === 1
        ? "1 note saved on this device"
        : count + " notes saved on this device";
  }

  function emptyHabits() {
    return { school: false, money: false, health: false, plans: false };
  }

  function loadHabits() {
    try {
      const raw = localStorage.getItem(HABIT_KEY);
      if (!raw) {
        return emptyHabits();
      }
      const parsed = JSON.parse(raw);
      const clean = emptyHabits();
      REGION_IDS.forEach(function (id) {
        clean[id] = Boolean(parsed[id]);
      });
      return clean;
    } catch (error) {
      return emptyHabits();
    }
  }

  function saveHabits() {
    localStorage.setItem(HABIT_KEY, JSON.stringify(habits));
    syncHabitButtons();
  }

  function syncHabitButtons() {
    habitButtons.forEach(function (button) {
      const id = button.getAttribute("data-habit");
      button.setAttribute("aria-pressed", habits[id] ? "true" : "false");
    });
  }

  function habitBoost(regionId) {
    return habits[regionId] ? 1 : 0;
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
      return (
        (item.a === a && item.b === b) || (item.a === b && item.b === a)
      );
    });
    return link ? link.text : "";
  }

  function regionPower(regionId) {
    let power = notes[regionId].length * 0.45 + (habits[regionId] ? 1.2 : 0);
    neighbors(regionId).forEach(function (other) {
      power += notes[other].length * 0.12 + (habits[other] ? 0.4 : 0);
    });
    return power;
  }

  function loadEcho() {
    try {
      const raw = localStorage.getItem(ECHO_KEY);
      if (!raw) {
        return null;
      }
      const parsed = JSON.parse(raw);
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
      button.classList.toggle(
        "is-lifted",
        echo.affected.indexOf(id) !== -1
      );
    });
  }

  function refreshButtons() {
    regionButtons.forEach(function (button) {
      const id = button.getAttribute("data-region");
      let lift = button.querySelector(".lift");
      if (!lift) {
        lift = document.createElement("span");
        lift.className = "lift";
        button.appendChild(lift);
      }
      const power = regionPower(id);
      lift.textContent =
        power >= 1.2 ? "strong" : power > 0.05 ? "up" : "steady";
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
        ? "After turning on " + regions[regionId].name + ", "
        : "After turning off " + regions[regionId].name + ", ";
    } else if (kind === "note-add") {
      lead = "After a " + regions[regionId].name + " note, ";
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
    return (
      0.045 * Math.sin(7.5 * x + 4.2 * y) * Math.cos(6.4 * z) +
      0.03 * Math.sin(11 * z + 5 * y) +
      0.02 * Math.cos(9 * x - 8 * z)
    );
  }

  function brainPoint(theta, phi, side) {
    let x = Math.sin(phi) * Math.cos(theta);
    let y = Math.cos(phi);
    let z = Math.sin(phi) * Math.sin(theta);

    x = x * 0.62 + side * 0.34;
    y *= 0.78;
    z *= 1.08;

    if (y < -0.15) {
      y *= 0.92;
      z *= 0.96;
    }

    const groove = Math.exp(-((x) * (x)) / 0.012);
    x += side * groove * 0.05;

    const bump = fold(x, y, z);
    const len = Math.hypot(x, y, z) || 1;
    x += (x / len) * bump;
    y += (y / len) * bump;
    z += (z / len) * bump;
    return { x: x, y: y + 0.08, z: z };
  }

  function addSphere(faces, center, radius, squash, segs) {
    const rings = segs;
    const slices = segs * 2;
    for (let i = 0; i < rings; i += 1) {
      const phi0 = (i / rings) * Math.PI;
      const phi1 = ((i + 1) / rings) * Math.PI;
      for (let j = 0; j < slices; j += 1) {
        const th0 = (j / slices) * Math.PI * 2;
        const th1 = ((j + 1) / slices) * Math.PI * 2;
        const pts = [
          spherePoint(center, radius, squash, th0, phi0),
          spherePoint(center, radius, squash, th1, phi0),
          spherePoint(center, radius, squash, th1, phi1),
          spherePoint(center, radius, squash, th0, phi1),
        ];
        faces.push({ pts: [pts[0], pts[1], pts[2]], kind: "cerebellum" });
        faces.push({ pts: [pts[0], pts[2], pts[3]], kind: "cerebellum" });
      }
    }
  }

  function spherePoint(center, radius, squash, theta, phi) {
    return {
      x: center.x + Math.sin(phi) * Math.cos(theta) * radius * squash.x,
      y: center.y + Math.cos(phi) * radius * squash.y,
      z: center.z + Math.sin(phi) * Math.sin(theta) * radius * squash.z,
    };
  }

  function buildBrainMesh() {
    const faces = [];
    const rings = 22;
    const slices = 28;
    [-1, 1].forEach(function (side) {
      for (let i = 0; i < rings; i += 1) {
        const phi0 = 0.18 + (i / rings) * (Math.PI - 0.42);
        const phi1 = 0.18 + ((i + 1) / rings) * (Math.PI - 0.42);
        for (let j = 0; j < slices; j += 1) {
          const span = Math.PI * 1.08;
          const start = side < 0 ? Math.PI * 0.46 : -Math.PI * 0.08;
          const th0 = start + (j / slices) * span;
          const th1 = start + ((j + 1) / slices) * span;
          const a = brainPoint(th0, phi0, side);
          const b = brainPoint(th1, phi0, side);
          const c = brainPoint(th1, phi1, side);
          const d = brainPoint(th0, phi1, side);
          faces.push({ pts: [a, b, c], kind: "cortex", side: side });
          faces.push({ pts: [a, c, d], kind: "cortex", side: side });
        }
      }
    });

    addSphere(
      faces,
      { x: 0, y: -0.42, z: -0.62 },
      0.34,
      { x: 1.15, y: 0.72, z: 0.9 },
      10
    );

    for (let i = 0; i < 8; i += 1) {
      const y0 = -0.52 - i * 0.07;
      const y1 = y0 - 0.07;
      const r0 = 0.09 - i * 0.004;
      const r1 = 0.085 - i * 0.004;
      for (let j = 0; j < 10; j += 1) {
        const t0 = (j / 10) * Math.PI * 2;
        const t1 = ((j + 1) / 10) * Math.PI * 2;
        const p = function (t, y, r) {
          return {
            x: Math.cos(t) * r,
            y: y,
            z: -0.18 + Math.sin(t) * r * 0.7,
          };
        };
        faces.push({
          pts: [p(t0, y0, r0), p(t1, y0, r0), p(t1, y1, r1)],
          kind: "stem",
        });
        faces.push({
          pts: [p(t0, y0, r0), p(t1, y1, r1), p(t0, y1, r1)],
          kind: "stem",
        });
      }
    }

    return faces;
  }

  function buildNodes(faces) {
    const points = [];
    faces.forEach(function (face, index) {
      if (face.kind !== "cortex" || index % 7 !== 0) {
        return;
      }
      const p = centroid(face.pts);
      points.push({
        x: p.x,
        y: p.y,
        z: p.z,
        region: nearestRegion(p),
      });
    });
    return points;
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
    return { x: x1, y: y2, z: z2 };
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
    const depth = 2.55 - point.z * zoom;
    const scale = (Math.min(width, height) * 0.72 * zoom) / depth;
    return {
      x: width / 2 + point.x * scale,
      y: height / 2 - point.y * scale,
      z: point.z,
      scale: scale,
    };
  }

  function faceColor(face, light) {
    const n = rotate(normalOf(face.pts));
    const ndot = Math.max(0.16, n.x * -0.35 + n.y * 0.62 + n.z * 0.7);
    let base = [78, 112, 156];
    if (face.kind === "cerebellum") {
      base = [92, 108, 148];
    } else if (face.kind === "stem") {
      base = [70, 92, 128];
    }
    const c = centroid(face.pts);
    const regionId = nearestRegion(c);
    const region = regions[regionId];
    const anchor = region.anchor;
    const dist = Math.hypot(c.x - anchor.x, c.y - anchor.y, c.z - anchor.z);
    const influence = Math.max(0, 1 - dist / 0.55);
    const lit = !activeRegion || activeRegion === regionId;
    const boost = habitBoost(regionId) + Math.min(1.2, regionPower(regionId) * 0.25);
    const pulsing = Date.now() < pulseUntil && pulseIds.indexOf(regionId) !== -1;
    const mix = lit
      ? influence * (activeRegion ? 0.82 : 0.42 + boost * 0.28 + (pulsing ? 0.2 : 0))
      : influence * 0.12;
    const rgb = [
      base[0] * (1 - mix) + region.rgb[0] * mix,
      base[1] * (1 - mix) + region.rgb[1] * mix,
      base[2] * (1 - mix) + region.rgb[2] * mix,
    ];
    const shade = 0.38 + ndot * 0.72;
    return (
      "rgb(" +
      Math.round(rgb[0] * shade) +
      "," +
      Math.round(rgb[1] * shade) +
      "," +
      Math.round(rgb[2] * shade) +
      ")"
    );
  }

  function draw() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    ctx.clearRect(0, 0, width, height);

    const glow = ctx.createRadialGradient(
      width / 2,
      height / 2,
      10,
      width / 2,
      height / 2,
      Math.min(width, height) * 0.48
    );
    glow.addColorStop(0, "rgba(96, 165, 250, 0.16)");
    glow.addColorStop(1, "rgba(7, 11, 20, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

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
      if (n.z < -0.08) {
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
      ctx.fillStyle = faceColor(item.face, n);
      ctx.fill();
    });

    drawLinks(width, height);

    const liveNodes = nodes
      .map(function (node) {
        const rotated = rotate(node);
        return {
          node: node,
          rotated: rotated,
          screen: project(rotated, width, height),
        };
      })
      .sort(function (a, b) {
        return a.rotated.z - b.rotated.z;
      });

    ctx.lineWidth = 1;
    for (let i = 0; i < liveNodes.length; i += 1) {
      const a = liveNodes[i];
      if (a.rotated.z < -0.05) {
        continue;
      }
      for (let j = i + 1; j < liveNodes.length; j += 1) {
        const b = liveNodes[j];
        if (b.rotated.z < -0.05) {
          continue;
        }
        const dx = a.node.x - b.node.x;
        const dy = a.node.y - b.node.y;
        const dz = a.node.z - b.node.z;
        if (dx * dx + dy * dy + dz * dz > 0.07) {
          continue;
        }
        const lit =
          !activeRegion ||
          a.node.region === activeRegion ||
          b.node.region === activeRegion;
        ctx.strokeStyle = lit
          ? "rgba(186, 214, 255, 0.28)"
          : "rgba(186, 214, 255, 0.08)";
        ctx.beginPath();
        ctx.moveTo(a.screen.x, a.screen.y);
        ctx.lineTo(b.screen.x, b.screen.y);
        ctx.stroke();
      }
    }

    liveNodes.forEach(function (item) {
      if (item.rotated.z < -0.02) {
        return;
      }
      const lit =
        !activeRegion ||
        item.node.region === activeRegion ||
        habits[item.node.region] ||
        regionPower(item.node.region) > 0.3;
      ctx.beginPath();
      ctx.fillStyle = lit ? regions[item.node.region].color : "#64748b";
      ctx.globalAlpha = lit ? 0.95 : 0.28;
      ctx.arc(
        item.screen.x,
        item.screen.y,
        Math.max(1.6, item.screen.scale * 0.018),
        0,
        Math.PI * 2
      );
      ctx.fill();
      ctx.globalAlpha = 1;
    });

    projectedAnchors = {};
    REGION_IDS.forEach(function (id) {
      const rotated = rotate(regions[id].anchor);
      const screen = project(rotated, width, height);
      projectedAnchors[id] = {
        x: screen.x,
        y: screen.y,
        z: rotated.z,
        front: rotated.z > -0.05,
      };
      if (!projectedAnchors[id].front) {
        return;
      }
      ctx.beginPath();
      ctx.fillStyle = regions[id].color;
      ctx.globalAlpha = activeRegion && activeRegion !== id ? 0.35 : 0.95;
      ctx.arc(
        screen.x,
        screen.y,
        habits[id] ? 11 : 8,
        0,
        Math.PI * 2
      );
      ctx.fill();
      ctx.globalAlpha = 1;
      if (height > 160) {
        ctx.fillStyle = "#e8eefc";
        ctx.font = "600 12px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(regions[id].name, screen.x, screen.y - 12);
      }
    });
  }

  function drawLinks(width, height) {
    LINKS.forEach(function (link) {
      const from = rotate(regions[link.a].anchor);
      const to = rotate(regions[link.b].anchor);
      const start = project(from, width, height);
      const end = project(to, width, height);
      const active =
        !activeRegion || activeRegion === link.a || activeRegion === link.b;
      const strength =
        (habits[link.a] ? 1 : 0) +
        (habits[link.b] ? 1 : 0) +
        Math.min(1, (regionPower(link.a) + regionPower(link.b)) * 0.15);
      const mid = {
        x: (start.x + end.x) / 2,
        y: (start.y + end.y) / 2 - 18 - strength * 8,
      };
      ctx.beginPath();
      ctx.moveTo(start.x, start.y);
      ctx.quadraticCurveTo(mid.x, mid.y, end.x, end.y);
      ctx.strokeStyle = active
        ? "rgba(226, 236, 255," + (0.28 + strength * 0.28) + ")"
        : "rgba(148, 176, 214, 0.12)";
      ctx.lineWidth = active ? 1.6 + strength * 1.4 : 1;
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
      const name = document.createElement("strong");
      name.textContent = regions[other].name;
      item.appendChild(name);
      item.appendChild(document.createTextNode(": " + link.text));
      linkList.appendChild(item);
    });
  }

  function tick() {
    if (idleSpin && !dragging) {
      yaw += 0.0035;
    }
    draw();
    requestAnimationFrame(tick);
  }

  function hitRegion(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    let best = null;
    let bestD = 34;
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

  function renderNotes() {
    noteList.innerHTML = "";
    if (!activeRegion) {
      return;
    }
    const list = notes[activeRegion];
    if (list.length === 0) {
      const empty = document.createElement("li");
      empty.className = "note-item";
      empty.textContent = "No notes yet for this region.";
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
        time.textContent = formatTime(item.createdAt);
        const del = document.createElement("button");
        del.type = "button";
        del.className = "note-delete";
        del.textContent = "Delete";
        del.addEventListener("click", function () {
          notes[activeRegion] = notes[activeRegion].filter(function (note) {
            return note.id !== item.id;
          });
          saveNotes();
          renderNotes();
          recordChange(activeRegion, "note-delete", false);
        });
        meta.appendChild(time);
        meta.appendChild(del);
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
    panelBody.textContent = region.body;
    if (region.extra) {
      panelExtra.hidden = false;
      panelExtra.textContent = region.extra;
    } else {
      panelExtra.hidden = true;
      panelExtra.textContent = "";
    }
    hint.textContent = region.name + " is lit. Drag to rotate.";
    renderLinks();
    regionButtons.forEach(function (button) {
      button.classList.toggle(
        "is-active",
        button.getAttribute("data-region") === regionId
      );
    });
    noteInput.value = "";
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
    hint.textContent = "Drag to rotate. Tap a glowing region.";
    regionButtons.forEach(function (button) {
      button.classList.remove("is-active");
    });
    resize();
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

  habitButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      const id = button.getAttribute("data-habit");
      habits[id] = !habits[id];
      saveHabits();
      recordChange(id, "habit", habits[id]);
      hint.textContent = habits[id]
        ? regions[id].name + " habit is on."
        : regions[id].name + " habit is off.";
    });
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
    notes[activeRegion].push({
      id: String(Date.now()) + "-" + Math.random().toString(16).slice(2),
      text: text.slice(0, 800),
      createdAt: new Date().toISOString(),
    });
    noteInput.value = "";
    saveNotes();
    renderNotes();
    recordChange(activeRegion, "note-add", true);
    const newest = noteList.querySelector(".note-item");
    if (newest) {
      newest.scrollIntoView({ block: "nearest" });
    }
  });

  window.addEventListener("resize", resize);

  updateSavedCount();
  syncHabitButtons();
  refreshButtons();
  renderEcho();
  bindPointer();
  resize();
  tick();
})();
