(function () {
  const SVG_NS = "http://www.w3.org/2000/svg";
  const reduceMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  const regions = {
    school: {
      name: "School",
      color: "#5eead4",
      kicker: "Learning",
      body: "This region is for classes, practice, and finished school work. It is a place to keep progress in view and decide what to study next.",
      extra:
        "First Model Lab is a finished course project: a step-by-step lab for looking at data, cleaning it, picking clues, teaching a model, and testing one day.",
      nodes: [
        [118, 118],
        [142, 104],
        [96, 142],
        [128, 146],
        [156, 132],
        [108, 172],
        [148, 168],
        [86, 168],
        [132, 196],
        [164, 188],
      ],
      hit: { cx: 124, cy: 148, rx: 58, ry: 62 },
    },
    money: {
      name: "Money",
      color: "#fbbf24",
      kicker: "Choices",
      body: "This region is for everyday money choices: planning, tracking, and deciding what comes next.",
      extra: "",
      nodes: [
        [242, 118],
        [218, 104],
        [264, 142],
        [232, 146],
        [204, 132],
        [252, 172],
        [212, 168],
        [274, 168],
        [228, 196],
        [196, 188],
      ],
      hit: { cx: 236, cy: 148, rx: 58, ry: 62 },
    },
    health: {
      name: "Health",
      color: "#fb7185",
      kicker: "Wellbeing",
      body: "This region is for sleep, movement, food, and rest. It is a reminder to notice the small routines that help you feel well.",
      extra: "",
      nodes: [
        [112, 248],
        [88, 236],
        [136, 236],
        [100, 270],
        [128, 268],
        [156, 258],
        [92, 300],
        [124, 298],
        [150, 292],
        [116, 326],
      ],
      hit: { cx: 122, cy: 278, rx: 56, ry: 64 },
    },
    plans: {
      name: "Plans",
      color: "#c4b5fd",
      kicker: "Next steps",
      body: "This region is for goals, ideas, and the next small action. Use it to hold what you want to do later and turn one piece into a plan.",
      extra: "",
      nodes: [
        [248, 248],
        [272, 236],
        [224, 236],
        [260, 270],
        [232, 268],
        [204, 258],
        [268, 300],
        [236, 298],
        [210, 292],
        [244, 326],
      ],
      hit: { cx: 238, cy: 278, rx: 56, ry: 64 },
    },
  };

  const hub = [
    [180, 168, "core"],
    [180, 214, "core"],
    [180, 258, "core"],
    [158, 214, "core"],
    [202, 214, "core"],
  ];

  const edgesEl = document.getElementById("edges");
  const nodesEl = document.getElementById("nodes");
  const signalsEl = document.getElementById("signals");
  const hitsEl = document.getElementById("hits");
  const app = document.querySelector(".app");
  const panel = document.getElementById("panel");
  const panelTitle = document.getElementById("panel-title");
  const panelKicker = document.getElementById("panel-kicker");
  const panelBody = document.getElementById("panel-body");
  const panelExtra = document.getElementById("panel-extra");
  const hint = document.getElementById("hint");
  const closeBtn = document.getElementById("panel-close");
  const regionButtons = Array.from(document.querySelectorAll(".region-btn"));

  const nodeRecords = [];
  const edgeRecords = [];
  let activeRegion = null;
  let signalTimer = 0;

  function el(name, attrs) {
    const node = document.createElementNS(SVG_NS, name);
    Object.entries(attrs || {}).forEach(function (pair) {
      node.setAttribute(pair[0], pair[1]);
    });
    return node;
  }

  function key(point) {
    return point[0] + "," + point[1];
  }

  function addNode(x, y, regionId, color) {
    const circle = el("circle", {
      class: "node",
      cx: String(x),
      cy: String(y),
      r: regionId === "core" ? "5.2" : "4.4",
      fill: color,
      "data-region": regionId,
    });
    nodesEl.appendChild(circle);
    nodeRecords.push({
      el: circle,
      x: x,
      y: y,
      region: regionId,
      color: color,
    });
  }

  function connect(a, b, regionId, color) {
    const path = el("path", {
      class: "edge",
      d: "M" + a.x + " " + a.y + " L" + b.x + " " + b.y,
      "data-region": regionId,
      stroke: color,
    });
    edgesEl.appendChild(path);
    edgeRecords.push({
      el: path,
      from: a,
      to: b,
      region: regionId,
      color: color,
    });
  }

  function nearest(list, target, count) {
    return list
      .filter(function (item) {
        return item !== target;
      })
      .map(function (item) {
        const dx = item.x - target.x;
        const dy = item.y - target.y;
        return { item: item, d: dx * dx + dy * dy };
      })
      .sort(function (a, b) {
        return a.d - b.d;
      })
      .slice(0, count)
      .map(function (entry) {
        return entry.item;
      });
  }

  function buildNetwork() {
    const byRegion = {};

    Object.keys(regions).forEach(function (id) {
      byRegion[id] = [];
      regions[id].nodes.forEach(function (point) {
        addNode(point[0], point[1], id, regions[id].color);
        byRegion[id].push(nodeRecords[nodeRecords.length - 1]);
      });
    });

    hub.forEach(function (point) {
      addNode(point[0], point[1], "core", "#93c5fd");
    });
    const coreNodes = nodeRecords.filter(function (node) {
      return node.region === "core";
    });

    Object.keys(byRegion).forEach(function (id) {
      const group = byRegion[id];
      group.forEach(function (node) {
        nearest(group, node, 3).forEach(function (other) {
          if (key([node.x, node.y]) < key([other.x, other.y])) {
            connect(node, other, id, regions[id].color);
          }
        });
      });
      nearest(group, coreNodes[1], 2).forEach(function (node) {
        connect(node, nearest(coreNodes, node, 1)[0], id, regions[id].color);
      });
    });

    coreNodes.forEach(function (node, index) {
      if (index < coreNodes.length - 1) {
        connect(node, coreNodes[index + 1], "core", "#93c5fd");
      }
    });
    connect(coreNodes[3], coreNodes[1], "core", "#93c5fd");
    connect(coreNodes[4], coreNodes[1], "core", "#93c5fd");

    Object.keys(regions).forEach(function (id) {
      const hit = regions[id].hit;
      const area = el("ellipse", {
        class: "hit",
        cx: String(hit.cx),
        cy: String(hit.cy),
        rx: String(hit.rx),
        ry: String(hit.ry),
        tabindex: "0",
        role: "button",
        "aria-label": regions[id].name + " region",
        "data-region": id,
      });
      hitsEl.appendChild(area);
    });
  }

  function setLit(regionId) {
    nodeRecords.forEach(function (node) {
      const lit =
        !regionId || node.region === regionId || node.region === "core";
      node.el.classList.toggle("is-lit", Boolean(regionId) && lit);
      node.el.setAttribute(
        "opacity",
        !regionId || lit ? "1" : "0.22"
      );
    });

    edgeRecords.forEach(function (edge) {
      const lit =
        !regionId || edge.region === regionId || edge.region === "core";
      edge.el.classList.toggle("is-lit", Boolean(regionId) && lit);
      edge.el.setAttribute("opacity", !regionId || lit ? "1" : "0.12");
    });
  }

  function showPanel(regionId) {
    const region = regions[regionId];
    activeRegion = regionId;
    app.classList.add("is-open");
    panel.hidden = false;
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
    hint.textContent = region.name + " is lit.";
    regionButtons.forEach(function (button) {
      button.classList.toggle(
        "is-active",
        button.getAttribute("data-region") === regionId
      );
    });
    setLit(regionId);
  }

  function clearPanel() {
    activeRegion = null;
    app.classList.remove("is-open");
    panel.hidden = true;
    hint.textContent = "Tap a glowing region to see what it is for.";
    regionButtons.forEach(function (button) {
      button.classList.remove("is-active");
    });
    setLit(null);
  }

  function spawnSignal() {
    if (reduceMotion || edgeRecords.length === 0) {
      return;
    }
    const pool = edgeRecords.filter(function (edge) {
      return !activeRegion || edge.region === activeRegion || edge.region === "core";
    });
    const edge = pool[Math.floor(Math.random() * pool.length)];
    const pulse = el("circle", {
      class: "signal",
      r: "2.6",
      fill: edge.color,
    });
    signalsEl.appendChild(pulse);

    const start = performance.now();
    const duration = 700 + Math.random() * 500;
    const reverse = Math.random() > 0.5;
    const from = reverse ? edge.to : edge.from;
    const to = reverse ? edge.from : edge.to;

    function frame(now) {
      const t = Math.min(1, (now - start) / duration);
      const x = from.x + (to.x - from.x) * t;
      const y = from.y + (to.y - from.y) * t;
      pulse.setAttribute("cx", String(x));
      pulse.setAttribute("cy", String(y));
      pulse.setAttribute("opacity", String(1 - t * 0.15));
      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        pulse.remove();
      }
    }

    requestAnimationFrame(frame);
  }

  function bind() {
    hitsEl.addEventListener("click", function (event) {
      const target = event.target.closest("[data-region]");
      if (target) {
        showPanel(target.getAttribute("data-region"));
      }
    });

    hitsEl.addEventListener("keydown", function (event) {
      if (event.key !== "Enter" && event.key !== " ") {
        return;
      }
      const target = event.target.closest("[data-region]");
      if (!target) {
        return;
      }
      event.preventDefault();
      showPanel(target.getAttribute("data-region"));
    });

    regionButtons.forEach(function (button) {
      button.addEventListener("click", function () {
        showPanel(button.getAttribute("data-region"));
      });
    });

    closeBtn.addEventListener("click", clearPanel);
  }

  buildNetwork();
  bind();
  setLit(null);

  if (!reduceMotion) {
    signalTimer = window.setInterval(spawnSignal, 180);
    spawnSignal();
  }

  window.addEventListener("pagehide", function () {
    window.clearInterval(signalTimer);
  });
})();
