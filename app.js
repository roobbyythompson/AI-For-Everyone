(function () {
  const STORAGE_KEY = "lifeMap.notes.v1";
  const HABIT_KEY = "lifeMap.habits.v1";
  const ECHO_KEY = "lifeMap.echo.v1";
  const GOAL_KEY = "lifeMap.goal.v1";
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
      kicker: "Learning",
      extra:
        "First Model Lab is a finished course project: look at data, clean it, pick clues, teach a model, and test one day.",
      x: 0.22,
      y: 0.16,
      color: "#e4d2b0",
      rgb: "228, 210, 176",
    },
    money: {
      name: "Money",
      kicker: "Choices",
      extra: "",
      x: 0.78,
      y: 0.16,
      color: "#e0b15a",
      rgb: "224, 177, 90",
    },
    health: {
      name: "Health",
      kicker: "Wellbeing",
      extra: "",
      x: 0.22,
      y: 0.48,
      color: "#d08978",
      rgb: "208, 137, 120",
    },
    plans: {
      name: "Plans",
      kicker: "Next steps",
      extra: "",
      x: 0.78,
      y: 0.48,
      color: "#9eb4b2",
      rgb: "158, 180, 178",
    },
  };

  const goalNode = { id: "goal", x: 0.5, y: 0.84 };
  const hiddenNodes = [
    { id: "h1", x: 0.5, y: 0.16 },
    { id: "h2", x: 0.38, y: 0.34 },
    { id: "h3", x: 0.62, y: 0.34 },
    { id: "h4", x: 0.5, y: 0.48 },
    { id: "h5", x: 0.38, y: 0.66 },
    { id: "h6", x: 0.62, y: 0.66 },
  ];
  const hiddenEdges = [
    ["school", "h1"],
    ["money", "h1"],
    ["school", "h2"],
    ["health", "h2"],
    ["money", "h3"],
    ["plans", "h3"],
    ["h1", "h4"],
    ["h2", "h4"],
    ["h3", "h4"],
    ["health", "h5"],
    ["plans", "h6"],
    ["h4", "h5"],
    ["h4", "h6"],
    ["h5", "goal"],
    ["h6", "goal"],
    ["health", "goal"],
    ["plans", "goal"],
    ["school", "goal"],
    ["money", "goal"],
  ];

  const canvas = document.getElementById("network");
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
  const goalForm = document.getElementById("goal-form");
  const goalInput = document.getElementById("goal-input");

  let activeRegion = null;
  let editingId = null;
  let projectedAnchors = {};
  let notes = loadNotes();
  let habits = loadHabits();
  let echo = loadEcho();
  let goal = loadGoal();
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
    pulseIds = [regionId].concat(affected);
    pulseUntil = Date.now() + 1600;
    refreshButtons();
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

  function layout(width, height) {
    const padX = Math.max(36, width * 0.12);
    const padY = Math.max(28, height * 0.16);
    const innerW = Math.max(1, width - padX * 2);
    const innerH = Math.max(1, height - padY * 2);
    function place(point) {
      return {
        x: padX + point.x * innerW,
        y: padY + point.y * innerH,
      };
    }
    const nodes = {};
    REGION_IDS.forEach(function (id) {
      nodes[id] = place(regions[id]);
    });
    hiddenNodes.forEach(function (node) {
      nodes[node.id] = place(node);
    });
    nodes.goal = place(goalNode);
    return nodes;
  }

  function nodeLit(id) {
    if (REGION_IDS.indexOf(id) === -1) {
      return !activeRegion;
    }
    return (
      !activeRegion ||
      activeRegion === id ||
      (echo && echo.affected.indexOf(id) !== -1)
    );
  }

  function curveControl(a, b, bend) {
    return {
      x: (a.x + b.x) / 2 + bend,
      y: (a.y + b.y) / 2 - Math.abs(bend) * 0.35,
    };
  }

  function pointOnCurve(a, control, b, t) {
    const u = 1 - t;
    return {
      x: u * u * a.x + 2 * u * t * control.x + t * t * b.x,
      y: u * u * a.y + 2 * u * t * control.y + t * t * b.y,
    };
  }

  function drawCurve(a, b, bend, color, width) {
    const control = curveControl(a, b, bend);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo(control.x, control.y, b.x, b.y);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
    return control;
  }

  function drawArrow(from, to, color) {
    const angle = Math.atan2(to.y - from.y, to.x - from.x);
    ctx.beginPath();
    ctx.moveTo(to.x, to.y);
    ctx.lineTo(to.x - Math.cos(angle - 0.4) * 8, to.y - Math.sin(angle - 0.4) * 8);
    ctx.lineTo(to.x - Math.cos(angle + 0.4) * 8, to.y - Math.sin(angle + 0.4) * 8);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }

  function drawLabel(text, x, y, lit) {
    ctx.font = "600 12px Helvetica, Arial, sans-serif";
    ctx.textAlign = "center";
    const width = ctx.measureText(text).width + 12;
    ctx.fillStyle = "rgba(7, 7, 6, 0.78)";
    ctx.fillRect(x - width / 2, y - 12, width, 16);
    ctx.fillStyle = lit ? "#f3efe6" : "rgba(243, 239, 230, 0.62)";
    ctx.fillText(text, x, y);
  }

  function drawNode(point, radius, color, lit, active, time) {
    const glow = lit ? 16 : 8;
    ctx.beginPath();
    ctx.fillStyle = lit ? "rgba(" + color.rgb + ", 0.18)" : "rgba(196, 165, 116, 0.06)";
    ctx.arc(point.x, point.y, radius + glow, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.fillStyle = lit ? color.color : "rgba(196, 165, 116, 0.28)";
    ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.fillStyle = "rgba(7, 7, 6, 0.35)";
    ctx.arc(point.x, point.y, radius * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.strokeStyle = active ? "#f3efe6" : "rgba(243, 239, 230, 0.55)";
    ctx.lineWidth = active ? 2 : 1.2;
    ctx.arc(point.x, point.y, radius + 5, 0, Math.PI * 2);
    ctx.stroke();
    if (!reduceMotion && lit) {
      const spin = (time / 700) % (Math.PI * 2);
      ctx.beginPath();
      ctx.strokeStyle = "rgba(" + color.rgb + ", 0.85)";
      ctx.lineWidth = 1.6;
      ctx.arc(point.x, point.y, radius + 8, spin, spin + 0.9);
      ctx.stroke();
    }
  }

  function draw() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const time = Date.now();
    ctx.clearRect(0, 0, width, height);
    if (width < 8 || height < 8) {
      return;
    }
    const nodes = layout(width, height);
    const pulsing = time < pulseUntil;
    const compact = height < 160;
    const tight = height < 120;

    hiddenEdges.forEach(function (edge, index) {
      const a = nodes[edge[0]];
      const b = nodes[edge[1]];
      const towardGoal = edge[1] === "goal" || edge[0] === "goal";
      if (towardGoal) {
        return;
      }
      const regionEnd =
        REGION_IDS.indexOf(edge[0]) !== -1
          ? edge[0]
          : REGION_IDS.indexOf(edge[1]) !== -1
            ? edge[1]
            : null;
      const lit = nodeLit(regionEnd);
      const bend = (index % 2 === 0 ? 1 : -1) * (compact ? 8 : 14);
      drawCurve(
        a,
        b,
        bend,
        lit ? "rgba(196, 165, 116, 0.34)" : "rgba(196, 165, 116, 0.12)",
        lit ? 1.3 : 1
      );
    });

    LINKS.forEach(function (link, index) {
      const a = nodes[link.a];
      const b = nodes[link.b];
      const lit = !activeRegion || activeRegion === link.a || activeRegion === link.b;
      const hot =
        pulsing && (pulseIds.indexOf(link.a) !== -1 || pulseIds.indexOf(link.b) !== -1);
      drawCurve(
        a,
        b,
        (index % 2 === 0 ? 1 : -1) * (compact ? 10 : 18),
        hot
          ? "rgba(243, 239, 230, 0.8)"
          : lit
            ? "rgba(196, 165, 116, 0.62)"
            : "rgba(196, 165, 116, 0.14)",
        hot ? 2.2 : lit ? 1.6 : 1
      );
    });

    REGION_IDS.forEach(function (id, index) {
      const a = nodes[id];
      const b = nodes.goal;
      const lit = nodeLit(id) || Boolean(goal);
      const hot = pulsing && pulseIds.indexOf(id) !== -1;
      const bend = (index - 1.5) * (compact ? 12 : 22);
      const color = hot
        ? "rgba(" + regions[id].rgb + ", 0.95)"
        : lit
          ? "rgba(" + regions[id].rgb + ", 0.72)"
          : "rgba(" + regions[id].rgb + ", 0.2)";
      const control = drawCurve(a, b, bend, color, hot ? 2.6 : 2);
      const tip = pointOnCurve(a, control, b, 0.86);
      drawArrow(tip, b, color);
      if (!reduceMotion) {
        const t = ((time / 1400) + index * 0.18) % 1;
        const bead = pointOnCurve(a, control, b, t);
        ctx.beginPath();
        ctx.fillStyle = "rgba(" + regions[id].rgb + ", 0.95)";
        ctx.arc(bead.x, bead.y, hot ? 3.4 : 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    hiddenNodes.forEach(function (node) {
      const point = nodes[node.id];
      ctx.beginPath();
      ctx.fillStyle = "rgba(196, 165, 116, 0.7)";
      ctx.arc(point.x, point.y, compact ? 2.4 : 3.2, 0, Math.PI * 2);
      ctx.fill();
    });

    projectedAnchors = {};
    REGION_IDS.forEach(function (id) {
      const point = nodes[id];
      const lit = nodeLit(id);
      const hot = pulsing && pulseIds.indexOf(id) !== -1;
      const radius =
        (tight ? 8 : compact ? 12 : 17) + (hot && !reduceMotion ? 2 : 0) + (habits[id].on ? 2 : 0);
      projectedAnchors[id] = { x: point.x, y: point.y };
      drawNode(point, radius, regions[id], lit, activeRegion === id, time);
      if (height > 170) {
        drawLabel(regions[id].name, point.x, point.y - radius - 12, lit);
      }
    });

    const goalPoint = nodes.goal;
    const goalRadius = tight ? 9 : compact ? 13 : 20;
    projectedAnchors.goal = { x: goalPoint.x, y: goalPoint.y };
    if (!reduceMotion && !tight) {
      const breath = 6 + Math.sin(time / 420) * 3;
      ctx.beginPath();
      ctx.strokeStyle = "rgba(243, 239, 230, 0.35)";
      ctx.lineWidth = 1.4;
      ctx.arc(goalPoint.x, goalPoint.y, goalRadius + breath + 8, 0, Math.PI * 2);
      ctx.stroke();
    }
    drawNode(
      goalPoint,
      goalRadius,
      { color: goal ? "#f3efe6" : "#c4a574", rgb: goal ? "243, 239, 230" : "196, 165, 116" },
      true,
      false,
      time
    );
    if (height > 140) {
      const label = goalLabel();
      const shown = label.length > 22 ? label.slice(0, 21) + "…" : label;
      drawLabel(shown, goalPoint.x, goalPoint.y - goalRadius - 14, true);
    }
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
    draw();
    requestAnimationFrame(tick);
  }

  function hitRegion(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    let best = null;
    let bestD = 36;
    REGION_IDS.concat(["goal"]).forEach(function (id) {
      const anchor = projectedAnchors[id];
      if (!anchor) {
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
    hint.textContent = region.name + " is open. Tap another node to switch.";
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
    app.classList.remove("is-open");
    panel.hidden = true;
    panelActions.hidden = true;
    hint.textContent = "Tap a node. The regions lead to your goal.";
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
      saveNotes();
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
    if (activeRegion) {
      renderLinks();
      syncHabitForm();
      renderNotes();
    }
    setStatus("Loaded the goal, notes, and habits from the file.");
  }

  function bindPointer() {
    canvas.addEventListener("pointerup", function (event) {
      const regionId = hitRegion(event.clientX, event.clientY);
      if (regionId === "goal") {
        goalInput.focus();
        return;
      }
      if (regionId) {
        showPanel(regionId);
      }
    });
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

  const matrix = document.getElementById("matrix");
  const matrixCtx = matrix.getContext("2d");

  function resizeMatrix() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    matrix.width = Math.max(1, Math.floor(window.innerWidth * dpr));
    matrix.height = Math.max(1, Math.floor(window.innerHeight * dpr));
    matrixCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function drawMatrix(time) {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const gap = width < 420 ? 26 : 34;
    const drift = reduceMotion ? 0 : time * 0.034;
    const shiftX = drift % gap;
    const shiftY = (drift * 0.7) % gap;
    const scan = reduceMotion ? -40 : ((time / 18) % (height + 80)) - 40;

    matrixCtx.clearRect(0, 0, width, height);
    matrixCtx.fillStyle = "#070706";
    matrixCtx.fillRect(0, 0, width, height);

    matrixCtx.strokeStyle = "rgba(196, 165, 116, 0.2)";
    matrixCtx.lineWidth = 1;
    matrixCtx.beginPath();
    for (let x = -gap + shiftX; x <= width + gap; x += gap) {
      matrixCtx.moveTo(x + 0.5, 0);
      matrixCtx.lineTo(x + 0.5, height);
    }
    for (let y = -gap + shiftY; y <= height + gap; y += gap) {
      matrixCtx.moveTo(0, y + 0.5);
      matrixCtx.lineTo(width, y + 0.5);
    }
    matrixCtx.stroke();

    matrixCtx.fillStyle = "rgba(196, 165, 116, 0.34)";
    for (let x = -gap + shiftX; x <= width + gap; x += gap) {
      for (let y = -gap + shiftY; y <= height + gap; y += gap) {
        matrixCtx.fillRect(x - 1.2, y - 1.2, 2.4, 2.4);
      }
    }

    if (!reduceMotion) {
      const band = matrixCtx.createLinearGradient(0, scan - 36, 0, scan + 36);
      band.addColorStop(0, "rgba(196, 165, 116, 0)");
      band.addColorStop(0.5, "rgba(196, 165, 116, 0.1)");
      band.addColorStop(1, "rgba(196, 165, 116, 0)");
      matrixCtx.fillStyle = band;
      matrixCtx.fillRect(0, scan - 36, width, 72);
    }
  }

  function tickMatrix(time) {
    drawMatrix(time || 0);
    if (!reduceMotion) {
      requestAnimationFrame(tickMatrix);
    }
  }

  window.addEventListener("resize", function () {
    resize();
    resizeMatrix();
    if (reduceMotion) {
      drawMatrix(0);
    }
  });

  goalInput.value = goal;
  refreshButtons();
  renderEcho();
  bindPointer();
  resize();
  resizeMatrix();
  tick();
  tickMatrix(0);
})();
