import contextlib
import copy
import io
import tempfile
import unittest
from pathlib import Path

from scripts.catalog import (
    CatalogError, load_catalog, parse_registry, render_summary,
    render_usage, sync, validate,
)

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
        "Задача GitHub",
        "Дата публикации",
        "Дата продажи",
        "Дата публикации проекта"
    ],
    "sources": [
        "Название",
        "Вид",
        "Адрес или путь",
        "Доступность",
        "Состояние разбора",
        "Полезные элементы",
        "Связанные записи"
    ]
}


def ref(identity, kind):
    return f"[{identity}]({kind}.md#{identity.lower()})"


def record(kind, identity, **values):
    result = {"id": identity, **dict.fromkeys(FIELDS[kind], "—")}
    result.update(values)
    return result


def make_catalog():
    catalog = {kind: [] for kind in FIELDS}
    catalog["types"] = [
        record("types", "T-001", Название="Взрослые"),
        record("types", "T-002", Название="Пары"),
    ]
    catalog["mechanics"] = [record(
        "mechanics", "M-001", Название="Выбор", Slug="choice",
        **{"Этап подготовки": "идея", "Состояние публикации": "не опубликована"},
    )]
    catalog["concepts"] = [record(
        "concepts", "C-001", Название="Демо", Slug="demo",
        **{
            "Основной типаж": ref("T-001", "types"),
            "Дополнительные типажи": ref("T-002", "types"),
            "Этап разработки": "готов", "Состояние продажи": "не выставлен",
            "Состояние публикации": "не опубликован",
            "Состав механик проверен": "да", "Дата публикации": "2026-10-01",
        },
    )]
    return catalog


def serialize(records):
    parts = ["# Реестр\n"]
    for item in records:
        parts.append(f"\n## {item['id']}\n\n| Поле | Значение |\n| --- | --- |\n")
        parts.extend(
            f"| {key} | {value.replace('|', chr(92) + '|')} |\n"
            for key, value in item.items() if key != "id"
        )
    return "".join(parts)


class CatalogTests(unittest.TestCase):
    def test_empty_registry_refers_to_current_plan(self):
        catalog = make_catalog()
        catalog["concepts"] = []
        summary = render_summary(catalog)
        self.assertIn("[PLAN.md](PLAN.md)", summary)
        self.assertNotIn("Концепты ещё не выбраны", summary)

    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        (self.root / "catalog").mkdir()
        self.catalog = make_catalog()
        self.write()

    def write(self):
        for kind, records in self.catalog.items():
            content = serialize(records)
            if kind == "mechanics":
                content += "\n## Использование в концептах\n\nСтарое\n"
            (self.root / "catalog" / f"{kind}.md").write_text(content)
        (self.root / "README.md").write_text(
            "# Начало\n\n## Сводка\n\nСтарое\n\n## Следующая работа\n\nСохранить этот текст.\n"
        )

    def run_sync(self, check=False):
        with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
            return sync(self.root, check_only=check)

    def test_primary_type_counts_once(self):
        summary = render_summary(self.catalog)
        self.assertIn("| Всего концептов без архива | 1 |", summary)
        self.assertIn("| [Взрослые](catalog/types.md#t-001) | 1 | 0 | 1 |", summary)
        self.assertIn("| [Пары](catalog/types.md#t-002) | 0 | 0 | 0 |", summary)

    def test_sold_project_remains_one_ready_concept(self):
        self.catalog["concepts"][0].update({
            "Состояние продажи": "продан", "Состояние публикации": "опубликован как проект",
            "Адрес портфолио": "https://example.com/portfolio/demo/",
            "Дата продажи": "2026-10-10", "Дата публикации проекта": "2026-10-15",
        })
        summary = render_summary(self.catalog)
        for label in ["Всего концептов без архива", "Готово", "Продано", "Опубликовано как проекты"]:
            self.assertIn(f"| {label} | 1 |", summary)

    def test_planned_mechanic_is_not_usage(self):
        concept = self.catalog["concepts"][0]
        concept["Запланированные механики"] = ref("M-001", "mechanics")
        self.assertNotIn("[C-001]", render_usage(self.catalog))
        concept["Запланированные механики"] = "—"
        concept["Реализованные механики"] = ref("M-001", "mechanics")
        self.assertEqual(render_usage(self.catalog).count("[C-001]"), 1)

    def test_unreviewed_mechanics_are_not_reported_as_absent(self):
        concept = self.catalog["concepts"][0]
        concept["Состав механик проверен"] = "нет"
        self.assertIn("не проверено", render_summary(self.catalog))
        concept["Состав механик проверен"] = "да"
        self.assertNotIn("не проверено", render_summary(self.catalog))

    def test_invalid_catalog_does_not_write(self):
        original = copy.deepcopy(self.catalog)
        for problem in ["duplicate", "missing_target", "anchor", "status", "file", "broken_table", "field"]:
            with self.subTest(problem=problem):
                self.catalog = copy.deepcopy(original)
                self.write()
                if problem == "duplicate":
                    self.catalog["types"].append(copy.deepcopy(self.catalog["types"][0]))
                elif problem == "missing_target":
                    self.catalog["concepts"][0]["Основной типаж"] = ref("T-999", "types")
                elif problem == "anchor":
                    self.catalog["concepts"][0]["Основной типаж"] = "[T-001](types.md#t-999)"
                elif problem == "status":
                    self.catalog["concepts"][0]["Этап разработки"] = "почти готов"
                elif problem == "field":
                    self.catalog["concepts"][0]["Неведомое поле"] = "да"
                self.write()
                if problem == "file":
                    (self.root / "catalog" / "types.md").unlink()
                if problem == "broken_table":
                    path = self.root / "catalog" / "concepts.md"
                    path.write_text(path.read_text().replace("| Slug | demo |", "| Slug | demo | extra |"))
                before = [(self.root / p).read_bytes() for p in ["README.md", "catalog/mechanics.md"]]
                self.assertEqual(self.run_sync(), 1)
                after = [(self.root / p).read_bytes() for p in ["README.md", "catalog/mechanics.md"]]
                self.assertEqual(before, after)

    def test_empty_mechanics_and_missing_unpublished_url(self):
        self.catalog["mechanics"] = []
        self.assertEqual(validate(self.catalog, self.root), [])
        self.assertNotIn("https://", render_usage(self.catalog))

    def test_published_record_requires_url(self):
        for kind, field, value in [
            ("concepts", "Состояние публикации", "опубликован как концепт"),
            ("mechanics", "Состояние публикации", "опубликована отдельно"),
        ]:
            with self.subTest(kind=kind):
                catalog = copy.deepcopy(self.catalog)
                catalog[kind][0][field] = value
                self.assertTrue(any(catalog[kind][0]["id"] in err for err in validate(catalog, self.root)))

    def test_markdown_value_with_escaped_pipe(self):
        self.catalog["types"][0]["Название"] = "Тревога | стресс"
        self.write()
        parsed = load_catalog(self.root)
        self.assertEqual(parsed["types"][0]["Название"], "Тревога | стресс")

    def test_build_then_check_is_stable(self):
        self.assertEqual(self.run_sync(), 0)
        before = (self.root / "README.md").read_bytes()
        self.assertEqual(self.run_sync(check=True), 0)
        self.catalog["concepts"][0]["Этап разработки"] = "в работе"
        self.write()
        unchanged = (self.root / "README.md").read_bytes()
        self.assertEqual(self.run_sync(check=True), 1)
        self.assertEqual((self.root / "README.md").read_bytes(), unchanged)
        self.assertEqual(self.run_sync(), 0)
        self.assertEqual(self.run_sync(check=True), 0)
        self.assertNotEqual(before, (self.root / "README.md").read_bytes())
        self.assertIn("Сохранить этот текст.", (self.root / "README.md").read_text())

    def test_missing_and_duplicate_fields_fail(self):
        text = "## T-001\n\n| Поле | Значение |\n| --- | --- |\n| Название | А |\n| Название | Б |\n"
        with self.assertRaises(CatalogError):
            parse_registry(text, "types")
        catalog = copy.deepcopy(self.catalog)
        del catalog["concepts"][0]["Slug"]
        self.assertTrue(validate(catalog, self.root))

    def test_unsafe_paths_and_urls_fail(self):
        for value in ["../outside", "/tmp", "https://example.com"]:
            catalog = copy.deepcopy(self.catalog)
            catalog["concepts"][0]["Путь к файлам"] = value
            self.assertTrue(validate(catalog, self.root))
        catalog = copy.deepcopy(self.catalog)
        catalog["concepts"][0]["Адрес портфолио"] = "https://user:secret@example.com/"
        self.assertTrue(validate(catalog, self.root))

    def test_record_below_generated_section_is_not_deleted(self):
        path = self.root / 'catalog' / 'mechanics.md'
        second = copy.deepcopy(self.catalog['mechanics'][0])
        second.update({'id': 'M-002', 'Slug': 'choice2'})
        path.write_text(path.read_text() + '\n' + serialize([second]))
        before = path.read_bytes()
        self.assertEqual(self.run_sync(), 1)
        self.assertEqual(path.read_bytes(), before)

    def test_mistyped_record_heading_is_not_ignored(self):
        for heading in ['### C-001', '## c-001', '  ## C-001', '\t## C-001', '##C-001']:
            with self.subTest(heading=heading):
                with self.assertRaises(CatalogError):
                    parse_registry(serialize(self.catalog['concepts']).replace('## C-001', heading), 'concepts')

    def test_indented_record_below_generated_section_preserves_files(self):
        path = self.root / 'catalog' / 'mechanics.md'
        second = copy.deepcopy(self.catalog['mechanics'][0])
        second.update({'id': 'M-002', 'Slug': 'choice2'})
        path.write_text(path.read_text() + '\n' + serialize([second]).replace('## M-002', '  ## M-002'))
        before = [p.read_bytes() for p in [self.root / 'README.md', path]]
        self.assertEqual(self.run_sync(), 1)
        self.assertEqual(before, [p.read_bytes() for p in [self.root / 'README.md', path]])

    def test_orphan_record_table_is_not_an_empty_registry(self):
        with self.assertRaises(CatalogError):
            parse_registry(serialize(self.catalog['concepts']).replace('## C-001', 'Описание'), 'concepts')

    def test_marker_inside_prose_does_not_delete_author_text(self):
        for name, marker in [('README.md', '## Сводка'), ('catalog/mechanics.md', '## Использование в концептах')]:
            with self.subTest(name=name):
                self.write()
                path = self.root / name
                prefix = f'В инструкции раздел называется {marker}\nАвторский абзац.\n\n'
                path.write_text(prefix + path.read_text())
                self.assertEqual(self.run_sync(), 0)
                self.assertTrue(path.read_text().startswith(prefix))
                if name.startswith('catalog'):
                    self.assertIn('## M-001\n', path.read_text())

    def test_slug_and_reference_cardinality_fail(self):
        for field, value in [
            ("Slug", "../demo"),
            ("Основной типаж", ref("T-001", "types") + ", " + ref("T-002", "types")),
            ("Дополнительные типажи", ref("T-001", "types")),
        ]:
            catalog = copy.deepcopy(self.catalog)
            catalog["concepts"][0][field] = value
            self.assertTrue(validate(catalog, self.root))

    def test_three_dates_allow_same_day_without_event_journal(self):
        concept = self.catalog["concepts"][0]
        concept.update({
            "Состояние продажи": "продан", "Состояние публикации": "опубликован как проект",
            "Адрес портфолио": "https://example.com/demo/",
            "Дата продажи": "2026-10-01", "Дата публикации проекта": "2026-10-01",
        })
        self.assertEqual(validate(self.catalog, self.root), [])
        self.write()
        self.assertEqual(self.run_sync(), 0)
        self.assertNotIn("history", load_catalog(self.root))

    def test_invalid_or_reversed_dates_fail(self):
        for field, value in [
            ("Дата публикации", "2026-02-30"),
            ("Дата публикации", "20261001"),
            ("Дата продажи", "2026-09-30"),
            ("Дата публикации проекта", "2026-10-01"),
        ]:
            with self.subTest(field=field, value=value):
                catalog = copy.deepcopy(self.catalog)
                concept = catalog["concepts"][0]
                concept.update({"Состояние продажи": "продан", "Дата продажи": "2026-10-10"})
                concept[field] = value
                self.assertTrue(validate(catalog, self.root))

    def test_ready_sale_and_project_require_their_dates(self):
        for field, value, date_field in [
            ("Этап разработки", "готов", "Дата публикации"),
            ("Состояние продажи", "продан", "Дата продажи"),
            ("Состояние публикации", "опубликован как проект", "Дата публикации проекта"),
        ]:
            catalog = copy.deepcopy(self.catalog)
            concept = catalog["concepts"][0]
            concept.update({"Состояние продажи": "продан", "Дата продажи": "2026-10-10"})
            concept[field] = value
            concept[date_field] = "—"
            self.assertTrue(validate(catalog, self.root))

    def test_archive_excluded_and_shared_mechanic_links_both(self):
        self.catalog["concepts"][0]["Реализованные механики"] = ref("M-001", "mechanics")
        second = copy.deepcopy(self.catalog["concepts"][0])
        second.update({"id": "C-002", "Slug": "demo2", "Этап разработки": "архив"})
        self.catalog["concepts"].append(second)
        self.assertIn("| Всего концептов без архива | 1 |", render_summary(self.catalog))
        usage = render_usage(self.catalog)
        self.assertIn("[C-001]", usage)
        self.assertIn("[C-002]", usage)


if __name__ == "__main__":
    unittest.main()

