#!/usr/bin/env python3
"""Генерирует data/triz-data.js из исходников data/source/.

Источник чисел: magery-ai/triz-skill (MIT), коммит 380c2d8. Если файлов
data/source/ нет локально, скрипт скачивает их из репозитория источника
по фиксированному коммиту (нужен интернет только при первом запуске).
Значения ячеек - по triz40.com, сверка по pytriz и таблице Фонда Альтшуллера
(1973); спорные ячейки берутся из matrix-status.json. Русские названия
параметров и приёмов следуют классической терминологии; определения,
подприёмы и примеры - адаптация этого проекта (см. docs/DATA.md).

Запуск: python3 scripts/build_data.py
"""

import csv
import json
import urllib.request
from pathlib import Path

from ru_parameters import PARAMETERS_RU
from ru_principles import PRINCIPLES_RU, SEPARATIONS_RU

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "data" / "source"
OUT = ROOT / "data" / "triz-data.js"

SOURCE_COMMIT = "380c2d8735bb896f0e9a843480382238205f8171"
RAW_BASE = "https://raw.githubusercontent.com/magery-ai/triz-skill/" + SOURCE_COMMIT
SOURCE_FILES = {
    "contradiction-matrix.csv": "skills/triz/data/contradiction-matrix.csv",
    "matrix-status.json": "skills/triz/data/matrix-status.json",
    "matrix-discrepancies.md": "skills/triz/data/matrix-discrepancies.md",
    "parameters.json": "skills/triz/data/parameters.json",
    "principles.json": "skills/triz/data/principles.json",
    "separation.json": "skills/triz/data/separation.json",
    "LICENSE": "LICENSE",
}


def ensure_source():
    SOURCE.mkdir(parents=True, exist_ok=True)
    for name, repo_path in SOURCE_FILES.items():
        target = SOURCE / name
        if target.exists() and target.stat().st_size > 0:
            continue
        url = RAW_BASE + "/" + repo_path
        print(f"Скачиваю {name} ...")
        with urllib.request.urlopen(url, timeout=60) as resp:
            target.write_bytes(resp.read())


def load_matrix():
    matrix = {}
    with (SOURCE / "contradiction-matrix.csv").open(encoding="utf-8") as f:
        reader = csv.reader(f)
        header = next(reader)
        cols = [int(c) for c in header[1:]]
        assert cols == list(range(1, 40)), "ожидались столбцы 1..39"
        rows = 0
        for row in reader:
            i = int(row[0])
            rows += 1
            for j, cell in zip(cols, row[1:]):
                cell = cell.strip()
                if not cell:
                    continue
                ids = [int(x) for x in cell.split(";")]
                assert all(1 <= x <= 40 for x in ids), f"приём вне 1..40 в {i}-{j}"
                assert i != j, f"диагональ должна быть пустой: {i}-{j}"
                matrix[f"{i}-{j}"] = ids
    assert rows == 39, "ожидались 39 строк"
    return matrix


def main():
    ensure_source()
    src_params = json.loads((SOURCE / "parameters.json").read_text(encoding="utf-8"))
    src_princ = json.loads((SOURCE / "principles.json").read_text(encoding="utf-8"))
    status = json.loads((SOURCE / "matrix-status.json").read_text(encoding="utf-8"))
    sep = json.loads((SOURCE / "separation.json").read_text(encoding="utf-8"))

    assert [p["id"] for p in src_params["parameters"]] == list(range(1, 40))
    assert [p["id"] for p in src_princ["principles"]] == list(range(1, 41))
    assert set(PARAMETERS_RU) == set(range(1, 40))
    assert set(PRINCIPLES_RU) == set(range(1, 41))

    matrix = load_matrix()
    disputed = sorted(
        (k for k, v in status["cells"].items() if v == "disputed"),
        key=lambda k: tuple(map(int, k.split("-"))),
    )
    assert len(disputed) == 29, f"ожидались 29 спорных ячеек, найдено {len(disputed)}"

    parameters = []
    for i in range(1, 40):
        name, short, definition, aliases = PARAMETERS_RU[i]
        parameters.append({"id": i, "name": name, "short": short,
                           "definition": definition, "aliases": aliases})

    principles = []
    for i in range(1, 41):
        name, subprinciples, example = PRINCIPLES_RU[i]
        principles.append({"id": i, "name": name,
                           "subprinciples": subprinciples, "example": example})

    separations = []
    for s in sep["separations"]:
        name, question = SEPARATIONS_RU[s["type"]]
        separations.append({"name": name, "question": question,
                            "principleIds": s["principle_ids"]})

    data = {
        "meta": {
            "source": "https://github.com/magery-ai/triz-skill (MIT)",
            "sourceCommit": SOURCE_COMMIT,
            "cellValues": "triz40.com, сверка: pytriz 0.4.0 и таблица Фонда Альтшуллера (1973)",
            "note": "Сгенерировано scripts/build_data.py, не редактировать вручную. См. docs/DATA.md.",
        },
        "parameters": parameters,
        "principles": principles,
        "matrix": matrix,
        "disputed": disputed,
        "separations": separations,
    }

    filled = len(matrix)
    header = (
        "/* Матрица противоречий ТРИЗ: данные. СГЕНЕРИРОВАНО scripts/build_data.py,\n"
        "   не редактировать вручную. Числа: magery-ai/triz-skill (MIT), коммит "
        + SOURCE_COMMIT[:7] + ".\n"
        "   Заполненных ячеек: " + str(filled) + "; спорных: " + str(len(disputed))
        + ". Подробности: docs/DATA.md. */\n"
    )
    body = "window.TRIZ_DATA = " + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n"
    OUT.write_text(header + body, encoding="utf-8")
    print(f"OK: {OUT.relative_to(ROOT)} — параметров {len(parameters)}, приёмов {len(principles)}, "
          f"ячеек {filled}, спорных {len(disputed)}, разделений {len(separations)}")


if __name__ == "__main__":
    main()
