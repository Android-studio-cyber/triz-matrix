# Архив журнала работ (ранние сессии)

Дословный перенос ранних записей из docs/JOURNAL.md (2027-01-01, сессия
«сверка спорных ячеек по доступным копиям»): JOURNAL.md приблизился к
пределу объёма одного коммита (~14 КБ). Записи не переписывались.
Актуальный журнал — [docs/JOURNAL.md](JOURNAL.md).

## Предыдущие сессии (по истории git)

- `64f6d16` — страница интерактивной матрицы (index.html).
- `0f68e9c` — стили: справочная тема, светлая/тёмная, адаптив.
- `99a1c6c` — ядро UI: данные, таблица, панель приёмов (TrizCore).
- `dcc81b0`, `0147521` — интерфейс: вкладки, события, фильтр, подсветка, темы (TrizUI).
- `ad5cf9f` — README: описание, запуск, структура.
- `55d682a` — docs/DATA.md: источники, сверка, 29 спорных ячеек.
- `f84badb` — генератор данных: автозагрузка исходников по коммиту, проверки.

## 2027-01-01, сессия «завершение каркаса»

1. **Анализ состояния.** Клонирован репозиторий, изучены index.html, app.js,
   app-ui.js, build_data.py, docs/DATA.md. Выявлено недостающее: RU-модули
   `scripts/ru_parameters.py` и `scripts/ru_principles.py` (генератор их
   импортирует — сборка данных невозможна), `tests/smoke-test.js`,
   `.github/workflows/pages.yml`, `.gitignore`, `AGENTS.md`.
   Исходники magery-ai/triz-skill по коммиту `380c2d8` скачаны и проверены:
   39 параметров, 40 приёмов, 4 разделения (типы `time`, `space`, `condition`,
   `system level`).
2. **AGENTS.md.** Создан этот файл: архитектура, формат данных, правила, журнал.
3. **RU-модули.** Написаны `scripts/ru_parameters.py` (39 параметров: name,
   short, definition, aliases — названия по классической терминологии,
   совпадают с docs/DATA.md) и `scripts/ru_principles.py` (40 приёмов:
   name, subprinciples, example; SEPARATIONS_RU для типов time/space/
   condition/system level).
4. **Сборка данных.** `python3 scripts/build_data.py` — OK: параметров 39,
   приёмов 40, ячеек 1248, спорных 29, разделений 4 (все проверки скрипта
   прошли). Окружение: Python 3.13, Node 20.
5. **Коммит `355c7fc`.** `.gitignore`: `data/`, `node_modules/`, `package.json`,
   `package-lock.json` — сгенерированное и локальное не хранится в git.
6. **Смоук-тест.** Написан `tests/smoke-test.js`: сам поднимает HTTP-сервер,
   грузит страницу в jsdom (полифилы matchMedia/scrollIntoView) и гоняет
   28 проверок: данные (1–6), таблица (7–12), взаимодействие (13–28: панель,
   Esc, диагональ, пустая ячейка, фильтр, сброс, вкладки, поиск, подсветка
   приёма, разделения, тема, ссылки #m/#p). Прогон: **28/28 прошли**.
7. **CI/CD.** Написан `.github/workflows/pages.yml`: при пуше в main —
   сборка данных (Python 3.12), смоук-тест (Node 20 + jsdom), сборка `_site`
   (index.html, assets, data/triz-data.js, docs/DATA.md) и деплой через
   actions/upload-pages-artifact + actions/deploy-pages.
8. **Разделение модуля приёмов.** Единый `ru_principles.py` (21 КБ) не прошёл
   через подтверждение GitHub-записи (предел объёма карточки; 13,9 КБ проходит).
   Модуль разбит: `ru_principles.py` (приёмы 1–20 + SEPARATIONS_RU, импорт
   `PRINCIPLES_RU_21_40` и `.update()`) и `ru_principles_21_40.py` (приёмы 21–40).
   Импорт `PRINCIPLES_RU` в build_data.py не изменился. Пересборка и тест
   после разделения: OK, 28/28.
9. **Коммиты (все в main).** `1f12302` — ru_parameters.py; `7528a3d` —
   ru_principles.py (1–20 + разделения); `0e29226` — ru_principles_21_40.py;
   `36a06c7` — tests/smoke-test.js; `0dbf5b3` — .github/workflows/pages.yml;
   `9a604a9` — .gitignore (+`__pycache__/`); этот файл — AGENTS.md.
   Многофайловый push_files не отображается в подтверждении — использовать
   create_or_update_file по одному файлу (до ~14 КБ).
10. **Включение Pages.** Отдельного инструмента в плагине нет; в workflow добавлен
    `actions/configure-pages@v5` с `enablement: true` — Pages включается
    автоматически при первом прогоне (права `pages: write` в workflow есть).
11. **Исправление деплоя (`f1e0db5`).** Прогоны на `9a604a9` и `0c24b0a` упали
    на шаге configure-pages: «Create Pages site failed. Error: Resource not
    accessible by integration» — встроенный GITHUB_TOKEN не может включить Pages
    (пункт 10 не сработал). Схема заменена: сборка `_site` и публикация
    orphan-коммитом в ветку `gh-pages` (force-push, `.nojekyll`, права
    `contents: write`); Pages включается автоматически при появлении ветки.
    Прогон №4 — успех, сайт опубликован.
12. **Исправление скрытия панели (`8e1798c`).** Авторские `display: flex` у
    `#panel` и `.banner` перебивали UA-стиль атрибута `hidden`; в style.css
    добавлено `[hidden] { display: none !important; }`.
13. **Смоук-тест 29 (`c558b87`).** Проверки 13, 17, 25 усилены контролем
    фактической видимости через getComputedStyle; добавлена проверка 29 —
    клик «Закрыть» скрывает панель и подложку.
14. **README (`1ca057c`).** «28 проверок» → 29. Финальный прогон №7 — успех.
    Пункты 11–14 внесены в журнал постфактум следующей сессией по git и логам CI.

## 2027-01-01, сессия «проверка и документирование»

Задача: проверить проект end-to-end, доделать недостающее, всё задокументировать.

1. **Локальная проверка.** Клон; `python3 scripts/build_data.py` (Python 3.13.13,
   исходники скачаны по коммиту `380c2d8`) — OK: параметров 39, приёмов 40,
   ячеек 1248, спорных 29, разделений 4. `npm install jsdom` +
   `node tests/smoke-test.js` (Node 20.20.2) — **29/29 прошли**.
2. **CI и сайт.** «Deploy to GitHub Pages» №7 (коммит `1ca057c`) — success;
   «pages build and deployment» №4 (gh-pages `ee04339`) — success. Сайт
   <https://android-studio-cyber.github.io/triz-matrix/> отвечает 200, все
   4 вкладки и данные на месте. SHA-256 опубликованного `data/triz-data.js`
   совпадает с локальной сборкой (`e60f067f…`) — деплой воспроизводим.
3. **Код.** Прочитаны index.html, app.js, app-ui.js, style.css, build_data.py,
   smoke-test.js, pages.yml, docs/DATA.md. TODO/FIXME/заглушек нет; отсутствие
   `data/` в git — по проекту (генерируется, .gitignore). Недоделок в коде
   не найдено: функционально каркас завершён.
4. **Документация.** В журнал внесены коммиты `f1e0db5`–`1ca057c` (пункты 11–14
   предыдущей сессии); в «Архитектуре» исправлено «28 проверок» → 29; в README
   добавлен бейдж CI. Оформлено двумя коммитами в main (AGENTS.md, README).
5. **Вывод.** Проект завершён и работает: сборка, тесты, CI, Pages — зелёные.
   Осталось по плану: сверка 29 спорных ячеек по книге и слой АРИЗ.
