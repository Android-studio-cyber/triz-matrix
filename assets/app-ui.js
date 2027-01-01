/* Матрица противоречий ТРИЗ: интерфейс (вкладки, события, фильтр, подсветка, зависимые списки).
   Ядро: assets/app.js (window.TrizCore). */
(function () {
  "use strict";

  var C = window.TrizCore;
  if (!C) return;
  var D = C.D, N = C.N, princById = C.princById, state = C.state;
  var table = C.table, wrap = C.wrap, selImprove = C.selImprove, selWorsen = C.selWorsen;
  var filterInput = C.filterInput, filterStatus = C.filterStatus;
  var panel = C.panel, scrim = C.scrim, banner = C.banner, bannerText = C.bannerText;
  var el = C.el, cellKey = C.cellKey, $ = C.$;

  function showTab(name) {
    document.querySelectorAll('[role="tab"]').forEach(function (btn) {
      var active = btn.dataset.tab === name;
      btn.setAttribute("aria-selected", active ? "true" : "false");
      $("tab-" + btn.dataset.tab).hidden = !active;
    });
  }

  function highlightPrinciple(id) {
    clearHighlight();
    state.highlightPrinciple = id;
    showTab("matrix");
    C.closePanel();
    var count = 0;
    table.querySelectorAll("td").forEach(function (td) {
      var ids = D.matrix[cellKey(td.dataset.i, td.dataset.j)];
      if (ids && ids.indexOf(id) !== -1) {
        td.querySelector(".cell").classList.add("has-principle");
        count++;
      }
    });
    table.classList.add("principle-mode");
    bannerText.textContent = "Подсвечены ячейки с приёмом " + id + " «" + princById[id].name + "»: " + count + ".";
    banner.hidden = false;
    wrap.scrollTop = 0;
    wrap.scrollLeft = 0;
  }

  function clearHighlight() {
    state.highlightPrinciple = null;
    table.classList.remove("principle-mode");
    table.querySelectorAll(".cell.has-principle").forEach(function (c) { c.classList.remove("has-principle"); });
    banner.hidden = true;
  }

  function applyFilter() {
    var q = filterInput.value.trim().toLowerCase();
    var visible = null;
    if (q) {
      visible = new Set();
      D.parameters.forEach(function (p) {
        var hay = (p.name + " " + p.short + " " + (p.aliases || []).join(" ")).toLowerCase();
        if (hay.indexOf(q) !== -1 || String(p.id) === q) visible.add(p.id);
      });
    }
    state.visible = visible;
    table.querySelectorAll("tbody tr").forEach(function (tr) {
      tr.classList.toggle("filtered-out", !!visible && !visible.has(Number(tr.dataset.i)));
    });
    table.querySelectorAll("thead th[data-j]").forEach(function (th) {
      th.classList.toggle("filtered-out-col", !!visible && !visible.has(Number(th.dataset.j)));
    });
    table.querySelectorAll("td[data-j]").forEach(function (td) {
      td.classList.toggle("filtered-out-col", !!visible && !visible.has(Number(td.dataset.j)));
    });
    filterStatus.textContent = visible
      ? "Показано параметров: " + visible.size + " из " + N + (visible.size ? "" : ". Ничего не найдено, измените запрос.")
      : "";
  }

  var hlNodes = [];

  function clearCrosshair() {
    hlNodes.forEach(function (n) { n.classList.remove("hl"); });
    hlNodes = [];
  }

  function crosshair(i, j) {
    clearCrosshair();
    if (i) {
      table.querySelectorAll('td[data-i="' + i + '"]').forEach(function (n) { n.classList.add("hl"); hlNodes.push(n); });
      var rh = table.querySelector('tbody tr[data-i="' + i + '"] th');
      if (rh) { rh.classList.add("hl"); hlNodes.push(n); }
    }
    if (j) {
      table.querySelectorAll('td[data-j="' + j + '"]').forEach(function (n) { n.classList.add("hl"); hlNodes.push(n); });
      var ch = table.querySelector('thead th[data-j="' + j + '"]');
      if (ch) { ch.classList.add("hl"); hlNodes.push(ch); }
    }
  }

  function buildPrinciples() {
    var grid = $("principlesGrid");
    D.principles.forEach(function (p) {
      var card = C.principleCard(p, true);
      card.dataset.pid = p.id;
      card.dataset.search = (p.id + " " + p.name + " " + p.subprinciples.join(" ") + " " + p.example).toLowerCase();
      grid.appendChild(card);
    });
    $("principleSearch").addEventListener("input", function () {
      var q = this.value.trim().toLowerCase();
      var shown = 0;
      grid.querySelectorAll(".p-card").forEach(function (card) {
        var ok = !q || card.dataset.search.indexOf(q) !== -1;
        card.hidden = !ok;
        if (ok) shown++;
      });
      $("principlesStatus").textContent = q ? "Найдено приёмов: " + shown + " из 40" : "";
    });
  }

  function buildSeparations() {
    var grid = $("separationGrid");
    D.separations.forEach(function (s) {
      var card = el("article", "sep-card");
      card.appendChild(el("h3", null, s.name));
      card.appendChild(el("p", "question", s.question));
      var chips = el("div", "chips");
      s.principleIds.forEach(function (id) {
        var chip = el("button", "chip", id + " " + princById[id].name);
        chip.type = "button";
        chip.title = "Открыть приём " + id;
        chip.addEventListener("click", function () { C.openPrinciplePanel(id); });
        chips.appendChild(chip);
      });
      card.appendChild(chips);
      grid.appendChild(card);
    });
  }

  function initTheme() {
    $("themeToggle").addEventListener("click", function () {
      var next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      localStorage.setItem("triz-theme", next);
    });
  }

  function maybeSelectFromControls() {
    var i = Number(selImprove.value), j = Number(selWorsen.value);
    if (i && j) C.selectCell(i, j, { scroll: true });
  }

  function bindEvents() {
    document.querySelectorAll('[role="tab"]').forEach(function (btn) {
      btn.addEventListener("click", function () { showTab(btn.dataset.tab); });
    });

    table.addEventListener("click", function (e) {
      var cell = e.target.closest(".cell");
      if (cell) {
        var td = cell.closest("td");
        C.selectCell(Number(td.dataset.i), Number(td.dataset.j));
        return;
      }
      var rowhead = e.target.closest(".rowhead");
      if (rowhead) {
        selImprove.value = rowhead.closest("tr").dataset.i;
        C.rebuildWorsenOptions();
        maybeSelectFromControls();
        return;
      }
      var colhead = e.target.closest(".colhead");
      if (colhead) {
        C.rebuildWorsenOptions(colhead.closest("th").dataset.j);
        maybeSelectFromControls();
      }
    });

    table.addEventListener("mouseover", function (e) {
      var td = e.target.closest("td");
      if (td) { crosshair(td.dataset.i, td.dataset.j); return; }
      var th = e.target.closest("th");
      if (th && th.dataset.j) crosshair(null, th.dataset.j);
      else if (th && th.closest("tbody")) crosshair(th.closest("tr").dataset.i, null);
    });
    table.addEventListener("mouseleave", clearCrosshair);

    table.addEventListener("keydown", function (e) {
      var cell = e.target.closest(".cell");
      if (!cell) return;
      var dirs = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
      var d = dirs[e.key];
      if (!d) return;
      e.preventDefault();
      var td = cell.closest("td");
      var i = Number(td.dataset.i), j = Number(td.dataset.j);
      for (var step = 0; step < N; step++) {
        i += d[0]; j += d[1];
        if (i < 1 || i > N || j < 1 || j > N) return;
        if (state.visible && (!state.visible.has(i) || !state.visible.has(j))) continue;
        var next = table.querySelector('td[data-i="' + i + '"][data-j="' + j + '"] .cell');
        if (next) { next.focus(); next.scrollIntoView({ block: "nearest", inline: "nearest" }); return; }
      }
    });

    selImprove.addEventListener("change", function () {
      C.rebuildWorsenOptions();
      maybeSelectFromControls();
    });
    selWorsen.addEventListener("change", maybeSelectFromControls);
    filterInput.addEventListener("input", applyFilter);

    $("resetBtn").addEventListener("click", function () {
      filterInput.value = "";
      applyFilter();
      clearHighlight();
      selImprove.value = "";
      selWorsen.value = "";
      C.rebuildWorsenOptions();
      state.selected = null;
      table.querySelectorAll("td.selected").forEach(function (td) { td.classList.remove("selected"); });
      C.closePanel();
      history.replaceState(null, "", location.pathname + location.search);
    });

    $("principleBannerClear").addEventListener("click", clearHighlight);
    $("panelClose").addEventListener("click", C.closePanel);
    scrim.addEventListener("click", C.closePanel);
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !panel.hidden) C.closePanel();
    });
  }

  function applyHash() {
    var h = location.hash;
    var m = h.match(/^#m=(\d+)-(\d+)$/);
    if (m) {
      var i = Number(m[1]), j = Number(m[2]);
      if (i >= 1 && i <= N && j >= 1 && j <= N) {
        showTab("matrix");
        C.selectCell(i, j, { scroll: true, noHash: true });
        return;
      }
    }
    var p = h.match(/^#p=(\d+)$/);
    if (p && princById[Number(p[1])]) C.openPrinciplePanel(Number(p[1]));
  }

  window.TrizUI = { showTab: showTab, highlightPrinciple: highlightPrinciple };

  C.buildSelects();
  C.buildTable();
  buildPrinciples();
  buildSeparations();
  bindEvents();
  initTheme();
  applyHash();
  window.addEventListener("hashchange", applyHash);
})();
