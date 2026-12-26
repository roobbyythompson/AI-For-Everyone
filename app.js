(function () {
  const STORAGE_KEY = "lifeMap.notes.v1";
  const HABIT_KEY = "lifeMap.habits.v1";
  const ECHO_KEY = "lifeMap.echo.v1";
  const GOAL_KEY = "lifeMap.goal.v1";
  const LAYOUT_KEY = "lifeMap.layout.v1";
  const CHECKIN_KEY = "lifeMap.checkins.v1";
  const PLAN_KEY = "lifeMap.plans.v1";
  const REGION_IDS = ["school", "money", "health", "plans"];
  const NOTE_NODE_CAP = 6;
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
      kicker: "Learning",
      extra: "",
      color: "#8fd4ff",
      rgb: "143, 212, 255",
      seed: { x: -210, y: -148 },
    },
    money: {
      name: "Money",
      kicker: "Choices",
      extra: "",
      color: "#ffd27a",
      rgb: "255, 210, 122",
      seed: { x: 210, y: -148 },
    },
    health: {
      name: "Health",
      kicker: "Wellbeing",
      extra: "",
      color: "#ff8fb3",
      rgb: "255, 143, 179",
      seed: { x: -210, y: 118 },
    },
    plans: {
      name: "Plans",
      kicker: "Next steps",
      extra: "",
      color: "#7dffd2",
      rgb: "125, 255, 210",
      seed: { x: 210, y: 118 },
    },
  };

  const canvas = document.getElementById("network");
  const ctx = canvas.getContext("2d");
  const field = document.getElementById("field");
  const fieldCtx = field.getContext("2d");
  const app = document.body;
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
  const noteDue = document.getElementById("note-due");
  const noteOverdueFilter = document.getElementById("note-overdue-filter");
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
  const goalForm = document.getElementById("goal-form");
  const goalInput = document.getElementById("goal-input");
  const checkinForm = document.getElementById("checkin-form");
  const checkinInput = document.getElementById("checkin-input");
  const checkinSave = document.getElementById("checkin-save");
  const checkinStatus = document.getElementById("checkin-status");
  const checkinLatest = document.getElementById("checkin-latest");
  const weekView = document.getElementById("week-view");
  const planForm = document.getElementById("plan-form");
  const planText = document.getElementById("plan-text");
  const planSave = document.getElementById("plan-save");
  const planChosen = document.getElementById("plan-chosen");
  const planDone = document.getElementById("plan-done");
  const pathActionStatus = document.getElementById("path-action-status");
  const pathActionHelp = document.getElementById("path-action-help");
  const openStepRegion = document.getElementById("open-step-region");
  const panelGoalHelp = document.getElementById("panel-goal-help");
  const planRegionButtons = Array.from(document.querySelectorAll(".plan-region"));
  const searchForm = document.getElementById("search-form");
  const searchInput = document.getElementById("search-input");
  const searchClear = document.getElementById("search-clear");
  const searchResults = document.getElementById("search-results");
  const circuitStatus = document.getElementById("circuit-status");
  const zoomIn = document.getElementById("zoom-in");
  const zoomOut = document.getElementById("zoom-out");
  const fitGraph = document.getElementById("fit-graph");

  let activeRegion = null;
  let focusNoteId = null;
  let editingId = null;
  let notes = loadNotes();
  let habits = loadHabits();
  let echo = loadEcho();
  let goal = loadGoal();
  let checkins = loadCheckins();
  let plans = loadPlans();
  let planRegion = "school";
  let checkinDay = localDateKey();
  let searchQuery = "";
  let searchNodeIds = [];
  let focusNodeId = null;
  let showOverdueOnly = false;
  let pulseUntil = 0;
  let pulseIds = [];
  let graphNodes = [];
  let graphLinks = [];
  let nodeById = {};
  let camera = { x: 0, y: 0, scale: 1 };
  let fitted = false;
  let fittedWithStyles = false;
  let viewHeld = false;
  let hoverId = null;
  let layout = loadLayout();
  const pointers = new Map();
  let gesture = null;
  let pinchStart = null;

  const stars = [];
  for (let i = 0; i < 90; i += 1) {
    const layer = i % 3;
    stars.push({
      x: Math.random(),
      y: Math.random(),
      r: layer === 0 ? 0.4 : layer === 1 ? 0.7 : 1.05,
      s: 0.012 + layer * 0.018,
      a: 0.12 + layer * 0.1,
      layer: layer,
    });
  }

  const MESH_RGB = ["143, 212, 255", "255, 210, 122", "255, 143, 179", "125, 255, 210", "180, 160, 255"];
  const meshNodes = [];
  const meshLinks = [];
  const meshPulses = [];
  const motes = [];
  const goalStreams = [];
  let viewShift = { x: 0, y: 0 };

  function meshRand(seed) {
    const value = Math.sin(seed * 127.1) * 43758.5453;
    return value - Math.floor(value);
  }

  function buildMesh() {
    meshNodes.length = 0;
    meshLinks.length = 0;
    meshPulses.length = 0;
    const layers = [
      { count: 36, depth: 0.14, spread: 2400 },
      { count: 28, depth: 0.42, spread: 1800 },
      { count: 22, depth: 0.78, spread: 1400 },
      { count: 12, depth: 1.05, spread: 980 },
    ];
    layers.forEach(function (layer, layerIndex) {
      for (let i = 0; i < layer.count; i += 1) {
        const seed = layerIndex * 1000 + i + 1;
        meshNodes.push({
          x: (meshRand(seed) - 0.5) * layer.spread * 0.42,
          y: (meshRand(seed + 17.3) - 0.5) * layer.spread * 0.42 * 0.78,
          spanX: layer.spread * 0.42,
          spanY: layer.spread * 0.42 * 0.78,
          z: layer.depth,
          r: 0.7 + meshRand(seed + 4.2) * (layer.depth > 0.6 ? 1.8 : 1.1),
          phase: meshRand(seed + 9.1) * Math.PI * 2,
          rgb: MESH_RGB[Math.floor(meshRand(seed + 2.4) * MESH_RGB.length)],
        });
      }
    });
    for (let i = 0; i < meshNodes.length; i += 1) {
      const origin = meshNodes[i];
      const nearest = [];
      for (let j = 0; j < meshNodes.length; j += 1) {
        if (i === j) {
          continue;
        }
        const other = meshNodes[j];
        if (Math.abs(origin.z - other.z) > 0.2) {
          continue;
        }
        const dist = Math.hypot(origin.x - other.x, origin.y - other.y);
        if (dist < 150) {
          nearest.push({ j: j, dist: dist });
        }
      }
      nearest.sort(function (a, b) {
        return a.dist - b.dist;
      });
      nearest.slice(0, 2).forEach(function (item) {
        if (i < item.j) {
          meshLinks.push({ a: i, b: item.j, bend: (meshRand(i * 13 + item.j) - 0.5) * 56 });
        }
      });
    }
    motes.length = 0;
    for (let i = 0; i < 36; i += 1) {
      motes.push({
        x: meshRand(i + 3.1),
        y: meshRand(i + 8.7),
        z: 0.2 + meshRand(i + 12.4) * 0.8,
        s: 0.08 + meshRand(i + 19.2) * 0.22,
        phase: meshRand(i + 27.5) * Math.PI * 2,
        rgb: MESH_RGB[i % MESH_RGB.length],
      });
    }
    goalStreams.length = 0;
    for (let i = 0; i < 28; i += 1) {
      goalStreams.push({
        angle: (i / 28) * Math.PI * 2,
        radius: 90 + meshRand(i + 60) * 220,
        speed: 0.00022 + meshRand(i + 90) * 0.00035,
        offset: meshRand(i + 140),
        rgb: MESH_RGB[i % MESH_RGB.length],
      });
    }
    for (let i = 0; i < Math.min(24, meshLinks.length); i += 1) {
      meshPulses.push({
        link: Math.floor(meshRand(i + 40) * meshLinks.length),
        speed: 0.00018 + meshRand(i + 80) * 0.00028,
        offset: meshRand(i + 120),
      });
    }
  }

  function wrapScreen(value, size, margin) {
    const span = size + margin * 2;
    let wrapped = (value + margin) % span;
    if (wrapped < 0) {
      wrapped += span;
    }
    return wrapped - margin;
  }

  function projectWorld(x, y, width, height) {
    return {
      x: (x - camera.x) * camera.scale + width / 2 + viewShift.x,
      y: (y - camera.y) * camera.scale + height / 2 + viewShift.y,
    };
  }

  function projectMesh(node, time, width, height, tileX, tileY) {
    const driftX = reduceMotion ? 0 : Math.sin(time / 4200 + node.phase) * (3 + node.z * 7);
    const driftY = reduceMotion ? 0 : Math.cos(time / 5100 + node.phase) * (2 + node.z * 6);
    const point = projectWorld(
      node.x + driftX + (tileX || 0) * node.spanX,
      node.y + driftY + (tileY || 0) * node.spanY,
      width,
      height
    );
    point.r = node.r * (0.55 + node.z * 0.7) * Math.min(1.3, camera.scale);
    point.a = 0.05 + node.z * 0.14;
    return point;
  }

  function visibleTiles(spanX, spanY, width, height) {
    const halfW = width / Math.max(0.2, camera.scale) / 2 + 80;
    const halfH = height / Math.max(0.2, camera.scale) / 2 + 80;
    return {
      minX: Math.floor((camera.x - halfW) / spanX) - 1,
      maxX: Math.ceil((camera.x + halfW) / spanX) + 1,
      minY: Math.floor((camera.y - halfH) / spanY) - 1,
      maxY: Math.ceil((camera.y + halfH) / spanY) + 1,
    };
  }

  buildMesh();

  function drawScreenWeb(width, height, time) {
    const cell = 148;
    const halfW = width / Math.max(0.2, camera.scale) / 2 + cell;
    const halfH = height / Math.max(0.2, camera.scale) / 2 + cell;
    const minCol = Math.floor((camera.x - halfW) / cell);
    const maxCol = Math.ceil((camera.x + halfW) / cell);
    const minRow = Math.floor((camera.y - halfH) / cell);
    const maxRow = Math.ceil((camera.y + halfH) / cell);
    const cols = maxCol - minCol + 1;
    const points = [];
    for (let row = minRow; row <= maxRow; row += 1) {
      for (let col = minCol; col <= maxCol; col += 1) {
        const seed = row * 31 + col + 3;
        const depth = 0.25 + meshRand(seed) * 0.7;
        const drift = reduceMotion ? 0 : Math.sin(time / 3800 + seed) * (2 + depth * 3);
        const world = projectWorld(
          (col + 0.5) * cell + (meshRand(seed + 1.7) - 0.5) * cell * 0.55 + drift,
          (row + 0.5) * cell + (meshRand(seed + 4.4) - 0.5) * cell * 0.55 - drift * 0.4,
          width,
          height
        );
        points.push({
          x: world.x,
          y: world.y,
          depth: depth,
          rgb: MESH_RGB[Math.floor(meshRand(seed + 8.2) * MESH_RGB.length)],
        });
      }
    }
    ctx.save();
    points.forEach(function (point, index) {
      const right = points[index + 1];
      const down = points[index + cols];
      [right, down].forEach(function (other, linkIndex) {
        if (!other) {
          return;
        }
        if (linkIndex === 0 && (index + 1) % cols === 0) {
          return;
        }
        ctx.beginPath();
        ctx.moveTo(point.x, point.y);
        ctx.quadraticCurveTo(
          (point.x + other.x) / 2 + (linkIndex - 1) * 8,
          (point.y + other.y) / 2,
          other.x,
          other.y
        );
        ctx.strokeStyle = "rgba(150, 230, 255, " + (0.028 + point.depth * 0.03) + ")";
        ctx.lineWidth = 0.6;
        ctx.stroke();
      });
      ctx.beginPath();
      ctx.fillStyle = "rgba(" + point.rgb + ", " + (0.1 + point.depth * 0.1) + ")";
      ctx.arc(point.x, point.y, 0.55 + point.depth * 0.55, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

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
      due: isDateKey(item.due) ? item.due : "",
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

  function loadLayoutFrom(parsed) {
    const clean = {};
    if (!parsed || typeof parsed !== "object") {
      return clean;
    }
    Object.keys(parsed).forEach(function (id) {
      const point = parsed[id];
      if (
        point &&
        typeof point.x === "number" &&
        typeof point.y === "number" &&
        isFinite(point.x) &&
        isFinite(point.y)
      ) {
        clean[id] = { x: point.x, y: point.y };
      }
    });
    return clean;
  }

  function loadLayout() {
    try {
      return loadLayoutFrom(JSON.parse(localStorage.getItem(LAYOUT_KEY) || "null"));
    } catch (error) {
      return {};
    }
  }

  function saveLayout() {
    const next = {};
    graphNodes.forEach(function (node) {
      if (node.placed) {
        next[node.id] = { x: node.x, y: node.y };
      }
    });
    layout = next;
    localStorage.setItem(LAYOUT_KEY, JSON.stringify(layout));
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
    if (searchQuery.trim()) {
      renderSearch();
    } else {
      rebuildGraph(false);
    }
    renderCircuitStatus();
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
    if (searchQuery.trim()) {
      renderSearch();
    } else {
      rebuildGraph(false);
    }
    renderCircuitStatus();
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

  function localDateKey(when) {
    const date = when || new Date();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return date.getFullYear() + "-" + month + "-" + day;
  }

  function isDateKey(value) {
    return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
  }

  function cleanCheckin(item) {
    if (!item || typeof item !== "object" || !isDateKey(item.date)) {
      return null;
    }
    const text = typeof item.text === "string" ? item.text.trim().slice(0, 80) : "";
    if (!text) {
      return null;
    }
    return {
      date: item.date,
      text: text,
      loggedAt: typeof item.loggedAt === "string" ? item.loggedAt : "",
    };
  }

  function cleanCheckins(parsed) {
    const list = Array.isArray(parsed)
      ? parsed
      : parsed && Array.isArray(parsed.entries)
        ? parsed.entries
        : [];
    const byDate = {};
    list.forEach(function (item) {
      const clean = cleanCheckin(item);
      if (clean) {
        byDate[clean.date] = clean;
      }
    });
    return Object.keys(byDate)
      .sort()
      .map(function (date) {
        return byDate[date];
      });
  }

  function loadCheckins() {
    try {
      return cleanCheckins(JSON.parse(localStorage.getItem(CHECKIN_KEY) || "null"));
    } catch (error) {
      return [];
    }
  }

  function saveCheckins() {
    localStorage.setItem(CHECKIN_KEY, JSON.stringify(checkins));
  }

  function checkinForDay(day) {
    return checkins.find(function (item) {
      return item.date === day;
    }) || null;
  }

  function todayCheckin() {
    return checkinForDay(localDateKey());
  }

  function latestCheckin() {
    return checkins.length ? checkins[checkins.length - 1] : null;
  }

  function circuitAlive() {
    const plan = todayPlan();
    return Boolean(todayCheckin() && plan && plan.done);
  }

  function circuitEnergy() {
    return circuitAlive() ? 1 : 0.28;
  }

  function circuitPace() {
    return circuitAlive() ? 1 : 0.36;
  }

  function formatDay(day) {
    if (!isDateKey(day)) {
      return "";
    }
    const parts = day.split("-");
    const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    if (Number.isNaN(date.getTime())) {
      return day;
    }
    return date.toLocaleDateString();
  }

  function cleanPlan(item) {
    if (!item || typeof item !== "object" || !isDateKey(item.date)) {
      return null;
    }
    const region = REGION_IDS.indexOf(item.region) !== -1 ? item.region : "";
    const text = typeof item.text === "string" ? item.text.trim().slice(0, 80) : "";
    if (!region || !text) {
      return null;
    }
    return {
      date: item.date,
      region: region,
      text: text,
      done: Boolean(item.done),
      doneAt: typeof item.doneAt === "string" ? item.doneAt : "",
      savedAt: typeof item.savedAt === "string" ? item.savedAt : "",
    };
  }

  function cleanPlans(parsed) {
    const list = Array.isArray(parsed)
      ? parsed
      : parsed && Array.isArray(parsed.entries)
        ? parsed.entries
        : parsed && typeof parsed === "object" && isDateKey(parsed.date)
          ? [parsed]
          : [];
    const byDate = {};
    list.forEach(function (item) {
      const clean = cleanPlan(item);
      if (clean) {
        byDate[clean.date] = clean;
      }
    });
    return Object.keys(byDate)
      .sort()
      .map(function (date) {
        return byDate[date];
      });
  }

  function loadPlans() {
    try {
      return cleanPlans(JSON.parse(localStorage.getItem(PLAN_KEY) || "null"));
    } catch (error) {
      return [];
    }
  }

  function savePlans() {
    localStorage.setItem(PLAN_KEY, JSON.stringify(plans));
  }

  function planForDay(day) {
    return plans.find(function (item) {
      return item.date === day;
    }) || null;
  }

  function todayPlan() {
    return planForDay(localDateKey());
  }

  function upsertPlan(next) {
    plans = plans.filter(function (item) {
      return item.date !== next.date;
    });
    plans.push(next);
    plans.sort(function (a, b) {
      return a.date < b.date ? -1 : a.date > b.date ? 1 : 0;
    });
    savePlans();
  }

  function noteOverdue(note) {
    return Boolean(note && isDateKey(note.due) && note.due < localDateKey());
  }

  function findNote(regionId, noteId) {
    return (notes[regionId] || []).find(function (item) {
      return item.id === noteId;
    }) || null;
  }

  function visibleNotes(regionId) {
    const list = notes[regionId] || [];
    const picked = [];
    const seen = {};
    function take(note) {
      if (!note || seen[note.id]) {
        return;
      }
      seen[note.id] = true;
      picked.push(note);
    }
    list.forEach(function (note) {
      if (noteOverdue(note) || searchNodeIds.indexOf("note:" + regionId + ":" + note.id) !== -1) {
        take(note);
      }
    });
    list.slice(-NOTE_NODE_CAP).forEach(take);
    return picked;
  }

  function lastSevenDays() {
    const days = [];
    const now = new Date();
    for (let offset = 6; offset >= 0; offset -= 1) {
      const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
      days.push(localDateKey(date));
    }
    return days;
  }

  function weekdayLabel(day) {
    const parts = day.split("-");
    const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return date.toLocaleDateString(undefined, { weekday: "short" });
  }

  function renderWeek() {
    const today = localDateKey();
    weekView.innerHTML = "";
    lastSevenDays().forEach(function (day) {
      const logged = checkinForDay(day);
      const button = document.createElement("button");
      button.type = "button";
      button.className =
        "week-day" +
        (logged ? " is-logged" : " is-missed") +
        (day === today ? " is-today" : "");
      button.setAttribute(
        "aria-label",
        weekdayLabel(day) +
          " " +
          formatDay(day) +
          (logged ? ": " + logged.text : ": no update")
      );
      const name = document.createElement("strong");
      name.textContent = weekdayLabel(day);
      const state = document.createElement("span");
      state.textContent = logged ? "Logged" : "Open";
      button.appendChild(name);
      button.appendChild(state);
      button.addEventListener("click", function () {
        if (logged) {
          checkinLatest.hidden = false;
          checkinLatest.textContent = formatDay(day) + ": " + logged.text;
        } else {
          checkinLatest.hidden = false;
          checkinLatest.textContent = formatDay(day) + ": no daily update";
        }
      });
      weekView.appendChild(button);
    });
  }

  function renderPlan() {
    const today = todayPlan();
    if (today) {
      planRegion = today.region;
      if (document.activeElement !== planText) {
        planText.value = today.text;
      }
      planChosen.hidden = false;
      planChosen.classList.toggle("is-set", true);
      planChosen.textContent =
        regions[today.region].name +
        " · " +
        today.text +
        (today.done ? " · done" : " · not done");
      planDone.hidden = false;
      planDone.textContent = today.done ? "Reopen step" : "Mark step done";
      planSave.textContent = "Update step";
    } else {
      if (document.activeElement !== planText) {
        planText.value = "";
      }
      planChosen.classList.remove("is-set");
      planChosen.textContent = "No step chosen yet";
      planDone.hidden = true;
      planSave.textContent = "Save step";
    }
    planRegionButtons.forEach(function (button) {
      button.classList.toggle(
        "is-active",
        button.getAttribute("data-region") === planRegion
      );
    });
  }

  function stampIsToday(value) {
    if (!value) {
      return false;
    }
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return false;
    }
    return localDateKey(date) === localDateKey();
  }

  function relatedWorkDone() {
    const plan = todayPlan();
    if (!plan) {
      return false;
    }
    if (habits[plan.region] && habits[plan.region].on) {
      return true;
    }
    return (notes[plan.region] || []).some(function (note) {
      return stampIsToday(note.updatedAt || note.createdAt);
    });
  }

  function renderPathAction() {
    const plan = todayPlan();
    if (!plan) {
      pathActionHelp.textContent =
        "After you choose a step, open that area and add a note or log its habit. That work leads toward the goal.";
      pathActionStatus.textContent = "Choose today's step first.";
      pathActionStatus.classList.remove("is-done");
      openStepRegion.hidden = true;
      planDone.hidden = true;
      return;
    }
    const area = regions[plan.region].name;
    pathActionHelp.textContent =
      "Open " + area + " and add a note or log " + habits[plan.region].name + ". That work leads toward " + goalLabel() + ".";
    openStepRegion.hidden = false;
    openStepRegion.textContent = "Open " + area;
    planDone.hidden = false;
    planDone.textContent = plan.done ? "Reopen today's step" : "Mark today's step done";
    if (relatedWorkDone()) {
      pathActionStatus.textContent = plan.done
        ? area + " work is logged and today's step is done."
        : area + " work is logged. Mark today's step done when it is finished.";
      pathActionStatus.classList.add("is-done");
    } else {
      pathActionStatus.textContent =
        "No note or habit yet in " + area + " for today's step.";
      pathActionStatus.classList.remove("is-done");
    }
  }

  function renderCircuitStatus() {
    const plan = todayPlan();
    const checkin = todayCheckin();
    renderPathAction();
    if (circuitAlive()) {
      circuitStatus.textContent = "Today's step and update keep the goal circuit alive.";
      circuitStatus.classList.add("is-alive");
      return;
    }
    circuitStatus.classList.remove("is-alive");
    if (!goal) {
      circuitStatus.textContent = "Set the goal first. Every region leads toward it.";
    } else if (!plan) {
      circuitStatus.textContent = "Choose today's next step toward the goal.";
    } else if (!plan.done && !checkin) {
      circuitStatus.textContent =
        "Mark today's step done and log the daily update to keep the goal circuit alive.";
    } else if (!plan.done) {
      circuitStatus.textContent = "Mark today's step done to keep the goal circuit alive.";
    } else {
      circuitStatus.textContent = "Log today's update to keep the goal circuit alive.";
    }
  }

  function renderCheckin() {
    const today = todayCheckin();
    const latest = latestCheckin();
    checkinStatus.textContent = today ? "Today logged" : "Today not logged";
    checkinStatus.classList.toggle("is-logged", Boolean(today));
    checkinSave.textContent = today ? "Update today" : "Log today";
    if (document.activeElement !== checkinInput) {
      checkinInput.value = today ? today.text : "";
    }
    if (latest) {
      checkinLatest.hidden = false;
      checkinLatest.textContent =
        "Latest: " + latest.text + " · " + formatDay(latest.date);
    } else {
      checkinLatest.hidden = true;
      checkinLatest.textContent = "";
    }
    renderWeek();
    renderPlan();
    renderCircuitStatus();
    app.classList.toggle("is-circuit-dim", !circuitAlive());
  }

  function syncCheckinDay() {
    const today = localDateKey();
    if (today === checkinDay) {
      return;
    }
    checkinDay = today;
    renderCheckin();
    rebuildGraph(false);
    if (activeRegion) {
      renderNotes();
    }
  }

  function loadGoal() {
    try {
      const raw = localStorage.getItem(GOAL_KEY);
      return raw ? String(raw).slice(0, 80) : "";
    } catch (error) {
      return "";
    }
  }

  function cleanGoal(value) {
    return typeof value === "string" ? value.trim().slice(0, 80) : "";
  }

  function saveGoal(next) {
    goal = cleanGoal(next);
    if (goal) {
      localStorage.setItem(GOAL_KEY, goal);
    } else {
      localStorage.removeItem(GOAL_KEY);
    }
    if (document.activeElement !== goalInput) {
      goalInput.value = goal;
    }
    rebuildGraph(false);
    renderCircuitStatus();
  }

  function goalLabel() {
    return goal || "Goal";
  }

  function loadEcho() {
    try {
      const parsed = JSON.parse(localStorage.getItem(ECHO_KEY) || "null");
      if (!parsed || typeof parsed.message !== "string") {
        return null;
      }
      return {
        message: parsed.message.slice(0, 360),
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
    const toward = goal
      ? " They lead toward " + goal + "."
      : " They lead toward your goal.";
    saveEcho({
      message: (lead + names + verb + reasons + toward).slice(0, 360),
      affected: affected,
    });
    pulseIds = [regionId].concat(affected).concat(["goal"]);
    pulseUntil = Date.now() + 1600;
    refreshButtons();
  }

  function shortLabel(text, max) {
    const value = String(text || "").replace(/\s+/g, " ").trim();
    if (value.length <= max) {
      return value;
    }
    return value.slice(0, max - 1) + "…";
  }

  function rememberNode(previous, id, fresh) {
    const old = previous[id];
    if (old) {
      fresh.x = old.x;
      fresh.y = old.y;
      fresh.vx = old.vx;
      fresh.vy = old.vy;
      fresh.placed = Boolean(old.placed);
    } else if (layout[id]) {
      fresh.x = layout[id].x;
      fresh.y = layout[id].y;
      fresh.placed = true;
    }
    return fresh;
  }

  function rebuildGraph(shouldFit) {
    const previous = nodeById;
    const nextNodes = [];
    const nextLinks = [];

    function addNode(node) {
      nextNodes.push(rememberNode(previous, node.id, node));
    }

    addNode({
      id: "goal",
      kind: "goal",
      regionId: null,
      noteId: null,
      label: "Goal",
      x: 0,
      y: 28,
      vx: 0,
      vy: 0,
      radius: goal ? 16 : 13,
      mass: 2.4,
      placed: false,
      color: goal ? "#f4feff" : "#9fefff",
      rgb: goal ? "244, 254, 255" : "159, 239, 255",
    });

    REGION_IDS.forEach(function (id) {
      const region = regions[id];
      const count = notes[id].length;
      addNode({
        id: id,
        kind: "region",
        regionId: id,
        noteId: null,
        label: region.name,
        x: region.seed.x,
        y: region.seed.y,
        vx: 0,
        vy: 0,
        radius: 11 + Math.min(7, count * 1.15) + (habits[id].on ? 2 : 0),
        mass: 1.8,
        placed: false,
        color: region.color,
        rgb: region.rgb,
      });
      nextLinks.push({
        a: id,
        b: "goal",
        kind: "goal",
        rest: 176,
      });
      addNode({
        id: "habit:" + id,
        kind: "habit",
        regionId: id,
        noteId: null,
        label: habits[id].name,
        x: region.seed.x + (region.seed.x < 0 ? -70 : 70),
        y: region.seed.y + 8,
        vx: 0,
        vy: 0,
        radius: habits[id].on ? 7.5 : 6,
        mass: 0.8,
        placed: false,
        color: region.color,
        rgb: region.rgb,
      });
      nextLinks.push({
        a: "habit:" + id,
        b: id,
        kind: "habit",
        rest: 72,
      });
      visibleNotes(id).forEach(function (note, index) {
        const angle = -0.9 + index * 0.42;
        const overdue = noteOverdue(note);
        addNode({
          id: "note:" + id + ":" + note.id,
          kind: "note",
          regionId: id,
          noteId: note.id,
          label: shortLabel(note.text, 18),
          overdue: overdue,
          x: region.seed.x + Math.cos(angle) * 72,
          y: region.seed.y + Math.sin(angle) * 72,
          vx: 0,
          vy: 0,
          radius: overdue ? 6.4 : 5.2,
          mass: 0.7,
          placed: false,
          color: overdue ? "#ffb4a8" : region.color,
          rgb: overdue ? "255, 140, 122" : region.rgb,
        });
        nextLinks.push({
          a: "note:" + id + ":" + note.id,
          b: id,
          kind: "note",
          rest: 78,
        });
      });
    });

    LINKS.forEach(function (link) {
      nextLinks.push({
        a: link.a,
        b: link.b,
        kind: "region",
        rest: 220,
      });
    });

    graphNodes = nextNodes;
    graphLinks = nextLinks;
    nodeById = {};
    graphNodes.forEach(function (node) {
      nodeById[node.id] = node;
    });
    settle(shouldFit || !fitted ? 70 : 18);
    if (shouldFit || !fitted) {
      fitView();
    }
  }

  function settle(steps) {
    for (let i = 0; i < steps; i += 1) {
      stepForces(1);
    }
  }

  function stepForces(dt) {
    const count = graphNodes.length;
    for (let i = 0; i < count; i += 1) {
      const a = graphNodes[i];
      for (let j = i + 1; j < count; j += 1) {
        const b = graphNodes[j];
        let dx = a.x - b.x;
        let dy = a.y - b.y;
        let dist = Math.hypot(dx, dy) || 0.01;
        const minDist = a.radius + b.radius + 18;
        const force = (a.kind === "goal" || b.kind === "goal" ? 980 : 720) / (dist * dist);
        const push = dist < minDist ? (minDist - dist) * 0.08 : 0;
        dx /= dist;
        dy /= dist;
        a.vx += (dx * force + dx * push) * dt;
        a.vy += (dy * force + dy * push) * dt;
        b.vx -= (dx * force + dx * push) * dt;
        b.vy -= (dy * force + dy * push) * dt;
      }
      a.vx += -a.x * 0.012 * dt;
      a.vy += -a.y * 0.012 * dt;
    }

    graphLinks.forEach(function (link) {
      const a = nodeById[link.a];
      const b = nodeById[link.b];
      if (!a || !b) {
        return;
      }
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 0.01;
      const pull = (dist - link.rest) * 0.045;
      const nx = dx / dist;
      const ny = dy / dist;
      a.vx += nx * pull * dt;
      a.vy += ny * pull * dt;
      b.vx -= nx * pull * dt;
      b.vy -= ny * pull * dt;
    });

    graphNodes.forEach(function (node) {
      if (
        node.placed ||
        (gesture && gesture.mode === "node" && gesture.id === node.id)
      ) {
        node.vx = 0;
        node.vy = 0;
        return;
      }
      node.vx *= 0.78;
      node.vy *= 0.78;
      node.x += node.vx * dt;
      node.y += node.vy * dt;
    });
  }

  function hudInsets() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const topEl = document.querySelector(".top");
    const dockEl = document.querySelector(".dock");
    const controls = document.querySelector(".graph-controls");
    const topBox = topEl ? topEl.getBoundingClientRect() : null;
    const dockTop = dockEl ? dockEl.getBoundingClientRect().top : height;
    let bottom = Math.max(12, height - dockTop + 12);
    let top = 12;
    let left = 12;
    let right = 12;
    if (topBox) {
      if (width >= 720) {
        left = Math.max(12, topBox.right + 12);
      } else {
        top = Math.max(12, topBox.bottom + 10);
      }
    }
    if (controls) {
      const box = controls.getBoundingClientRect();
      const style = window.getComputedStyle(controls);
      if (style.position === "fixed" && style.visibility !== "hidden") {
        right = Math.max(right, width - box.left + 10);
        top = Math.max(top, 12);
      }
    }
    if (app.classList.contains("is-open") && width >= 720) {
      const panelBox = panel.getBoundingClientRect();
      right = Math.max(right, width - panelBox.left + 12);
    }
    return { top: top, bottom: bottom, left: left, right: right };
  }

  function resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.style.width = width + "px";
    canvas.style.height = height + "px";
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function fitView() {
    const width = canvas.clientWidth || window.innerWidth;
    const height = canvas.clientHeight || window.innerHeight;
    if (width < 8 || height < 8 || graphNodes.length === 0) {
      return;
    }
    const inset = hudInsets();
    const usableW = Math.max(80, width - inset.left - inset.right);
    const usableH = Math.max(80, height - inset.top - inset.bottom);
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    graphNodes.forEach(function (node) {
      const padX = node.kind === "goal" ? 64 : 52;
      const padY = node.kind === "goal" ? 62 : 50;
      minX = Math.min(minX, node.x - padX);
      minY = Math.min(minY, node.y - 28);
      maxX = Math.max(maxX, node.x + padX);
      maxY = Math.max(maxY, node.y + padY);
    });
    const spanX = Math.max(40, maxX - minX);
    const spanY = Math.max(40, maxY - minY);
    camera.x = (minX + maxX) / 2;
    camera.y = (minY + maxY) / 2;
    const fill = width >= 720 ? 0.86 : 0.8;
    camera.scale = Math.min(usableW / spanX, usableH / spanY) * fill;
    camera.scale = Math.max(0.22, Math.min(width >= 720 ? 1.55 : 1.2, camera.scale));
    const usableMidX = inset.left + usableW / 2;
    const usableMidY = inset.top + usableH / 2;
    viewShift.x = usableMidX - width / 2;
    viewShift.y = usableMidY - height / 2;
    fitted = true;
    viewHeld = false;
    fittedWithStyles = stylesLookReady();
  }

  function stylesLookReady() {
    const topEl = document.querySelector(".top");
    const dockEl = document.querySelector(".dock");
    if (!topEl || !dockEl) {
      return false;
    }
    const topStyle = window.getComputedStyle(topEl);
    const dockStyle = window.getComputedStyle(dockEl);
    return topStyle.position === "fixed" && dockStyle.position === "fixed";
  }

  function watchHudSize() {
    if (!window.ResizeObserver) {
      return;
    }
    const observer = new ResizeObserver(function () {
      if (viewHeld) {
        return;
      }
      fitView();
    });
    const topEl = document.querySelector(".top");
    const dockEl = document.querySelector(".dock");
    if (topEl) {
      observer.observe(topEl);
    }
    if (dockEl) {
      observer.observe(dockEl);
    }
  }

  function recoverFitAfterStyles() {
    resize();
    resizeField();
    if (viewHeld) {
      return;
    }
    if (!stylesLookReady() && fittedWithStyles) {
      return;
    }
    if (!fittedWithStyles || !fitted) {
      fitView();
    }
  }

  function watchLateStyles() {
    const links = document.querySelectorAll('link[rel="stylesheet"]');
    links.forEach(function (link) {
      if (link.sheet) {
        return;
      }
      link.addEventListener("load", recoverFitAfterStyles);
      link.addEventListener("error", recoverFitAfterStyles);
    });
    window.addEventListener("load", recoverFitAfterStyles);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(recoverFitAfterStyles).catch(function () {});
    }
    let tries = 0;
    function pollStyles() {
      recoverFitAfterStyles();
      if (stylesLookReady() || tries >= 40) {
        return;
      }
      tries += 1;
      window.setTimeout(pollStyles, 50);
    }
    requestAnimationFrame(function () {
      requestAnimationFrame(recoverFitAfterStyles);
    });
    pollStyles();
  }

  function project(node) {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const point = projectWorld(node.x, node.y, width, height);
    if (node.kind === "goal" && !reduceMotion) {
      const time = Date.now();
      const pace = circuitPace();
      const amp = circuitAlive() ? 1 : 0.35;
      point.x += Math.sin(time / (860 / pace)) * 4.2 * amp;
      point.y += Math.cos(time / (1040 / pace)) * 3.6 * amp;
    }
    return point;
  }

  function screenToWorld(x, y) {
    return {
      x: (x - canvas.clientWidth / 2 - viewShift.x) / camera.scale + camera.x,
      y: (y - canvas.clientHeight / 2 - viewShift.y) / camera.scale + camera.y,
    };
  }

  function nodeLit(node) {
    if (searchNodeIds.length) {
      if (searchNodeIds.indexOf(node.id) !== -1) {
        return true;
      }
      if (node.kind === "region" && searchNodeIds.some(function (id) {
        const hit = nodeById[id];
        return hit && hit.regionId === node.id;
      })) {
        return true;
      }
      if (node.kind === "goal") {
        return true;
      }
      return false;
    }
    const focus = hoverId || activeRegion;
    if (!focus) {
      return true;
    }
    if (node.kind === "goal") {
      return true;
    }
    if (activeRegion && (node.regionId === activeRegion || node.id === activeRegion)) {
      return true;
    }
    if (hoverId) {
      if (node.id === hoverId) {
        return true;
      }
      return graphLinks.some(function (link) {
        return (
          (link.a === hoverId && link.b === node.id) ||
          (link.b === hoverId && link.a === node.id)
        );
      });
    }
    if (echo && node.regionId && echo.affected.indexOf(node.regionId) !== -1) {
      return true;
    }
    return node.id === activeRegion || node.regionId === activeRegion;
  }

  function drawField(time) {
    const width = window.innerWidth;
    const height = window.innerHeight;
    fieldCtx.clearRect(0, 0, width, height);
    const space = fieldCtx.createRadialGradient(
      width * 0.5,
      height * 0.38,
      20,
      width * 0.5,
      height * 0.55,
      Math.max(width, height) * 0.78
    );
    space.addColorStop(0, "#121216");
    space.addColorStop(0.45, "#08080b");
    space.addColorStop(1, "#040405");
    fieldCtx.fillStyle = space;
    fieldCtx.fillRect(0, 0, width, height);

    const sheen = fieldCtx.createLinearGradient(0, 0, width * 0.72, height * 0.58);
    sheen.addColorStop(0, "rgba(255, 255, 255, 0.07)");
    sheen.addColorStop(0.22, "rgba(210, 220, 230, 0.03)");
    sheen.addColorStop(0.48, "rgba(255, 255, 255, 0)");
    sheen.addColorStop(1, "rgba(255, 255, 255, 0)");
    fieldCtx.fillStyle = sheen;
    fieldCtx.fillRect(0, 0, width, height);

    const gloss = fieldCtx.createRadialGradient(
      width * 0.28,
      height * 0.16,
      8,
      width * 0.28,
      height * 0.16,
      Math.max(width, height) * 0.46
    );
    gloss.addColorStop(0, "rgba(230, 236, 242, 0.08)");
    gloss.addColorStop(0.35, "rgba(180, 190, 200, 0.03)");
    gloss.addColorStop(1, "rgba(180, 190, 200, 0)");
    fieldCtx.fillStyle = gloss;
    fieldCtx.fillRect(0, 0, width, height);

    const edge = fieldCtx.createRadialGradient(
      width * 0.82,
      height * 0.84,
      12,
      width * 0.82,
      height * 0.84,
      width * 0.42
    );
    edge.addColorStop(0, "rgba(90, 110, 128, 0.08)");
    edge.addColorStop(1, "rgba(90, 110, 128, 0)");
    fieldCtx.fillStyle = edge;
    fieldCtx.fillRect(0, 0, width, height);

    const drift = reduceMotion ? 0 : time * 0.00002;
    const starPanX = camera.x * camera.scale;
    const starPanY = camera.y * camera.scale;
    stars.forEach(function (star, index) {
      const x = wrapScreen(
        (star.x + drift * star.s * (star.layer + 1) * 6) * width - starPanX,
        width,
        8
      );
      const y = wrapScreen(
        (star.y + Math.sin(time / 2400 + index) * 0.004 * star.layer) * height - starPanY,
        height,
        8
      );
      fieldCtx.beginPath();
      fieldCtx.fillStyle = "rgba(220, 245, 255, " + star.a + ")";
      fieldCtx.arc(x, y, star.r, 0, Math.PI * 2);
      fieldCtx.fill();
      if (star.layer === 2) {
        fieldCtx.beginPath();
        fieldCtx.fillStyle = "rgba(124, 240, 255, 0.16)";
        fieldCtx.arc(x, y, star.r + 2.2, 0, Math.PI * 2);
        fieldCtx.fill();
      }
    });
  }

  function linkControl(a, b, index) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.hypot(dx, dy) || 1;
    const bend = (index % 2 === 0 ? 1 : -1) * Math.min(26, dist * 0.14);
    return {
      x: (a.x + b.x) / 2 - (dy / dist) * bend,
      y: (a.y + b.y) / 2 + (dx / dist) * bend,
    };
  }

  function pointOnCurve(a, control, b, t) {
    const u = 1 - t;
    return {
      x: u * u * a.x + 2 * u * t * control.x + t * t * b.x,
      y: u * u * a.y + 2 * u * t * control.y + t * t * b.y,
    };
  }

  function drawSynapse(a, control, b, color, width, lit) {
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo(control.x, control.y, b.x, b.y);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
    if (lit) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo(control.x, control.y, b.x, b.y);
      ctx.strokeStyle = color.replace(/[\d.]+\)$/, "0.18)");
      ctx.lineWidth = width + 5;
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawNodeShape(point, node, lit, active, time) {
    const radius = Math.max(3.4, node.radius * camera.scale);
    const depth = node.kind === "note" || node.kind === "habit" ? 0.72 : 1;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const halo = ctx.createRadialGradient(
      point.x,
      point.y,
      radius * 0.2,
      point.x,
      point.y,
      radius + (lit ? 22 : 10) * depth
    );
    halo.addColorStop(0, "rgba(" + node.rgb + ", " + (lit ? 0.55 : 0.16) + ")");
    halo.addColorStop(0.45, "rgba(" + node.rgb + ", " + (lit ? 0.18 : 0.05) + ")");
    halo.addColorStop(1, "rgba(" + node.rgb + ", 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(point.x, point.y, radius + (lit ? 22 : 10) * depth, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const core = ctx.createRadialGradient(
      point.x - radius * 0.28,
      point.y - radius * 0.32,
      radius * 0.1,
      point.x,
      point.y,
      radius
    );
    core.addColorStop(0, lit ? "#ffffff" : "rgba(255, 255, 255, 0.45)");
    core.addColorStop(0.35, lit ? node.color : "rgba(" + node.rgb + ", 0.45)");
    core.addColorStop(1, lit ? "rgba(" + node.rgb + ", 0.85)" : "rgba(" + node.rgb + ", 0.22)");
    ctx.beginPath();
    ctx.fillStyle = core;
    ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
    ctx.fill();

    if (node.kind === "region" || node.kind === "goal") {
      ctx.beginPath();
      ctx.strokeStyle = "rgba(" + node.rgb + ", " + (lit ? 0.7 : 0.25) + ")";
      ctx.lineWidth = 1.1;
      ctx.arc(point.x, point.y, radius + 5, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (node.kind === "habit" && habits[node.regionId] && habits[node.regionId].on) {
      ctx.beginPath();
      ctx.strokeStyle = "rgba(244, 254, 255, 0.9)";
      ctx.lineWidth = 1.4;
      ctx.arc(point.x, point.y, radius + 3.5, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (node.overdue) {
      ctx.beginPath();
      ctx.strokeStyle = "rgba(255, 140, 122, 0.95)";
      ctx.lineWidth = 1.8;
      ctx.arc(point.x, point.y, radius + 6, 0, Math.PI * 2);
      ctx.stroke();
      if (!reduceMotion) {
        const pulse = (Math.sin(time / 280) + 1) / 2;
        ctx.beginPath();
        ctx.strokeStyle = "rgba(255, 180, 140, " + (0.35 + pulse * 0.5) + ")";
        ctx.lineWidth = 1.2;
        ctx.arc(point.x, point.y, radius + 10 + pulse * 4, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    if (searchNodeIds.indexOf(node.id) !== -1 || node.id === focusNodeId) {
      ctx.beginPath();
      ctx.strokeStyle = "#f4feff";
      ctx.lineWidth = 2;
      ctx.arc(point.x, point.y, radius + 9, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (active) {
      ctx.beginPath();
      ctx.strokeStyle = "#e9feff";
      ctx.lineWidth = 1.6;
      ctx.arc(point.x, point.y, radius + 7, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (!reduceMotion && lit && (node.kind === "region" || node.kind === "goal")) {
      const spin = (time / 900) % (Math.PI * 2);
      ctx.beginPath();
      ctx.strokeStyle = "rgba(" + node.rgb + ", 0.95)";
      ctx.lineWidth = 1.7;
      ctx.arc(point.x, point.y, radius + 8, spin, spin + 0.7);
      ctx.stroke();
      ctx.beginPath();
      ctx.strokeStyle = "rgba(180, 140, 255, 0.55)";
      ctx.lineWidth = 1.1;
      ctx.arc(point.x, point.y, radius + 11, -spin, -spin + 0.45);
      ctx.stroke();
    }
    if (node.kind === "goal") {
      drawLivingGoal(point, radius, time);
    }
  }

  function drawLivingGoal(point, radius, time) {
    const circuit = circuitEnergy();
    const pace = circuitPace();
    const alive = (goal ? 1 : 0.72) * circuit;
    const pulse = reduceMotion ? 0.55 : (Math.sin(time / (420 / pace)) + 1) / 2;
    const breath = radius + 14 + pulse * (circuitAlive() ? 10 : 4);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const coreGlow = ctx.createRadialGradient(point.x, point.y, radius * 0.2, point.x, point.y, breath + 28);
    coreGlow.addColorStop(0, "rgba(244, 254, 255, " + (0.42 + pulse * 0.28) * alive + ")");
    coreGlow.addColorStop(0.4, "rgba(124, 240, 255, " + (0.18 + pulse * 0.12) * alive + ")");
    coreGlow.addColorStop(1, "rgba(124, 240, 255, 0)");
    ctx.fillStyle = coreGlow;
    ctx.beginPath();
    ctx.arc(point.x, point.y, breath + 28, 0, Math.PI * 2);
    ctx.fill();

    for (let ring = 0; ring < 3; ring += 1) {
      const wave = reduceMotion ? 0 : ((time / ((900 + ring * 280) / pace)) % 1);
      const ringR = radius + 10 + ring * 8 + wave * (circuitAlive() ? 22 : 8);
      ctx.beginPath();
      ctx.strokeStyle = "rgba(124, 240, 255, " + (0.42 - wave * 0.32) * alive + ")";
      ctx.lineWidth = 1.3;
      ctx.arc(point.x, point.y, ringR, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (!reduceMotion && circuitAlive()) {
      const spin = time / 700;
      ctx.beginPath();
      ctx.strokeStyle = "rgba(244, 254, 255, 0.9)";
      ctx.lineWidth = 1.8;
      ctx.arc(point.x, point.y, radius + 12, spin, spin + 0.9);
      ctx.stroke();
      ctx.beginPath();
      ctx.strokeStyle = "rgba(180, 140, 255, 0.7)";
      ctx.lineWidth = 1.2;
      ctx.arc(point.x, point.y, radius + 17, -spin * 0.8, -spin * 0.8 + 0.7);
      ctx.stroke();
      for (let i = 0; i < 8; i += 1) {
        const angle = spin + (i * Math.PI) / 4;
        const orbit = radius + 20 + Math.sin(time / 360 + i) * 3;
        const sx = point.x + Math.cos(angle) * orbit;
        const sy = point.y + Math.sin(angle) * orbit;
        ctx.beginPath();
        ctx.fillStyle = i % 2 === 0 ? "rgba(244, 254, 255, 0.95)" : "rgba(180, 160, 255, 0.85)";
        ctx.arc(sx, sy, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawNeuralField(width, height, time) {
    const cx = width * 0.5;
    const cy = height * 0.48;
    drawScreenWeb(width, height, time);
    const projected = [];
    const homeProjected = meshNodes.map(function (node) {
      return projectMesh(node, time, width, height, 0, 0);
    });

    ctx.save();
    const layerSpans = [];
    meshNodes.forEach(function (node) {
      const key = node.spanX + "x" + node.spanY;
      if (layerSpans.indexOf(key) === -1) {
        layerSpans.push(key);
      }
    });
    layerSpans.forEach(function (key) {
      const parts = key.split("x");
      const spanX = Number(parts[0]);
      const spanY = Number(parts[1]);
      const tiles = visibleTiles(spanX, spanY, width, height);
      for (let tileY = tiles.minY; tileY <= tiles.maxY; tileY += 1) {
        for (let tileX = tiles.minX; tileX <= tiles.maxX; tileX += 1) {
          const tilePoints = meshNodes.map(function (node) {
            if (node.spanX !== spanX || node.spanY !== spanY) {
              return null;
            }
            return projectMesh(node, time, width, height, tileX, tileY);
          });
          meshLinks.forEach(function (link, index) {
            const a = tilePoints[link.a];
            const b = tilePoints[link.b];
            if (!a || !b) {
              return;
            }
            const depth = (meshNodes[link.a].z + meshNodes[link.b].z) / 2;
            const mx = (a.x + b.x) / 2 + link.bend * 0.15;
            const my = (a.y + b.y) / 2 - link.bend * 0.08;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.quadraticCurveTo(mx, my, b.x, b.y);
            ctx.strokeStyle = "rgba(150, 230, 255, " + (0.03 + depth * 0.045) + ")";
            ctx.lineWidth = depth > 0.6 ? 0.85 : 0.55;
            ctx.stroke();
          });
          tilePoints.forEach(function (point, index) {
            if (!point) {
              return;
            }
            const node = meshNodes[index];
            projected.push(point);
            ctx.beginPath();
            ctx.fillStyle = "rgba(" + node.rgb + ", " + Math.min(0.28, point.a + 0.06) + ")";
            ctx.arc(point.x, point.y, Math.max(0.55, point.r * 0.72), 0, Math.PI * 2);
            ctx.fill();
            if (node.z > 0.7) {
              ctx.beginPath();
              ctx.fillStyle = "rgba(" + node.rgb + ", 0.05)";
              ctx.arc(point.x, point.y, point.r + 2.2, 0, Math.PI * 2);
              ctx.fill();
            }
          });
          if (!reduceMotion && tileX === 0 && tileY === 0) {
            meshPulses.forEach(function (pulse) {
              const link = meshLinks[pulse.link];
              if (!link) {
                return;
              }
              const a = tilePoints[link.a];
              const b = tilePoints[link.b];
              if (!a || !b) {
                return;
              }
              const t = (time * pulse.speed + pulse.offset) % 1;
              const mx = (a.x + b.x) / 2 + link.bend * 0.15;
              const my = (a.y + b.y) / 2 - link.bend * 0.08;
              const bead = pointOnCurve(a, { x: mx, y: my }, b, t);
              ctx.beginPath();
              ctx.fillStyle = "rgba(220, 250, 255, 0.28)";
              ctx.arc(bead.x, bead.y, 1.1, 0, Math.PI * 2);
              ctx.fill();
            });
          }
        }
      }
    });

    motes.forEach(function (mote, index) {
      const drift = reduceMotion ? 0 : time * 0.00003 * mote.s;
      const x = wrapScreen(
        (mote.x + drift) * width - camera.x * camera.scale,
        width,
        12
      );
      const y = wrapScreen(
        (mote.y + Math.sin(time / 2800 + mote.phase) * 0.02) * height -
          camera.y * camera.scale,
        height,
        12
      );
      ctx.beginPath();
      ctx.fillStyle = "rgba(" + mote.rgb + ", " + (0.08 + mote.z * 0.1) + ")";
      ctx.arc(x, y, 0.55 + mote.z * 0.8, 0, Math.PI * 2);
      ctx.fill();
    });

    const haze = ctx.createRadialGradient(cx, cy, 8, cx, cy, Math.min(width, height) * 0.5);
    haze.addColorStop(0, "rgba(124, 240, 255, 0.03)");
    haze.addColorStop(1, "rgba(124, 240, 255, 0)");
    ctx.fillStyle = haze;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();

    if (graphNodes.length) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      graphNodes.forEach(function (node, nodeIndex) {
        if (node.kind !== "region" && node.kind !== "goal") {
          return;
        }
        const anchor = project(node);
        let linked = 0;
        for (let i = 0; i < homeProjected.length && linked < 3; i += 1) {
          const point = homeProjected[i];
          const dist = Math.hypot(point.x - anchor.x, point.y - anchor.y);
          if (dist > 24 && dist < 120) {
            ctx.beginPath();
            ctx.moveTo(anchor.x, anchor.y);
            ctx.quadraticCurveTo(
              (anchor.x + point.x) / 2 + ((nodeIndex + i) % 2 === 0 ? 10 : -10),
              (anchor.y + point.y) / 2,
              point.x,
              point.y
            );
            ctx.strokeStyle = "rgba(" + node.rgb + ", 0.12)";
            ctx.lineWidth = 0.8;
            ctx.stroke();
            linked += 1;
          }
        }
      });
      ctx.restore();
    }

    ctx.strokeStyle = "rgba(124, 240, 255, 0.35)";
    ctx.lineWidth = 1;
    const mark = 14;
    [[10, 10, 1, 1], [width - 10, 10, -1, 1], [10, height - 10, 1, -1], [width - 10, height - 10, -1, -1]].forEach(
      function (corner) {
        ctx.beginPath();
        ctx.moveTo(corner[0], corner[1] + corner[3] * mark);
        ctx.lineTo(corner[0], corner[1]);
        ctx.lineTo(corner[0] + corner[2] * mark, corner[1]);
        ctx.stroke();
      }
    );
  }

  function drawLabel(text, x, y, lit) {
    ctx.font = "560 11px Segoe UI, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    const width = ctx.measureText(text).width;
    ctx.fillStyle = "rgba(6, 6, 8, 0.78)";
    ctx.fillRect(x - width / 2 - 4, y - 1, width + 8, 14);
    ctx.fillStyle = lit ? "rgba(231, 251, 255, 0.96)" : "rgba(180, 220, 230, 0.42)";
    ctx.fillText(text, x, y);
    ctx.textBaseline = "alphabetic";
  }

  function draw() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const time = Date.now();
    ctx.clearRect(0, 0, width, height);
    if (width < 8 || height < 8) {
      return;
    }
    drawNeuralField(width, height, time);

    const compact = height < 180;
    const pulsing = time < pulseUntil;
    const projected = {};
    graphNodes.forEach(function (node) {
      projected[node.id] = project(node);
    });

    graphLinks.forEach(function (link, index) {
      const a = projected[link.a];
      const b = projected[link.b];
      if (!a || !b) {
        return;
      }
      const nodeA = nodeById[link.a];
      const nodeB = nodeById[link.b];
      const lit = nodeLit(nodeA) && nodeLit(nodeB);
      const hot =
        pulsing &&
        (pulseIds.indexOf(link.a) !== -1 ||
          pulseIds.indexOf(link.b) !== -1 ||
          pulseIds.indexOf(nodeA.regionId) !== -1 ||
          pulseIds.indexOf(nodeB.regionId) !== -1);
      const goalCircuit = link.kind === "goal";
      const circuit = goalCircuit ? circuitEnergy() : 1;
      const pace = goalCircuit ? circuitPace() : 1;
      const base = hot
        ? "rgba(244, 254, 255, " + (0.9 * circuit) + ")"
        : lit
          ? goalCircuit
            ? "rgba(" + nodeA.rgb + ", " + (0.78 * circuit) + ")"
            : "rgba(124, 240, 255, 0.42)"
          : "rgba(124, 240, 255, " + (goalCircuit ? 0.12 * circuit : 0.12) + ")";
      const control = linkControl(a, b, index);
      drawSynapse(
        a,
        control,
        b,
        base,
        hot ? 2.2 : lit ? (goalCircuit && !circuitAlive() ? 0.9 : 1.25) : 0.8,
        lit && !compact && (!goalCircuit || circuitAlive())
      );
      if (!reduceMotion && lit) {
        const towardGoal = goalCircuit;
        const speed = (towardGoal ? 900 : 1800) / pace;
        const travel = ((time / speed) + index * 0.11) % 1;
        const t = towardGoal && link.b === "goal" ? travel : towardGoal ? 1 - travel : travel;
        const bead = pointOnCurve(a, control, b, t);
        const trailT = towardGoal && link.b === "goal" ? Math.max(0, t - 0.1) : Math.min(1, t + 0.08);
        const trail = pointOnCurve(a, control, b, towardGoal && link.a === "goal" ? Math.min(1, t + 0.1) : trailT);
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.beginPath();
        ctx.strokeStyle = hot
          ? "rgba(244, 254, 255, " + (0.7 * circuit) + ")"
          : "rgba(" + nodeA.rgb + ", " + (0.55 * circuit) + ")";
        ctx.lineWidth = towardGoal ? (circuitAlive() ? 2.1 : 1.2) : hot ? 2.4 : 1.6;
        ctx.moveTo(trail.x, trail.y);
        ctx.lineTo(bead.x, bead.y);
        ctx.stroke();
        ctx.beginPath();
        ctx.fillStyle = hot || towardGoal
          ? "rgba(255, 255, 255, " + circuit + ")"
          : "rgba(" + nodeA.rgb + ", 0.98)";
        ctx.arc(bead.x, bead.y, towardGoal || hot ? (circuitAlive() || !towardGoal ? 3 : 1.6) : 2.1, 0, Math.PI * 2);
        ctx.fill();
        if (towardGoal && circuitAlive()) {
          const t2 = (t + 0.45) % 1;
          const bead2 = pointOnCurve(a, control, b, t2);
          ctx.beginPath();
          ctx.fillStyle = "rgba(180, 240, 255, 0.9)";
          ctx.arc(bead2.x, bead2.y, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    });

    if (!reduceMotion && nodeById.goal) {
      const goalPoint = projected.goal || project(nodeById.goal);
      const circuit = circuitEnergy();
      const pace = circuitPace();
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      goalStreams.forEach(function (stream, streamIndex) {
        if (!circuitAlive() && streamIndex % 2 === 1) {
          return;
        }
        const travel = (time * stream.speed * pace + stream.offset) % 1;
        const dist = stream.radius * (1 - travel) * camera.scale;
        const wobble = Math.sin(time / 700 + stream.angle) * (circuitAlive() ? 10 : 4);
        const x = goalPoint.x + Math.cos(stream.angle + time / 5000) * (dist + wobble);
        const y = goalPoint.y + Math.sin(stream.angle + time / 5000) * (dist + wobble);
        ctx.beginPath();
        ctx.fillStyle = "rgba(" + stream.rgb + ", " + ((0.25 + travel * 0.6) * circuit) + ")";
        ctx.arc(x, y, (1.2 + travel * 1.6) * (circuitAlive() ? 1 : 0.7), 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    }

    const ordered = graphNodes.slice().sort(function (a, b) {
      return a.y - b.y;
    });
    ordered.forEach(function (node) {
      const point = projected[node.id];
      const lit = nodeLit(node);
      const active =
        node.id === hoverId ||
        node.id === activeRegion ||
        (focusNoteId && node.noteId === focusNoteId) ||
        node.id === focusNodeId ||
        searchNodeIds.indexOf(node.id) !== -1;
      drawNodeShape(point, node, lit, active, time);
    });
    ordered.forEach(function (node) {
      const point = projected[node.id];
      const lit = nodeLit(node);
      const showLabel =
        node.kind === "region" ||
        node.kind === "goal" ||
        node.id === hoverId ||
        (activeRegion && node.regionId === activeRegion) ||
        node.overdue ||
        searchNodeIds.indexOf(node.id) !== -1 ||
        node.id === focusNodeId ||
        (camera.scale > 1.18 && (node.kind === "habit" || node.kind === "note"));
      if (showLabel && height > 90) {
        const label =
          node.kind === "goal"
            ? goal
              ? shortLabel(goal, 18)
              : "Goal"
            : node.label;
        const radius = Math.max(3.2, node.radius * camera.scale);
        const labelY = point.y + radius + 10;
        drawLabel(label, point.x, labelY, lit);
        if (node.kind === "goal" && goal) {
          drawLabel("Goal", point.x, labelY + 15, lit);
        }
      }
    });
  }

  function tick() {
    const time = Date.now();
    syncCheckinDay();
    drawField(time);
    draw();
    requestAnimationFrame(tick);
  }

  function hitNode(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    let best = null;
    let bestD = Infinity;
    graphNodes.forEach(function (node) {
      const point = project(node);
      const reach = Math.max(22, node.radius * camera.scale + 12);
      const d = Math.hypot(point.x - x, point.y - y);
      if (d < reach && d < bestD) {
        bestD = d;
        best = node;
      }
    });
    return best;
  }

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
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
    noteDue.value = "";
    noteSave.textContent = "Save note";
    noteCancel.hidden = true;
  }

  function renderNotes() {
    noteList.innerHTML = "";
    if (!activeRegion) {
      return;
    }
    const list = notes[activeRegion];
    const overdueCount = list.filter(noteOverdue).length;
    noteOverdueFilter.hidden = overdueCount === 0;
    noteOverdueFilter.textContent = showOverdueOnly
      ? "Show all notes"
      : "Show overdue (" + overdueCount + ")";
    noteOverdueFilter.classList.toggle("is-active", showOverdueOnly);
    if (list.length === 0) {
      const empty = document.createElement("li");
      empty.className = "note-item";
      empty.textContent = "No notes yet.";
      noteList.appendChild(empty);
      return;
    }
    const shown = list
      .slice()
      .reverse()
      .filter(function (item) {
        return !showOverdueOnly || noteOverdue(item);
      })
      .sort(function (a, b) {
        const aDue = noteOverdue(a) ? 0 : 1;
        const bDue = noteOverdue(b) ? 0 : 1;
        return aDue - bDue;
      });
    if (shown.length === 0) {
      const empty = document.createElement("li");
      empty.className = "note-item";
      empty.textContent = "No overdue notes in this region.";
      noteList.appendChild(empty);
      return;
    }
    shown.forEach(function (item) {
        const overdue = noteOverdue(item);
        const li = document.createElement("li");
        li.className =
          "note-item" +
          (focusNoteId === item.id ? " is-focus" : "") +
          (overdue ? " is-overdue" : "");
        li.setAttribute("data-note-id", item.id);
        const text = document.createElement("p");
        text.className = "note-text";
        text.textContent = item.text;
        if (item.due) {
          const due = document.createElement("p");
          due.className = "note-due";
          due.textContent = overdue
            ? "Overdue · " + formatDay(item.due)
            : "Due " + formatDay(item.due);
          li.appendChild(text);
          li.appendChild(due);
        } else {
          li.appendChild(text);
        }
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
          noteDue.value = item.due || "";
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
          if (focusNoteId === item.id) {
            focusNoteId = null;
          }
          saveNotes();
          renderNotes();
          recordChange(activeRegion, "note-delete", false);
        });
        actions.appendChild(edit);
        actions.appendChild(del);
        meta.appendChild(time);
        meta.appendChild(actions);
        li.appendChild(meta);
        noteList.appendChild(li);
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
      const button = document.createElement("button");
      button.type = "button";
      button.className = "link-open";
      button.textContent = regions[other].name + ": " + link.text;
      button.addEventListener("click", function () {
        showPanel(other);
      });
      item.appendChild(button);
      linkList.appendChild(item);
    });
    const goalItem = document.createElement("li");
    goalItem.className = "link-item";
    goalItem.textContent = "Goal: " + goalLabel();
    linkList.appendChild(goalItem);
  }

  function showPanel(regionId, noteId) {
    const region = regions[regionId];
    if (activeRegion !== regionId) {
      showOverdueOnly = false;
    }
    activeRegion = regionId;
    focusNoteId = noteId || null;
    app.classList.add("is-open");
    panel.hidden = false;
    panelActions.hidden = false;
    panelKicker.textContent = region.kicker;
    panelTitle.textContent = region.name;
    if (panelGoalHelp) {
      panelGoalHelp.textContent =
        "Notes and habits in " + region.name + " lead toward " + goalLabel() + ".";
    }
    if (region.extra) {
      panelExtra.hidden = false;
      panelExtra.textContent = region.extra;
    } else {
      panelExtra.hidden = true;
      panelExtra.textContent = "";
    }
    hint.textContent = region.name + " is open. Drag the field or tap another node.";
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
    const overdueNote = noteList.querySelector(".note-item.is-overdue");
    if (focusNoteId) {
      const focused = noteList.querySelector('[data-note-id="' + focusNoteId + '"]');
      if (focused) {
        focused.scrollIntoView({ block: "nearest" });
      }
    } else if (overdueNote) {
      overdueNote.scrollIntoView({ block: "nearest" });
    }
  }

  function focusGraphNode(nodeId) {
    const node = nodeById[nodeId];
    if (!node) {
      return;
    }
    focusNodeId = node.id;
    camera.x = node.x;
    camera.y = node.y;
    camera.scale = Math.max(camera.scale, window.innerWidth >= 720 ? 1.15 : 1);
    viewHeld = true;
    openGraphNode(node);
  }

  function collectSearchHits(query) {
    const needle = String(query || "").trim().toLowerCase();
    const hits = [];
    if (!needle) {
      return hits;
    }
    REGION_IDS.forEach(function (regionId) {
      const habit = habits[regionId];
      if (habit && habit.name.toLowerCase().indexOf(needle) !== -1) {
        hits.push({
          kind: "habit",
          regionId: regionId,
          nodeId: "habit:" + regionId,
          label: regions[regionId].name + " habit · " + habit.name,
        });
      }
      (notes[regionId] || []).forEach(function (note) {
        if (note.text.toLowerCase().indexOf(needle) !== -1) {
          hits.push({
            kind: "note",
            regionId: regionId,
            noteId: note.id,
            nodeId: "note:" + regionId + ":" + note.id,
            label: regions[regionId].name + " note · " + shortLabel(note.text, 42),
          });
        }
      });
    });
    return hits;
  }

  function renderSearch() {
    const hits = collectSearchHits(searchQuery);
    searchNodeIds = hits.map(function (hit) {
      return hit.nodeId;
    });
    searchResults.innerHTML = "";
    if (!searchQuery.trim()) {
      searchResults.hidden = true;
      rebuildGraph(false);
      return;
    }
    searchResults.hidden = false;
    if (hits.length === 0) {
      const empty = document.createElement("li");
      empty.className = "note-item";
      empty.textContent = "No matching notes or habits.";
      searchResults.appendChild(empty);
    } else {
      hits.forEach(function (hit) {
        const item = document.createElement("li");
        const button = document.createElement("button");
        button.type = "button";
        button.className = "search-hit";
        button.textContent = hit.label;
        button.addEventListener("click", function () {
          rebuildGraph(false);
          if (!nodeById[hit.nodeId]) {
            rebuildGraph(false);
          }
          focusGraphNode(hit.nodeId);
        });
        item.appendChild(button);
        searchResults.appendChild(item);
      });
    }
    rebuildGraph(false);
  }

  function clearPanel() {
    activeRegion = null;
    focusNoteId = null;
    focusNodeId = null;
    app.classList.remove("is-open");
    panel.hidden = true;
    panelActions.hidden = true;
    hint.textContent = "Drag empty space to move the field. Drag a node to place it. Tap a node to open it.";
    regionButtons.forEach(function (button) {
      button.classList.remove("is-active");
    });
    resetNoteForm();
  }

  function openGraphNode(node) {
    if (!node) {
      return;
    }
    if (node.kind === "goal") {
      goalInput.focus();
      return;
    }
    if (node.regionId) {
      showPanel(node.regionId, node.noteId);
    }
  }

  function setStatus(message) {
    toolStatus.hidden = !message;
    toolStatus.textContent = message || "";
  }

  function exportData() {
    return {
      app: "life-map",
      version: 5,
      savedAt: new Date().toISOString(),
      goal: goal,
      notes: notes,
      habits: habits,
      checkins: checkins,
      plans: plans,
      echo: echo,
      layout: layout,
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
    setStatus("Saved a JSON file of the goal, notes, habits, daily updates, plan, and due dates.");
  }

  function applyLoaded(parsed) {
    if (!parsed || typeof parsed !== "object") {
      throw new Error("That file is not a life map.");
    }
    const nextNotes = parsed.notes ? cleanNotes(parsed.notes) : null;
    const nextHabits = parsed.habits ? cleanHabits(parsed.habits) : null;
    const nextGoal = Object.prototype.hasOwnProperty.call(parsed, "goal")
      ? cleanGoal(parsed.goal)
      : null;
    const nextCheckins = Object.prototype.hasOwnProperty.call(parsed, "checkins")
      ? cleanCheckins(parsed.checkins)
      : null;
    const nextPlans = Object.prototype.hasOwnProperty.call(parsed, "plans")
      ? cleanPlans(parsed.plans)
      : null;
    if (
      !nextNotes &&
      !nextHabits &&
      nextGoal === null &&
      nextCheckins === null &&
      nextPlans === null
    ) {
      throw new Error("That file has no goal, notes, habits, daily updates, or plan.");
    }
    if (nextGoal !== null) {
      saveGoal(nextGoal);
      goalInput.value = goal;
    }
    if (nextNotes) {
      notes = nextNotes;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
    }
    if (nextHabits) {
      habits = nextHabits;
      localStorage.setItem(HABIT_KEY, JSON.stringify(habits));
    }
    if (nextCheckins) {
      checkins = nextCheckins;
      saveCheckins();
    }
    if (nextPlans) {
      plans = nextPlans;
      savePlans();
    }
    if (nextCheckins || nextPlans) {
      renderCheckin();
    }
    if (parsed.echo && typeof parsed.echo.message === "string") {
      saveEcho({
        message: parsed.echo.message.slice(0, 360),
        affected: Array.isArray(parsed.echo.affected) ? parsed.echo.affected : [],
      });
    }
    if (parsed.layout && typeof parsed.layout === "object") {
      layout = loadLayoutFrom(parsed.layout);
      localStorage.setItem(LAYOUT_KEY, JSON.stringify(layout));
      graphNodes.forEach(function (node) {
        node.placed = false;
      });
      nodeById = {};
    }
    refreshButtons();
    rebuildGraph(true);
    if (activeRegion) {
      renderLinks();
      syncHabitForm();
      renderNotes();
    }
    setStatus("Loaded the goal, notes, habits, daily updates, plan, and due dates from the file.");
  }

  function zoomBy(factor, origin) {
    const next = Math.max(0.4, Math.min(2.6, camera.scale * factor));
    if (origin) {
      const before = screenToWorld(origin.x, origin.y);
      camera.scale = next;
      const after = screenToWorld(origin.x, origin.y);
      camera.x += before.x - after.x;
      camera.y += before.y - after.y;
    } else {
      camera.scale = next;
    }
    viewHeld = true;
  }

  function bindGraph() {
    canvas.addEventListener("pointerdown", function (event) {
      if (event.pointerType === "mouse" && event.button !== 0) {
        return;
      }
      event.preventDefault();
      try {
        canvas.setPointerCapture(event.pointerId);
      } catch (error) {
        /* Capture is optional; move events still arrive on the canvas. */
      }
      const point = canvasPoint(event);
      pointers.set(event.pointerId, point);
      if (pointers.size === 2) {
        const pts = Array.from(pointers.values());
        pinchStart = {
          dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1,
          scale: camera.scale,
          mid: { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 },
        };
        gesture = { mode: "pinch" };
        return;
      }
      const node = hitNode(event.clientX, event.clientY);
      gesture = {
        mode: node ? "node" : "pan",
        id: node ? node.id : null,
        startX: point.x,
        startY: point.y,
        lastX: point.x,
        lastY: point.y,
        moved: false,
        camX: camera.x,
        camY: camera.y,
        nodeX: node ? node.x : 0,
        nodeY: node ? node.y : 0,
      };
      canvas.classList.add("is-dragging");
    });

    canvas.addEventListener("pointermove", function (event) {
      const point = canvasPoint(event);
      if (pointers.has(event.pointerId)) {
        pointers.set(event.pointerId, point);
      }
      if (pointers.size === 2 && pinchStart) {
        const pts = Array.from(pointers.values());
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
        const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
        camera.scale = pinchStart.scale;
        zoomBy(dist / pinchStart.dist, mid);
        viewHeld = true;
        return;
      }
      const hover = hitNode(event.clientX, event.clientY);
      hoverId = hover ? hover.id : null;
      if (!gesture || gesture.mode === "pinch") {
        return;
      }
      if (Math.hypot(point.x - gesture.startX, point.y - gesture.startY) > 8) {
        gesture.moved = true;
      }
      if (gesture.mode === "pan" || (gesture.mode === "node" && !gesture.id)) {
        camera.x = gesture.camX - (point.x - gesture.startX) / camera.scale;
        camera.y = gesture.camY - (point.y - gesture.startY) / camera.scale;
        viewHeld = true;
      } else if (gesture.mode === "node" && gesture.moved) {
        const node = nodeById[gesture.id];
        if (node) {
          const world = screenToWorld(point.x, point.y);
          node.x = world.x;
          node.y = world.y;
          node.vx = 0;
          node.vy = 0;
          node.placed = true;
        }
      }
      gesture.lastX = point.x;
      gesture.lastY = point.y;
    });

    function endPointer(event) {
      pointers.delete(event.pointerId);
      if (pointers.size < 2) {
        pinchStart = null;
      }
      if (!gesture) {
        canvas.classList.remove("is-dragging");
        return;
      }
      if (gesture.mode === "node" && gesture.moved) {
        const node = nodeById[gesture.id];
        if (node) {
          node.placed = true;
          saveLayout();
        }
      }
      if (gesture.mode !== "pinch" && !gesture.moved) {
        openGraphNode(nodeById[gesture.id] || hitNode(event.clientX, event.clientY));
      }
      gesture = null;
      canvas.classList.remove("is-dragging");
    }

    canvas.addEventListener("pointerup", endPointer);
    canvas.addEventListener("pointercancel", function () {
      if (gesture && gesture.mode === "node" && gesture.moved) {
        saveLayout();
      }
      pointers.clear();
      gesture = null;
      pinchStart = null;
      canvas.classList.remove("is-dragging");
    });
    canvas.addEventListener(
      "wheel",
      function (event) {
        event.preventDefault();
        const point = canvasPoint(event);
        zoomBy(event.deltaY < 0 ? 1.08 : 0.92, point);
      },
      { passive: false }
    );
  }

  regionButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      showPanel(button.getAttribute("data-region"));
    });
  });

  goalForm.addEventListener("submit", function (event) {
    event.preventDefault();
    saveGoal(goalInput.value);
    goalInput.value = goal;
    saveEcho({
      message: goal
        ? "School, Money, Health, and Plans lead toward " + goal + "."
        : "School, Money, Health, and Plans lead toward your goal.",
      affected: REGION_IDS.slice(),
    });
    pulseIds = REGION_IDS.concat(["goal"]);
    pulseUntil = Date.now() + 1600;
  });

  checkinForm.addEventListener("submit", function (event) {
    event.preventDefault();
    const text = checkinInput.value.trim().slice(0, 80);
    if (!text) {
      return;
    }
    const day = localDateKey();
    checkins = checkins.filter(function (item) {
      return item.date !== day;
    });
    checkins.push({
      date: day,
      text: text,
      loggedAt: new Date().toISOString(),
    });
    checkins.sort(function (a, b) {
      return a.date < b.date ? -1 : a.date > b.date ? 1 : 0;
    });
    saveCheckins();
    checkinDay = day;
    renderCheckin();
    saveEcho({
      message: circuitAlive()
        ? "Today's step and update keep the circuit toward " + goalLabel() + " alive."
        : "Today's update is logged. Finish today's step to keep the circuit alive.",
      affected: REGION_IDS.slice(),
    });
    pulseIds = REGION_IDS.concat(["goal"]);
    pulseUntil = Date.now() + 1600;
  });

  planRegionButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      planRegion = button.getAttribute("data-region");
      planRegionButtons.forEach(function (item) {
        item.classList.toggle(
          "is-active",
          item.getAttribute("data-region") === planRegion
        );
      });
    });
  });

  planForm.addEventListener("submit", function (event) {
    event.preventDefault();
    const text = planText.value.trim().slice(0, 80);
    if (!text || REGION_IDS.indexOf(planRegion) === -1) {
      return;
    }
    const previous = todayPlan();
    upsertPlan({
      date: localDateKey(),
      region: planRegion,
      text: text,
      done: previous ? previous.done : false,
      doneAt: previous ? previous.doneAt : "",
      savedAt: new Date().toISOString(),
    });
    renderCheckin();
    saveEcho({
      message: circuitAlive()
        ? "Today's step and update keep the circuit toward " + goalLabel() + " alive."
        : "Today's step is set. Finish it and log the daily update to keep the circuit alive.",
      affected: [planRegion, "goal"],
    });
    pulseIds = [planRegion, "goal"];
    pulseUntil = Date.now() + 1600;
  });

  planDone.addEventListener("click", function () {
    const today = todayPlan();
    if (!today) {
      return;
    }
    upsertPlan({
      date: today.date,
      region: today.region,
      text: today.text,
      done: !today.done,
      doneAt: today.done ? "" : new Date().toISOString(),
      savedAt: today.savedAt,
    });
    renderCheckin();
    saveEcho({
      message: circuitAlive()
        ? "Today's step and update keep the circuit toward " + goalLabel() + " alive."
        : today.done
          ? "Today's step is open again. The circuit stays dim until the step and update are both done."
          : "Today's step is done. Log the daily update to keep the circuit alive.",
      affected: [today.region, "goal"],
    });
    pulseIds = [today.region, "goal"];
    pulseUntil = Date.now() + 1600;
  });

  searchForm.addEventListener("submit", function (event) {
    event.preventDefault();
  });

  searchInput.addEventListener("input", function () {
    searchQuery = searchInput.value;
    renderSearch();
  });

  searchClear.addEventListener("click", function () {
    searchQuery = "";
    searchInput.value = "";
    searchNodeIds = [];
    focusNodeId = null;
    searchResults.hidden = true;
    searchResults.innerHTML = "";
    rebuildGraph(false);
  });

  noteOverdueFilter.addEventListener("click", function () {
    showOverdueOnly = !showOverdueOnly;
    renderNotes();
  });

  openStepRegion.addEventListener("click", function () {
    const plan = todayPlan();
    if (plan) {
      showPanel(plan.region);
    }
  });

  closeBtn.addEventListener("click", clearPanel);
  noteCancel.addEventListener("click", resetNoteForm);
  saveJson.addEventListener("click", downloadJson);
  zoomIn.addEventListener("click", function () {
    zoomBy(1.16);
  });
  zoomOut.addEventListener("click", function () {
    zoomBy(0.86);
  });
  fitGraph.addEventListener("click", function () {
    layout = {};
    localStorage.removeItem(LAYOUT_KEY);
    nodeById = {};
    graphNodes = [];
    rebuildGraph(true);
  });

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
          due: isDateKey(noteDue.value) ? noteDue.value : "",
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
      due: isDateKey(noteDue.value) ? noteDue.value : "",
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

  function resizeField() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    field.width = Math.max(1, Math.floor(window.innerWidth * dpr));
    field.height = Math.max(1, Math.floor(window.innerHeight * dpr));
    fieldCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawField(0);
  }

  window.addEventListener("resize", function () {
    resize();
    resizeField();
    if (!viewHeld) {
      fitView();
    }
  });

  goalInput.value = goal;
  refreshButtons();
  renderEcho();
  renderCheckin();
  rebuildGraph(true);
  bindGraph();
  resize();
  resizeField();
  watchLateStyles();
  watchHudSize();
  tick();
})();
