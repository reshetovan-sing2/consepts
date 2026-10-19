import argparse
import re
import sys
from collections import defaultdict
from datetime import datetime
from pathlib import Path
from urllib.parse import urlsplit

FIELDS = {
    "types": [
        "Название",
        "Аудитория клиентов",
        "Запросы",
        "Подходы",
        "Форматы",
        "Позиционирование",
        "Основание",
        "Источники"
    ],
    "scenarios": [
        "Название",
        "Контекст",
        "Задача",
        "Препятствие",
        "Результат",
        "Типажи",
        "Основание",
        "Источники"
    ],
    "mechanics": [
        "Название",
        "Slug",
        "Действие",
        "Реакция",
        "Результат",
        "Сценарии",
        "Теги",
        "Этап подготовки",
        "Состояние публикации",
        "Адрес страницы",
        "Источники"
    ],
    "ideas": [
        "Название",
        "Описание",
        "Категория",
        "Связанные записи",
        "Источники",
        "Решение"
    ],
    "concepts": [
        "Название",
        "Slug",
        "Основной типаж",
        "Дополнительные типажи",
        "Сценарии",
        "Запланированные механики",
        "Реализованные механики",
        "Состав механик проверен",
        "Визуальное направление",
        "Этап разработки",
        "Состояние продажи",
        "Состояние публикации",
        "Путь к файлам",
        "Адрес портфолио",
        "Задача GitHub"
    ],
    "sources": [
        "Название",
        "Вид",
        "Адрес или путь",
        "Доступность",
        "Состояние разбора",
        "Полезные элементы",
        "Связанные записи"
    ],
    "history": [
        "Дата",
        "Концепт",
        "Событие",
        "Цена",
        "Валюта",
        "Версия",
        "Примечание"
    ]
}
PREFIX = {"types": "T", "scenarios": "S", "mechanics": "M", "ideas": "I", "concepts": "C", "sources": "SRC", "history": "EVT"}
BY_PREFIX = {value: key for key, value in PREFIX.items()}
STATES = {
    ("concepts", "Этап разработки"): {"идея", "выбран", "в работе", "проверка", "готов", "архив"},
    ("concepts", "Состояние продажи"): {"не выставлен", "в продаже", "продан"},
    ("concepts", "Состояние публикации"): {"не опубликован", "опубликован как концепт", "снят с показа", "опубликован как проект"},
    ("concepts", "Состав механик проверен"): {"да", "нет"},
    ("mechanics", "Этап подготовки"): {"идея", "проработка", "реализована", "проверена", "архив"},
    ("mechanics", "Состояние публикации"): {"не опубликована", "опубликована отдельно", "снята с показа"},
    ("sources", "Состояние разбора"): {"ожидается", "доступен, не разобран", "разобран"},
    ("ideas", "Решение"): {"рассмотреть", "использовать", "архив"},
    ("history", "Событие"): {"выставлен", "снят", "возвращён", "цена изменена", "продан"},
}
RELATIONS = {
    "Источники": {"sources"}, "Типажи": {"types"}, "Основной типаж": {"types"},
    "Дополнительные типажи": {"types"}, "Сценарии": {"scenarios"},
    "Запланированные механики": {"mechanics"}, "Реализованные механики": {"mechanics"},
    "Связанные записи": set(FIELDS) - {"history"}, "Концепт": {"concepts"},
}
Record = dict[str, str]
Catalog = dict[str, list[Record]]


class CatalogError(ValueError):
    pass


def parse_registry(text: str, kind: str) -> list[Record]:
    records = []
    current = None
    header = 0
    generated = False
    for number, line in enumerate(text.splitlines(), 1):
        if re.match(r"^#{1,6}\s*[A-Za-z]+-\d", line.lstrip()) and not re.fullmatch(r"## [A-Z]+-\d+\s*", line):
            raise CatalogError(f"{kind}:{number}: неверный заголовок записи")
        if line.startswith("## "):
            heading = line[3:].strip()
            if current is not None and header != 2:
                raise CatalogError(f"{kind}:{number}: отсутствует таблица записи")
            current = None
            header = 0
            if kind == "mechanics" and heading == "Использование в концептах":
                generated = True
            if re.fullmatch(r"[A-Z]+-\d+", heading):
                if generated:
                    raise CatalogError(f"{kind}:{number}: запись должна быть выше производного раздела")
                if not re.fullmatch(PREFIX[kind] + r"-\d{3,}", heading) or int(heading.split("-")[1]) < 1:
                    raise CatalogError(f"{kind}:{number}: неверный ID {heading}")
                current = {"id": heading}
                records.append(current)
            elif re.match(r"[A-Z]+-", heading):
                raise CatalogError(f"{kind}:{number}: неверный заголовок ID")
            continue
        if current is None:
            if line.lstrip().startswith('|') and (not generated or re.match(r"\|\s*Поле\s*\|", line.lstrip())):
                raise CatalogError(f"{kind}:{number}: таблица без заголовка записи")
            continue
        if not line.strip():
            continue
        if not line.startswith("|") or not line.rstrip().endswith("|"):
            raise CatalogError(f"{kind}:{number}: ожидалась строка таблицы")
        cells = [v.strip().replace("\\|", "|") for v in re.split(r"(?<!\\)\|", line.strip()[1:-1])]
        if len(cells) != 2:
            raise CatalogError(f"{kind}:{number}: требуется два столбца")
        if header == 0:
            if cells != ["Поле", "Значение"]:
                raise CatalogError(f"{kind}:{number}: неверная шапка таблицы")
            header = 1
        elif header == 1:
            if not all(re.fullmatch(r":?-{3,}:?", c) for c in cells):
                raise CatalogError(f"{kind}:{number}: неверный разделитель таблицы")
            header = 2
        else:
            key, value = cells
            if key in current or not key or not value:
                raise CatalogError(f"{kind}:{number}: повтор или пустое поле {key}")
            current[key] = value
    if current is not None and header != 2:
        raise CatalogError(f"{kind}: отсутствует таблица записи")
    return records


def load_catalog(root: Path) -> Catalog:
    catalog = {}
    for kind in FIELDS:
        path = root / "catalog" / f"{kind}.md"
        try:
            catalog[kind] = parse_registry(path.read_text(encoding="utf-8"), kind)
        except (OSError, UnicodeError, CatalogError) as exc:
            raise CatalogError(f"{path}: {exc}") from exc
    return catalog


def references(value: str) -> list[tuple[str, str]]:
    if value == "—":
        return []
    result = []
    for part in value.split(", "):
        match = re.fullmatch(r"\[([A-Z]+-\d{3,})\]\(([^)]+)\)", part)
        if not match:
            raise CatalogError("ожидалась ссылка на ID")
        result.append(match.groups())
    return result


def ids(value: str) -> list[str]:
    return [identity for identity, _ in references(value)]


def valid_url(value: str) -> bool:
    try:
        parsed = urlsplit(value)
        return bool(parsed.scheme in {"http", "https"} and parsed.hostname and not parsed.username and not parsed.password and not re.search(r"\s", value))
    except ValueError:
        return False


def validate(catalog: Catalog, root: Path) -> list[str]:
    errors = []
    known = {}
    usable = {}
    for kind, fields in FIELDS.items():
        usable[kind] = []
        if kind not in catalog:
            errors.append(f"{kind}: отсутствует реестр")
            continue
        for item in catalog[kind]:
            identity = item.get("id", "?")
            if identity in known:
                errors.append(f"{identity}: повтор ID")
            known[identity] = kind
            if not re.fullmatch(PREFIX[kind] + r"-\d{3,}", identity) or int(identity.split("-")[-1]) < 1:
                errors.append(f"{identity}: неверный ID")
                continue
            if set(item) != set(fields) | {"id"} or any(not isinstance(v, str) or not v.strip() or "\n" in v for v in item.values()):
                errors.append(f"{identity}: неполные, лишние или пустые поля")
                continue
            usable[kind].append(item)
    for kind, records in usable.items():
        seen_slugs = set()
        for item in records:
            identity = item["id"]
            if "Название" in item and item["Название"] == "—":
                errors.append(f"{identity}: требуется название")
            for field, value in item.items():
                if (kind, field) in STATES and value not in STATES[kind, field]:
                    errors.append(f"{identity}: недопустимое значение {field}")
                if field in RELATIONS:
                    try:
                        links = references(value)
                        if len(links) != len(set(i for i, _ in links)):
                            errors.append(f"{identity}: повтор связи {field}")
                        for target, link in links:
                            target_kind = known.get(target)
                            if target_kind not in RELATIONS[field] or link != f"{target_kind}.md#{target.lower()}":
                                errors.append(f"{identity}: неверная связь {field}: {target}")
                    except CatalogError:
                        errors.append(f"{identity}: неверный формат связи {field}")
                if field in {"Адрес портфолио", "Адрес страницы", "Задача GitHub"} and value != "—" and not valid_url(value):
                    errors.append(f"{identity}: неверный URL {field}")
            if "Slug" in item:
                slug = item["Slug"]
                if not re.fullmatch(r"[\w-]+", slug) or slug == "—" or slug in seen_slugs:
                    errors.append(f"{identity}: неверный или повторный slug")
                seen_slugs.add(slug)
            if kind == "concepts":
                try:
                    primary = ids(item["Основной типаж"])
                    if len(primary) != 1 or set(primary) & set(ids(item["Дополнительные типажи"])):
                        errors.append(f"{identity}: требуется один отдельный основной типаж")
                    if set(ids(item["Запланированные механики"])) & set(ids(item["Реализованные механики"])):
                        errors.append(f"{identity}: механика одновременно запланирована и реализована")
                except CatalogError:
                    pass
                path = item["Путь к файлам"]
                if path != "—":
                    resolved = (root / path).resolve()
                    if Path(path).is_absolute() or not resolved.is_relative_to(root.resolve()) or not resolved.exists():
                        errors.append(f"{identity}: путь к файлам отсутствует или выходит из репозитория")
                if item["Состояние публикации"].startswith("опубликован") and item["Адрес портфолио"] == "—":
                    errors.append(f"{identity}: опубликованному концепту нужен адрес")
                if item["Этап разработки"] == "архив" and item["Состояние продажи"] != "не выставлен":
                    errors.append(f"{identity}: продажа несовместима с архивом")
            if kind == "mechanics" and item["Состояние публикации"] == "опубликована отдельно" and item["Адрес страницы"] == "—":
                errors.append(f"{identity}: опубликованной механике нужен адрес")
    if errors:
        return errors
    timelines = defaultdict(list)
    for item in usable["history"]:
        identity = item["id"]
        try:
            stamp = datetime.fromisoformat(item["Дата"])
            if "T" not in item["Дата"] or stamp.utcoffset() is None:
                raise ValueError
        except ValueError:
            errors.append(f"{identity}: дата ISO 8601 должна содержать часовой пояс")
            continue
        if not re.fullmatch(r"[0-9a-fA-F]{40}", item["Версия"]):
            errors.append(f"{identity}: требуется полный SHA версии")
        price = item["Цена"]
        if item["Событие"] != "снят" or price != "—":
            if not re.fullmatch(r"[0-9]+", price) or int(price) < 1 or not re.fullmatch(r"[A-Z]{3}", item["Валюта"]):
                errors.append(f"{identity}: требуется положительная целая цена и валюта")
        timelines[ids(item["Концепт"])[0] if len(ids(item["Концепт"])) == 1 else "?"].append((stamp, item))
        if len(ids(item["Концепт"])) != 1:
            errors.append(f"{identity}: требуется один концепт события")
    for concept in usable["concepts"]:
        state = "не выставлен"
        previous = None
        for stamp, event in timelines.get(concept["id"], []):
            action = event["Событие"]
            allowed = (
                (action == "выставлен" and previous is None)
                or (action == "возвращён" and previous is not None and state == "не выставлен")
                or (action in {"снят", "цена изменена", "продан"} and state == "в продаже")
            )
            if state == "продан" or not allowed or (previous is not None and stamp <= previous):
                errors.append(f"{event['id']}: нарушен порядок событий")
            if action in {"выставлен", "возвращён"}:
                state = "в продаже"
            elif action == "снят":
                state = "не выставлен"
            elif action == "продан":
                state = "продан"
            previous = stamp
        if concept["Состояние продажи"] != state:
            errors.append(f"{concept['id']}: состояние продажи не соответствует истории")
    return errors


def text_cell(value: str) -> str:
    return value.replace("\\", "\\\\").replace("|", "\\|").replace("[", "\\[").replace("]", "\\]").replace("<", "&lt;").replace(">", "&gt;")


def link(label: str, target: str) -> str:
    return f"[{text_cell(label)}]({target.replace('(', '%28').replace(')', '%29')})"


def table(headers: list[str], rows: list[list[str]]) -> str:
    return "\n".join(["| " + " | ".join(headers) + " |", "| " + " | ".join(["---"] * len(headers)) + " |"] + ["| " + " | ".join(str(v) for v in row) + " |" for row in rows])


def render_summary(catalog: Catalog) -> str:
    concepts = [c for c in catalog["concepts"] if c["Этап разработки"] != "архив"]
    def count(field, value):
        return sum(c[field] == value for c in concepts)
    rows = [["Всего концептов без архива", len(concepts)]]
    for label, field, value in [
        ("Выбрано", "Этап разработки", "выбран"), ("В работе", "Этап разработки", "в работе"),
        ("На проверке", "Этап разработки", "проверка"), ("Готово", "Этап разработки", "готов"),
        ("Опубликовано как концепты", "Состояние публикации", "опубликован как концепт"),
        ("В продаже", "Состояние продажи", "в продаже"), ("Продано", "Состояние продажи", "продан"),
        ("Опубликовано как проекты", "Состояние публикации", "опубликован как проект"),
    ]:
        rows.append([label, count(field, value)])
    used = {m for c in catalog["concepts"] for m in ids(c["Реализованные механики"])}
    rows += [
        ["Типажей", len(catalog["types"])], ["Механик с подтверждённой реализацией", len(used)],
        ["Механик опубликовано отдельно", sum(m["Состояние публикации"] == "опубликована отдельно" for m in catalog["mechanics"])],
        ["Концептов с непроверенным составом механик", sum(c["Состав механик проверен"] == "нет" for c in concepts)],
        ["Источников", len(catalog["sources"])],
        ["Источников ожидается", sum(s["Состояние разбора"] == "ожидается" for s in catalog["sources"])],
        ["Источников ждут разбора", sum(s["Состояние разбора"] == "доступен, не разобран" for s in catalog["sources"])],
    ]
    result = [table(["Показатель", "Количество"], rows), "### По основным типажам"]
    type_rows = []
    for item in catalog["types"]:
        members = [c for c in concepts if ids(c["Основной типаж"]) == [item["id"]]]
        type_rows.append([
            link(item["Название"], f"catalog/types.md#{item['id'].lower()}"), len(members),
            sum(c["Этап разработки"] in {"выбран", "в работе", "проверка"} for c in members),
            sum(c["Этап разработки"] == "готов" for c in members),
            sum(c["Состояние публикации"] == "опубликован как концепт" for c in members),
            sum(c["Состояние публикации"] == "опубликован как проект" for c in members),
        ])
    result.append(table(["Типаж", "Всего", "В работе", "Готово", "Концепты в портфолио", "Проекты"], type_rows) if type_rows else "Типажи ещё не сформированы.")
    result.append("В работе по типажу: выбран, в работе или на проверке. Признаки готовности, продажи и публикации независимы; их нельзя складывать.")
    empty_types = [item for item in catalog["types"] if not any(ids(c["Основной типаж"]) == [item["id"]] and c["Этап разработки"] == "готов" for c in concepts)]
    result.append("Без готового концепта: " + (", ".join(link(t["Название"], f"catalog/types.md#{t['id'].lower()}") for t in empty_types) or "—") + ".")
    result.append("### Концепты")
    concept_rows = []
    for c in concepts:
        actual = ", ".join(link(m, f"catalog/mechanics.md#{m.lower()}") for m in ids(c["Реализованные механики"])) or "—"
        if c["Состав механик проверен"] == "нет":
            actual += " (не проверено)"
        name = link(c["Название"], f"catalog/concepts.md#{c['id'].lower()}")
        if c["Путь к файлам"] == "—":
            name += " · исходники не добавлены"
        concept_rows.append([name, text_cell(c["Этап разработки"]), text_cell(c["Состояние продажи"]), text_cell(c["Состояние публикации"]), actual])
    result.append(table(["Концепт", "Разработка", "Продажа", "Портфолио", "Реализованные механики"], concept_rows) if concept_rows else "Концепты ещё не выбраны. Черновики будут разобраны после загрузки исходных материалов.")
    return "\n\n".join(result) + "\n"


def render_usage(catalog: Catalog) -> str:
    rows = []
    for mechanic in catalog["mechanics"]:
        users = [c for c in catalog["concepts"] if mechanic["id"] in ids(c["Реализованные механики"])]
        concept_links = []
        for c in users:
            entry = link(c["id"], f"concepts.md#{c['id'].lower()}")
            if c["Состав механик проверен"] == "нет":
                entry += " (список уточняется)"
            concept_links.append(entry)
        page = link("Страница", mechanic["Адрес страницы"]) if mechanic["Состояние публикации"] == "опубликована отдельно" else "—"
        rows.append([link(mechanic["Название"], "#" + mechanic["id"].lower()), len(users), ", ".join(concept_links) or "—", page])
    return table(["Механика", "Концептов", "Где используется", "На сайте"], rows) + "\n" if rows else "Подтверждённых связей пока нет.\n"


def replace_section(text: str, start: str, end: str | None, body: str) -> str:
    lines = text.splitlines(keepends=True)
    starts = [i for i, line in enumerate(lines) if line.rstrip('\r\n') == start]
    ends = [i for i, line in enumerate(lines) if end and line.rstrip('\r\n') == end]
    if len(starts) != 1 or (end and len(ends) != 1):
        raise CatalogError(f"отсутствует или повторяется заголовок {start}")
    if end and ends[0] <= starts[0]:
        raise CatalogError(f"неверный порядок заголовков {start} и {end}")
    before = ''.join(lines[:starts[0] + 1]).rstrip('\r\n') + '\n'
    after = ''.join(lines[ends[0]:]) if end else ''
    return before + '\n' + body.rstrip() + ('\n\n' if end else '\n') + after


def sync(root: Path, check_only: bool) -> int:
    try:
        catalog = load_catalog(root)
        errors = validate(catalog, root)
        if errors:
            raise CatalogError("\n".join(errors))
        targets = [
            (root / "README.md", "## Сводка", "## Следующая работа", render_summary(catalog)),
            (root / "catalog" / "mechanics.md", "## Использование в концептах", None, render_usage(catalog)),
        ]
        updates = [(path, replace_section(path.read_text(encoding="utf-8"), start, end, body)) for path, start, end, body in targets]
        stale = [str(path) for path, content in updates if path.read_text(encoding="utf-8") != content]
        if check_only and stale:
            raise CatalogError("Устарела сводка: " + ", ".join(stale) + ". Выполни build.")
        if not check_only:
            for path, content in updates:
                if str(path) in stale:
                    path.write_text(content, encoding="utf-8")
        print("Проверка пройдена")
        return 0
    except (OSError, UnicodeError, CatalogError) as exc:
        print(str(exc), file=sys.stderr)
        return 1


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Проверка реестров и обновление сводки")
    parser.add_argument("command", choices=["build", "check"])
    arguments = parser.parse_args()
    raise SystemExit(sync(Path(__file__).resolve().parents[1], arguments.command == "check"))

