/* Матрица противоречий ТРИЗ: ядро (данные, таблица, панель приёмов, зависимые списки).
   Данные: data/triz-data.js (window.TRIZ_DATA), генерируется scripts/build_data.py.
   События и запуск: assets/app-ui.js. */
(function () {
  "use strict";

  var D = window.TRIZ_DATA;
  if (!D) {
    document.body.textContent = "Не удалось загрузить данные матрицы (data/triz-data.js).";
    return;
  }

  var N = D.parameters.length;
  var paramById = {};
  var princById = {};
  D.parameters.forEach(function (p) { paramById[p.id] = p; });
  D.principles.forEach(function (p) { princById[p.id] = p; });
  var disputedSet = new Set(D.disputed);

  var $ = function (id) { return document.getElementById(id); };
  var table = $("matrixTable");
  var wrap = $("matrixWrap");
  var selImprove = $("selImprove");
  var selWorsen = $("selWorsen");
  var filterInput = $("filterInput");
  var filterStatus = $("filterStatus");
  var panel = $("panel");
  var panelTitle = $("panelTitle");
  var panelBody = $("panelBody");
  var scrim = $("scrim");
  var banner = $("principleBanner");
  var bannerText = $("principleBannerText");

  var state = { selected: null, highlightPrinciple: null, visible: null };

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function cellKey(i, j) { return i + "-" + j; }

  function escapeHtml(s) {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function buildSelects() {
    selImprove.appendChild(new Option("Не выбрано", ""));
    D.parameters.forEach(function (p) {
      selImprove.appendChild(new Option(p.id + ". " + p.name, String(p.id)));
    });
    rebuildWorsenOptions();
  }

  /* Список «ухудшается» зависит от выбранного «улучшаем»: остаются только
     параметры с заполненной ячейкой. forceValue сохраняет значение и для
     пустой ячейки (клик по ячейке, ссылка #m, «Поменять местами») — такой
     пункт получает пометку и остаётся единственным «неактуальным» в списке.
     Без forceValue неактуальное текущее значение сбрасывается. */
  function rebuildWorsenOptions(forceValue) {
    var i = Number(selImprove.value);
    var cur = forceValue != null ? String(forceValue) : selWorsen.value;
    selWorsen.textContent = "";
    selWorsen.appendChild(new Option("Не выбрано", ""));
    D.parameters.forEach(function (p) {
      if (!i || D.matrix[cellKey(i, p.id)]) {
        selWorsen.appendChild(new Option(p.id + ". " + p.name, String(p.id)));
      }
    });
    if (cur && i && !D.matrix[cellKey(i, Number(cur))]) {
      if (forceValue != null) {
        var note = Number(cur) === i ? " — физическое противоречие" : " — типовых приёмов нет";
        selWorsen.appendChild(new Option(cur + ". " + paramById[Number(cur)].name + note, cur));
      } else {
        cur = "";
      }
    }
    selWorsen.value = cur;
  }

  function buildTable() {
    var thead = el("thead");
    var headRow = el("tr");
    var corner = el("th", "corner");
    corner.innerHTML =
      '<div class="corner-text"><b>Строки</b>: что улучшаем<br><b>Столбцы</b>: что ухудшается</div>';
    headRow.appendChild(corner);
    D.parameters.forEach(function (p) {
      var th = el("th");
      th.dataset.j = p.id;
      th.scope = "col";
      var btn = el("button", "colhead");
      btn.type = "button";
      btn.title = p.id + ". " + p.name;
      btn.innerHTML = '<span class="num">' + p.id + "</span>" + escapeHtml(p.short);
      th.appendChild(btn);
      headRow.appendChild(th);
    });
    thead.appendChild(headRow);
    table.appendChild(thead);

    var tbody = el("tbody");
    D.parameters.forEach(function (pi) {
      var tr = el("tr");
      tr.dataset.i = pi.id;
      var th = el("th");
      th.scope = "row";
      var rbtn = el("button", "rowhead");
      rbtn.type = "button";
      rbtn.title = pi.definition;
      rbtn.innerHTML = '<span class="num">' + pi.id + "</span>" + escapeHtml(pi.name);
      th.appendChild(rbtn);
      tr.appendChild(th);
      D.parameters.forEach(function (pj) {
        var td = el("td");
        td.dataset.i = pi.id;
        td.dataset.j = pj.id;
        var btn = el("button", "cell");
        btn.type = "button";
        var ids = D.matrix[cellKey(pi.id, pj.id)];
        if (ids) {
          btn.textContent = ids.join(" ");
          if (disputedSet.has(cellKey(pi.id, pj.id))) {
            var mark = el("span", "disputed-mark", "*");
            mark.title = "Ячейка расходится между источниками, см. docs/DATA.md";
            btn.appendChild(mark);
          }
          btn.setAttribute("aria-label",
            "Улучшить " + pi.name + ", ухудшается " + pj.name + ": приёмы " + ids.join(", "));
        } else {
          btn.classList.add("empty");
          btn.setAttribute("aria-label",
            pi.id === pj.id
              ? "Один и тот же параметр: физическое противоречие"
              : "Улучшить " + pi.name + ", ухудшается " + pj.name + ": типовых приёмов нет");
        }
        td.appendChild(btn);
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
  }

  function selectCell(i, j, opts) {
    opts = opts || {};
    state.selected = cellKey(i, j);
    selImprove.value = String(i);
    rebuildWorsenOptions(j);
    table.querySelectorAll("td.selected").forEach(function (td) { td.classList.remove("selected"); });
    var td = table.querySelector('td[data-i="' + i + '"][data-j="' + j + '"]');
    if (td) {
      td.classList.add("selected");
      if (opts.scroll) td.querySelector(".cell").scrollIntoView({ block: "nearest", inline: "nearest" });
    }
    renderCellPanel(i, j);
    openPanel();
    if (!opts.noHash) history.replaceState(null, "", "#m=" + i + "-" + j);
  }

  function principleCard(p, withMatrixLink) {
    var card = el("article", "p-card");
    var h = el("h3");
    h.appendChild(el("span", "num", String(p.id)));
    h.appendChild(el("span", null, p.name));
    card.appendChild(h);
    var ul = el("ul");
    p.subprinciples.forEach(function (s) { ul.appendChild(el("li", null, s)); });
    card.appendChild(ul);
    var ex = el("p", "example");
    ex.appendChild(el("b", null, "Пример: "));
    ex.appendChild(document.createTextNode(p.example));
    card.appendChild(ex);
    if (withMatrixLink) {
      var actions = el("div", "card-actions");
      var link = el("button", "linklike", "Показать все ячейки с этим приёмом");
      link.type = "button";
      link.addEventListener("click", function () { window.TrizUI.highlightPrinciple(p.id); });
      actions.appendChild(link);
      card.appendChild(actions);
    }
    return card;
  }

  function pairBlock(i, j) {
    var box = el("div", "pair");
    [["Улучшаем", i], ["Ухудшается", j]].forEach(function (pair) {
      var row = el("div", "row");
      row.appendChild(el("span", "tag", pair[0]));
      var val = el("span");
      val.appendChild(el("span", "num", pair[1] + ". "));
      val.appendChild(document.createTextNode(paramById[pair[1]].name));
      row.appendChild(val);
      box.appendChild(row);
    });
    return box;
  }

  function renderCellPanel(i, j) {
    panelTitle.textContent = "Приёмы для противоречия";
    panelBody.textContent = "";
    panelBody.appendChild(pairBlock(i, j));
    var key = cellKey(i, j);
    var ids = D.matrix[key];

    if (i === j) {
      panelBody.appendChild(el("p", "panel-note info",
        "Улучшать и ухудшать один и тот же параметр - это физическое противоречие. " +
        "Матрица для него не предназначена: попробуйте приёмы разделения."));
      var actions = el("div", "panel-actions");
      var sepBtn = el("button", "ghost", "Приёмы разделения");
      sepBtn.type = "button";
      sepBtn.addEventListener("click", function () { closePanel(); window.TrizUI.showTab("separation"); });
      actions.appendChild(sepBtn);
      panelBody.appendChild(actions);
      return;
    }

    if (disputedSet.has(key)) {
      panelBody.appendChild(el("p", "panel-note warn",
        "Эта ячейка расходится между источниками (помечена *). Набор приёмов - по triz40.com; " +
        "альтернативный вариант см. в docs/DATA.md репозитория."));
    }

    if (!ids) {
      panelBody.appendChild(el("p", "panel-note info",
        "В классической матрице для этой пары нет типовых приёмов. Это не значит, что решения нет: " +
        "попробуйте поменять параметры местами, уточнить формулировку противоречия " +
        "или перейти к физическому противоречию и приёмам разделения."));
      var actions2 = el("div", "panel-actions");
      var swap = el("button", "ghost", "Поменять местами");
      swap.type = "button";
      swap.addEventListener("click", function () { selectCell(j, i, { scroll: true }); });
      actions2.appendChild(swap);
      var sep = el("button", "ghost", "Приёмы разделения");
      sep.type = "button";
      sep.addEventListener("click", function () { closePanel(); window.TrizUI.showTab("separation"); });
      actions2.appendChild(sep);
      panelBody.appendChild(actions2);
      return;
    }

    var actions3 = el("div", "panel-actions");
    var swap2 = el("button", "ghost", "Поменять местами");
    swap2.type = "button";
    swap2.addEventListener("click", function () { selectCell(j, i, { scroll: true }); });
    actions3.appendChild(swap2);
    panelBody.appendChild(actions3);

    ids.forEach(function (id) { panelBody.appendChild(principleCard(princById[id], true)); });
  }

  function openPrinciplePanel(id) {
    var p = princById[id];
    panelTitle.textContent = "Приём " + p.id;
    panelBody.textContent = "";
    panelBody.appendChild(principleCard(p, true));
    openPanel();
    history.replaceState(null, "", "#p=" + id);
  }

  function openPanel() {
    panel.hidden = false;
    scrim.hidden = false;
    $("panelClose").focus();
  }

  function closePanel() {
    panel.hidden = true;
    scrim.hidden = true;
  }

  window.TrizCore = {
    D: D, N: N, paramById: paramById, princById: princById, disputedSet: disputedSet,
    $: $, table: table, wrap: wrap, selImprove: selImprove, selWorsen: selWorsen,
    filterInput: filterInput, filterStatus: filterStatus, panel: panel, scrim: scrim,
    banner: banner, bannerText: bannerText, state: state,
    el: el, cellKey: cellKey, buildSelects: buildSelects, rebuildWorsenOptions: rebuildWorsenOptions,
    buildTable: buildTable,
    selectCell: selectCell, principleCard: principleCard, openPrinciplePanel: openPrinciplePanel,
    openPanel: openPanel, closePanel: closePanel
  };
})();
