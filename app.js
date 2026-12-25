(function () {
  const STORAGE_KEY = "lifeMap.notes.v1";
  const HABIT_KEY = "lifeMap.habits.v1";
  const ECHO_KEY = "lifeMap.echo.v1";
  const GOAL_KEY = "lifeMap.goal.v1";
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
      extra:
        "First Model Lab is a finished course project: look at data, clean it, pick clues, teach a model, and test one day.",
      color: "#d7c4a3",
      rgb: "215, 196, 163",
      seed: { x: -168, y: -118 },
    },
    money: {
      name: "Money",
      kicker: "Choices",
      extra: "",
      color: "#e0b15a",
      rgb: "224, 177, 90",
      seed: { x: 168, y: -118 },
    },
    health: {
      name: "Health",
      kicker: "Wellbeing",
      extra: "",
      color: "#d08978",
      rgb: "208, 137, 120",
      seed: { x: -168, y: 86 },
    },
    plans: {
      name: "Plans",
      kicker: "Next steps",
      extra: "",
      color: "#8fb8b4",
      rgb: "143, 184, 180",
      seed: { x: 168, y: 86 },
    },
  };

  const canvas = document.getElementById("network");
  const ctx = canvas.getContext("2d");
  const field = document.getElementById("field");
  const fieldCtx = field.getContext("2d");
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
  const goalForm = document.getElementById("goal-form");
  const goalInput = document.getElementById("goal-input");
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
  let pulseUntil = 0;
  let pulseIds = [];
  let graphNodes = [];
  let graphLinks = [];
  let nodeById = {};
  let camera = { x: 0, y: 0, scale: 1 };
  let fitted = false;
  let hoverId = null;
  const pointers = new Map();
  let gesture = null;
  let pinchStart = null;

  const motes = [];
  for (let i = 0; i < 36; i += 1) {
    motes.push({
      x: Math.random(),
      y: Math.random(),
      r: 0.6 + Math.random() * 1.4,
      s: 0.08 + Math.random() * 0.18,
      a: 0.08 + Math.random() * 0.16,
    });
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
    rebuildGraph(false);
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
    rebuildGraph(false);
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
      color: goal ? "#f2f0ea" : "#c9c4d8",
      rgb: goal ? "242, 240, 234" : "201, 196, 216",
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
        color: region.color,
        rgb: region.rgb,
      });
      nextLinks.push({
        a: id,
        b: "goal",
        kind: "goal",
        rest: 150,
      });
      addNode({
        id: "habit:" + id,
        kind: "habit",
        regionId: id,
        noteId: null,
        label: habits[id].name,
        x: region.seed.x + (region.seed.x < 0 ? -54 : 54),
        y: region.seed.y + 8,
        vx: 0,
        vy: 0,
        radius: habits[id].on ? 7.5 : 6,
        mass: 0.8,
        color: region.color,
        rgb: region.rgb,
      });
      nextLinks.push({
        a: "habit:" + id,
        b: id,
        kind: "habit",
        rest: 72,
      });
      notes[id].slice(-NOTE_NODE_CAP).forEach(function (note, index) {
        const angle = -0.9 + index * 0.42;
        addNode({
          id: "note:" + id + ":" + note.id,
          kind: "note",
          regionId: id,
          noteId: note.id,
          label: shortLabel(note.text, 18),
          x: region.seed.x + Math.cos(angle) * 72,
          y: region.seed.y + Math.sin(angle) * 72,
          vx: 0,
          vy: 0,
          radius: 5.2,
          mass: 0.7,
          color: region.color,
          rgb: region.rgb,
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
        rest: 188,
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
      if (gesture && gesture.mode === "node" && gesture.id === node.id) {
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

  function resize() {
    const stage = canvas.parentElement;
    const rect = stage.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.style.width = rect.width + "px";
    canvas.style.height = rect.height + "px";
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fitView();
  }

  function fitView() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (width < 8 || height < 8 || graphNodes.length === 0) {
      return;
    }
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    graphNodes.forEach(function (node) {
      minX = Math.min(minX, node.x - 28);
      minY = Math.min(minY, node.y - 28);
      maxX = Math.max(maxX, node.x + 28);
      maxY = Math.max(maxY, node.y + 44);
    });
    const spanX = Math.max(40, maxX - minX);
    const spanY = Math.max(40, maxY - minY);
    camera.x = (minX + maxX) / 2;
    camera.y = (minY + maxY) / 2;
    camera.scale = Math.min(width / spanX, height / spanY) * 0.9;
    camera.scale = Math.max(0.42, Math.min(2.05, camera.scale));
    fitted = true;
  }

  function project(node) {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    return {
      x: (node.x - camera.x) * camera.scale + width / 2,
      y: (node.y - camera.y) * camera.scale + height / 2,
    };
  }

  function screenToWorld(x, y) {
    return {
      x: (x - canvas.clientWidth / 2) / camera.scale + camera.x,
      y: (y - canvas.clientHeight / 2) / camera.scale + camera.y,
    };
  }

  function nodeLit(node) {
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
    fieldCtx.fillStyle = "#161618";
    fieldCtx.fillRect(0, 0, width, height);
    const drift = reduceMotion ? 0 : time * 0.00004;
    motes.forEach(function (mote, index) {
      const x = ((mote.x + drift * mote.s * 8 + index * 0.01) % 1) * width;
      const y = ((mote.y + Math.sin(time / 1800 + index) * 0.01) % 1) * height;
      fieldCtx.beginPath();
      fieldCtx.fillStyle = "rgba(168, 130, 255, " + mote.a + ")";
      fieldCtx.arc(x, y, mote.r, 0, Math.PI * 2);
      fieldCtx.fill();
    });
    const glow = fieldCtx.createRadialGradient(
      width * 0.5,
      height * 0.42,
      20,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.62
    );
    glow.addColorStop(0, "rgba(168, 130, 255, 0.08)");
    glow.addColorStop(1, "rgba(22, 22, 24, 0)");
    fieldCtx.fillStyle = glow;
    fieldCtx.fillRect(0, 0, width, height);
  }

  function drawSynapse(a, b, color, width, lit) {
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
    if (lit) {
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.strokeStyle = color.replace(/[\d.]+\)$/, "0.16)");
      ctx.lineWidth = width + 3.2;
      ctx.stroke();
    }
  }

  function drawNodeShape(point, node, lit, active, time) {
    const radius = Math.max(3.2, node.radius * camera.scale);
    const glow = lit ? radius + 10 : radius + 4;
    ctx.beginPath();
    ctx.fillStyle = lit
      ? "rgba(" + node.rgb + ", 0.16)"
      : "rgba(" + node.rgb + ", 0.05)";
    ctx.arc(point.x, point.y, glow, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.fillStyle = lit ? node.color : "rgba(" + node.rgb + ", 0.38)";
    ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
    ctx.fill();
    if (node.kind === "habit" && habits[node.regionId] && habits[node.regionId].on) {
      ctx.beginPath();
      ctx.strokeStyle = "rgba(242, 240, 234, 0.8)";
      ctx.lineWidth = 1.4;
      ctx.arc(point.x, point.y, radius + 3, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (active) {
      ctx.beginPath();
      ctx.strokeStyle = "#f2f0ea";
      ctx.lineWidth = 1.6;
      ctx.arc(point.x, point.y, radius + 5, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (!reduceMotion && lit && (node.kind === "region" || node.kind === "goal")) {
      const spin = (time / 820) % (Math.PI * 2);
      ctx.beginPath();
      ctx.strokeStyle = "rgba(" + node.rgb + ", 0.8)";
      ctx.lineWidth = 1.5;
      ctx.arc(point.x, point.y, radius + 7, spin, spin + 0.85);
      ctx.stroke();
    }
    if (node.kind === "goal" && !reduceMotion) {
      const breath = 5 + Math.sin(time / 460) * 2.4;
      ctx.beginPath();
      ctx.strokeStyle = "rgba(242, 240, 234, 0.28)";
      ctx.lineWidth = 1.2;
      ctx.arc(point.x, point.y, radius + breath + 8, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawNeuralField(width, height, time) {
    const cx = width * 0.5;
    const cy = height * 0.48;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 7; i += 1) {
      const spin = reduceMotion ? i : time / (4200 + i * 380);
      ctx.beginPath();
      ctx.strokeStyle = "rgba(168, 130, 255, " + (0.07 + (i % 3) * 0.02) + ")";
      ctx.lineWidth = 1;
      ctx.ellipse(
        cx,
        cy,
        width * (0.18 + i * 0.07),
        height * (0.16 + i * 0.055),
        spin,
        0,
        Math.PI * 2
      );
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawLabel(text, x, y, lit) {
    ctx.font = "560 11px Segoe UI, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    const width = ctx.measureText(text).width;
    ctx.fillStyle = "rgba(22, 22, 24, 0.72)";
    ctx.fillRect(x - width / 2 - 4, y - 1, width + 8, 14);
    ctx.fillStyle = lit ? "rgba(220, 221, 222, 0.96)" : "rgba(220, 221, 222, 0.4)";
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
      const base = hot
        ? "rgba(242, 240, 234, 0.82)"
        : lit
          ? link.kind === "goal"
            ? "rgba(" + nodeA.rgb + ", 0.62)"
            : "rgba(154, 160, 171, 0.55)"
          : "rgba(154, 160, 171, 0.16)";
      drawSynapse(a, b, base, hot ? 2.1 : lit ? 1.15 : 0.8, lit && !compact);
      if (!reduceMotion && lit && (link.kind === "goal" || link.kind === "region")) {
        const t = ((time / 1500) + index * 0.13) % 1;
        const beadX = a.x + (b.x - a.x) * t;
        const beadY = a.y + (b.y - a.y) * t;
        ctx.beginPath();
        ctx.fillStyle = hot
          ? "rgba(242, 240, 234, 0.95)"
          : "rgba(" + nodeA.rgb + ", 0.92)";
        ctx.arc(beadX, beadY, hot ? 2.8 : 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    const ordered = graphNodes.slice().sort(function (a, b) {
      return a.y - b.y;
    });
    ordered.forEach(function (node) {
      const point = projected[node.id];
      const lit = nodeLit(node);
      const active =
        node.id === hoverId ||
        node.id === activeRegion ||
        (focusNoteId && node.noteId === focusNoteId);
      drawNodeShape(point, node, lit, active, time);
    });
    ordered.forEach(function (node) {
      const point = projected[node.id];
      const lit = nodeLit(node);
      const showLabel =
        node.kind === "region" ||
        node.kind === "goal" ||
        camera.scale > 0.92 ||
        node.id === hoverId ||
        (activeRegion && node.regionId === activeRegion);
      if (showLabel && height > 90) {
        const label = node.kind === "goal" ? "Goal" : node.label;
        const radius = Math.max(3.2, node.radius * camera.scale);
        const labelY = point.y + radius + 7;
        drawLabel(label, point.x, labelY, lit);
      }
    });
  }

  function tick() {
    if (!reduceMotion) {
      stepForces(0.85);
      drawField(Date.now());
    }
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
        li.className = "note-item" + (focusNoteId === item.id ? " is-focus" : "");
        li.setAttribute("data-note-id", item.id);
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
        li.appendChild(text);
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
    activeRegion = regionId;
    focusNoteId = noteId || null;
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
    hint.textContent = region.name + " is open. Drag the graph or tap another note.";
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
    if (focusNoteId) {
      const focused = noteList.querySelector('[data-note-id="' + focusNoteId + '"]');
      if (focused) {
        focused.scrollIntoView({ block: "nearest" });
      }
    }
    resize();
  }

  function clearPanel() {
    activeRegion = null;
    focusNoteId = null;
    app.classList.remove("is-open");
    panel.hidden = true;
    panelActions.hidden = true;
    hint.textContent = "Drag the graph. Tap a note to open it.";
    regionButtons.forEach(function (button) {
      button.classList.remove("is-active");
    });
    resetNoteForm();
    resize();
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
      version: 3,
      savedAt: new Date().toISOString(),
      goal: goal,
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
    setStatus("Saved a JSON file of the goal, notes, and habits.");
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
    if (!nextNotes && !nextHabits && nextGoal === null) {
      throw new Error("That file has no goal, notes, or habits.");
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
    if (parsed.echo && typeof parsed.echo.message === "string") {
      saveEcho({
        message: parsed.echo.message.slice(0, 360),
        affected: Array.isArray(parsed.echo.affected) ? parsed.echo.affected : [],
      });
    }
    refreshButtons();
    rebuildGraph(true);
    if (activeRegion) {
      renderLinks();
      syncHabitForm();
      renderNotes();
    }
    setStatus("Loaded the goal, notes, and habits from the file.");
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
  }

  function bindGraph() {
    canvas.addEventListener("pointerdown", function (event) {
      canvas.setPointerCapture(event.pointerId);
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
        return;
      }
      const hover = hitNode(event.clientX, event.clientY);
      hoverId = hover ? hover.id : null;
      if (!gesture || gesture.mode === "pinch") {
        return;
      }
      const dx = point.x - gesture.lastX;
      const dy = point.y - gesture.lastY;
      if (Math.hypot(point.x - gesture.startX, point.y - gesture.startY) > 6) {
        gesture.moved = true;
      }
      if (gesture.mode === "pan") {
        camera.x = gesture.camX - (point.x - gesture.startX) / camera.scale;
        camera.y = gesture.camY - (point.y - gesture.startY) / camera.scale;
      } else if (gesture.mode === "node" && gesture.moved) {
        const node = nodeById[gesture.id];
        if (node) {
          node.x += dx / camera.scale;
          node.y += dy / camera.scale;
          node.vx = 0;
          node.vy = 0;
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
      if (gesture.mode !== "pinch" && !gesture.moved) {
        openGraphNode(nodeById[gesture.id] || hitNode(event.clientX, event.clientY));
      }
      gesture = null;
      canvas.classList.remove("is-dragging");
    }

    canvas.addEventListener("pointerup", endPointer);
    canvas.addEventListener("pointercancel", function () {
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

  closeBtn.addEventListener("click", clearPanel);
  noteCancel.addEventListener("click", resetNoteForm);
  saveJson.addEventListener("click", downloadJson);
  zoomIn.addEventListener("click", function () {
    zoomBy(1.16);
  });
  zoomOut.addEventListener("click", function () {
    zoomBy(0.86);
  });
  fitGraph.addEventListener("click", fitView);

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
    fitView();
  });

  goalInput.value = goal;
  refreshButtons();
  renderEcho();
  rebuildGraph(true);
  bindGraph();
  resize();
  resizeField();
  tick();
})();
