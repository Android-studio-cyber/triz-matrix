/* Смоук-тест страницы матрицы ТРИЗ: 33 проверки на jsdom.
   Сам поднимает локальный HTTP-сервер, загружает index.html со скриптами
   и гоняет проверки данных, таблицы и интерфейса.
   Запуск: npm install jsdom && node tests/smoke-test.js
   Код выхода 0 — все проверки прошли, 1 — есть провалы. */
"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const ROOT = path.resolve(__dirname, "..");
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
};

let passed = 0;
let failed = 0;
function check(n, name, ok, detail) {
  if (ok) {
    passed++;
    console.log("  ✓ " + n + ". " + name);
  } else {
    failed++;
    console.log("  ✗ " + n + ". " + name + (detail ? " — " + detail : ""));
  }
}

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent(req.url.split("?")[0]);
      const rel = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
      const file = path.join(ROOT, rel);
      if (!file.startsWith(ROOT) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
        res.writeHead(404);
        res.end("not found");
        return;
      }
      res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" });
      res.end(fs.readFileSync(file));
    });
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

async function main() {
  if (!fs.existsSync(path.join(ROOT, "data", "triz-data.js"))) {
    console.error("Нет data/triz-data.js. Сначала: python3 scripts/build_data.py");
    process.exit(1);
  }
  const server = await startServer();
  const port = server.address().port;
  const base = "http://127.0.0.1:" + port + "/";

  const dom = await JSDOM.fromURL(base, {
    resources: "usable",
    runScripts: "dangerously",
    pretendToBeVisual: true,
    beforeParse(window) {
      window.matchMedia = () => ({
        matches: false,
        addEventListener() {}, removeEventListener() {},
        addListener() {}, removeListener() {},
      });
      window.Element.prototype.scrollIntoView = function () {};
    },
  });
  const window = dom.window;
  const document = window.document;

  await new Promise((resolve) => {
    if (document.readyState === "complete") resolve();
    else window.addEventListener("load", resolve);
  });
  await new Promise((r) => setTimeout(r, 100));

  const D = window.TRIZ_DATA;
  const C = window.TrizCore;
  const $ = (id) => document.getElementById(id);
  const disp = (el) => window.getComputedStyle(el).display;
  const fire = (el, type) => el.dispatchEvent(new window.Event(type, { bubbles: true }));
  const click = (el) => el.click();
  const cellBtn = (i, j) => document.querySelector('td[data-i="' + i + '"][data-j="' + j + '"] .cell');

  console.log("Смоук-тест матрицы ТРИЗ (" + base + ")");

  /* Данные: 1–6 */
  check(1, "данные загружены (window.TRIZ_DATA)", !!D);
  if (!D || !C) {
    console.error("Данные или ядро не загрузились — дальше проверки невозможны.");
    finish();
    return;
  }
  check(2, "39 параметров", D.parameters.length === 39, "получено " + D.parameters.length);
  check(3, "40 приёмов", D.principles.length === 40, "получено " + D.principles.length);
  const cellCount = Object.keys(D.matrix).length;
  check(4, "1248 заполненных ячеек", cellCount === 1248, "получено " + cellCount);
  check(5, "29 спорных ячеек", D.disputed.length === 29, "получено " + D.disputed.length);
  check(6, "4 приёма разделения", D.separations.length === 4, "получено " + D.separations.length);

  /* Таблица: 7–12 */
  check(7, "списки выбора: по 40 пунктов (39 + «Не выбрано»)",
    $("selImprove").options.length === 40 && $("selWorsen").options.length === 40);
  check(8, "шапка: 40 столбцов (угол + 39)",
    document.querySelectorAll("#matrixTable thead th").length === 40);
  check(9, "39 строк тела таблицы",
    document.querySelectorAll("#matrixTable tbody tr").length === 39);
  check(10, "1521 ячейка (39×39)",
    document.querySelectorAll("#matrixTable tbody td").length === 1521);
  const ids141 = D.matrix["14-1"];
  check(11, "ячейка 14-1 показывает приёмы из данных",
    !!ids141 && cellBtn(14, 1).textContent.trim() === ids141.join(" "),
    "ожидалось «" + (ids141 || []).join(" ") + "», видно «" + cellBtn(14, 1).textContent.trim() + "»");
  check(12, "29 значков * в таблице",
    document.querySelectorAll("#matrixTable .disputed-mark").length === 29);

  /* Взаимодействие: 13–29 */
  click(cellBtn(14, 1));
  check(13, "клик по ячейке открывает панель", $("panel").hidden === false && disp($("panel")) !== "none");
  check(14, "в панели столько карточек, сколько приёмов в ячейке",
    $("panelBody").querySelectorAll(".p-card").length === ids141.length);
  check(15, "списки выбора отражают ячейку (14 / 1)",
    $("selImprove").value === "14" && $("selWorsen").value === "1");
  check(16, "адресная ссылка #m=14-1", window.location.hash === "#m=14-1",
    "получено " + window.location.hash);

  document.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  check(17, "Esc закрывает панель", $("panel").hidden === true && disp($("panel")) === "none",
    "display=" + disp($("panel")));

  click(cellBtn(5, 5));
  const diagNote = $("panelBody").textContent.indexOf("физическое противоречие") !== -1;
  const diagBtn = Array.from($("panelBody").querySelectorAll("button"))
    .some((b) => b.textContent === "Приёмы разделения");
  check(18, "диагональ: физическое противоречие + кнопка разделений", diagNote && diagBtn);
  C.closePanel();

  let emptyPair = null;
  for (let i = 1; i <= 39 && !emptyPair; i++) {
    for (let j = 1; j <= 39; j++) {
      if (i !== j && !D.matrix[i + "-" + j]) { emptyPair = [i, j]; break; }
    }
  }
  click(cellBtn(emptyPair[0], emptyPair[1]));
  const swapBtn = Array.from($("panelBody").querySelectorAll("button"))
    .find((b) => b.textContent === "Поменять местами");
  if (swapBtn) click(swapBtn);
  check(19, "пустая ячейка: «Поменять местами» меняет списки",
    !!swapBtn && $("selImprove").value === String(emptyPair[1]) && $("selWorsen").value === String(emptyPair[0]));
  C.closePanel();

  $("filterInput").value = "скорость";
  fire($("filterInput"), "input");
  const expectedVisible = D.parameters.filter((p) => {
    const hay = (p.name + " " + p.short + " " + (p.aliases || []).join(" ")).toLowerCase();
    return hay.indexOf("скорость") !== -1 || String(p.id) === "скорость";
  }).length;
  const shownRows = document.querySelectorAll("#matrixTable tbody tr:not(.filtered-out)").length;
  check(20, "фильтр «скорость»: видимых строк " + expectedVisible,
    shownRows === expectedVisible, "видно " + shownRows);

  click($("resetBtn"));
  check(21, "сброс очищает фильтр и выбор",
    $("filterInput").value === "" &&
    document.querySelectorAll("#matrixTable .filtered-out").length === 0 &&
    $("selImprove").value === "" && $("panel").hidden === true);

  click($("tabbtn-principles"));
  check(22, "вкладка «Приёмы»: 40 карточек",
    $("tab-principles").hidden === false &&
    $("principlesGrid").querySelectorAll(".p-card").length === 40);

  $("principleSearch").value = "дробление";
  fire($("principleSearch"), "input");
  const foundCards = Array.from($("principlesGrid").querySelectorAll(".p-card")).filter((c) => !c.hidden);
  check(23, "поиск «дробление» находит 1 приём", foundCards.length === 1,
    "найдено " + foundCards.length);
  $("principleSearch").value = "";
  fire($("principleSearch"), "input");

  window.TrizUI.highlightPrinciple(1);
  const expectedHl = Object.values(D.matrix).filter((ids) => ids.indexOf(1) !== -1).length;
  const hlCount = document.querySelectorAll("#matrixTable .cell.has-principle").length;
  check(24, "подсветка приёма 1: " + expectedHl + " ячеек + баннер",
    hlCount === expectedHl && $("principleBanner").hidden === false,
    "подсвечено " + hlCount);
  click($("principleBannerClear"));
  check(25, "сброс подсветки убирает баннер и метки",
    $("principleBanner").hidden === true && disp($("principleBanner")) === "none" &&
    document.querySelectorAll("#matrixTable .cell.has-principle").length === 0);

  click($("tabbtn-separation"));
  const sepCards = $("separationGrid").querySelectorAll(".sep-card").length;
  const chipCount = $("separationGrid").querySelectorAll(".chip").length;
  const expectedChips = D.separations.reduce((s, x) => s + x.principleIds.length, 0);
  check(26, "разделения: 4 карточки, " + expectedChips + " кнопок-приёмов",
    sepCards === 4 && chipCount === expectedChips,
    "карточек " + sepCards + ", chips " + chipCount);

  const themeBefore = document.documentElement.dataset.theme;
  click($("themeToggle"));
  const themeAfter = document.documentElement.dataset.theme;
  check(27, "переключатель темы меняет тему и запоминает её",
    themeAfter !== themeBefore && window.localStorage.getItem("triz-theme") === themeAfter);

  window.location.hash = "#p=1";
  window.dispatchEvent(new window.Event("hashchange"));
  check(28, "ссылка #p=1 открывает приём «Дробление»",
    $("panel").hidden === false && $("panelTitle").textContent === "Приём 1" &&
    $("panelBody").textContent.indexOf("Дробление") !== -1);

  click(cellBtn(14, 1));
  click($("panelClose"));
  check(29, "кнопка «Закрыть» скрывает панель и подложку",
    $("panel").hidden === true && disp($("panel")) === "none" && disp($("scrim")) === "none",
    "panel display=" + disp($("panel")) + ", scrim display=" + disp($("scrim")));

  /* Зависимый список «ухудшается»: 30–33. После проверки 29 выбрана ячейка 14-1. */
  const rowFilled = (i) => {
    const js = [];
    for (let j = 1; j <= 39; j++) if (D.matrix[i + "-" + j]) js.push(String(j));
    return js;
  };
  const worsenValues = () => Array.from($("selWorsen").options).map((o) => o.value).filter((v) => v !== "");
  const filled14 = rowFilled(14);
  const opts14 = worsenValues();
  check(30, "список «ухудшается» для 14: только заполненные ячейки (" + filled14.length + ")",
    opts14.length === filled14.length && opts14.every((v) => filled14.indexOf(v) !== -1),
    "пунктов " + opts14.length + ", ожидалось " + filled14.length);

  let emptyJ = 0;
  for (let j = 1; j <= 39; j++) {
    if (j !== 14 && j !== 5 && !D.matrix["14-" + j] && !D.matrix["5-" + j]) { emptyJ = j; break; }
  }
  click(cellBtn(14, emptyJ));
  const forcedOpt = Array.from($("selWorsen").options).find((o) => o.value === String(emptyJ));
  check(31, "клик по пустой ячейке сохраняет значение с пометкой «типовых приёмов нет»",
    $("selWorsen").value === String(emptyJ) && !!forcedOpt &&
    forcedOpt.textContent.indexOf("типовых приёмов нет") !== -1,
    "значение «" + $("selWorsen").value + "», пункт " + (forcedOpt ? "есть" : "отсутствует"));
  C.closePanel();

  $("selImprove").value = "5";
  fire($("selImprove"), "change");
  const filled5 = rowFilled(5);
  const opts5 = worsenValues();
  check(32, "смена «улучшаем» сбрасывает неактуальное «ухудшается» и перестраивает список",
    $("selWorsen").value === "" && opts5.length === filled5.length &&
    opts5.every((v) => filled5.indexOf(v) !== -1),
    "значение «" + $("selWorsen").value + "», пунктов " + opts5.length + ", ожидалось " + filled5.length);

  click($("resetBtn"));
  check(33, "сброс возвращает полный список «ухудшается» (40 пунктов)",
    $("selWorsen").options.length === 40, "пунктов " + $("selWorsen").options.length);

  finish();

  function finish() {
    console.log("\nИтог: " + passed + " прошло, " + failed + " провалено (всего " + (passed + failed) + ").");
    window.close();
    server.close();
    process.exit(failed ? 1 : 0);
  }
}

main().catch((err) => {
  console.error("Смоук-тест упал:", err);
  process.exit(1);
});
