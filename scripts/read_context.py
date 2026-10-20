import argparse
import re
from pathlib import Path


def main():
    parser = argparse.ArgumentParser(description="Чтение кода без встроенных base64-ресурсов; исходник не меняется")
    parser.add_argument("path", type=Path)
    parser.add_argument("--start", type=int, default=1)
    parser.add_argument("--end", type=int)
    args = parser.parse_args()
    if args.start < 1 or (args.end is not None and args.end < args.start):
        parser.error("нужны номера строк: 1 <= start <= end")
    try:
        source = args.path.read_text(encoding="utf-8")
    except (OSError, UnicodeError) as exc:
        parser.exit(1, f"{exc}\n")
    source = re.sub(
        r'(data:[^,\s\"\'<>]*;base64,)([A-Za-z0-9+/_=-]+(?:\r?\n[ \t]*[A-Za-z0-9+/_=-]+)*)',
        lambda match: match[1] + '[base64 скрыт]' + '\n' * match[2].count('\n'),
        source,
        flags=re.IGNORECASE,
    )
    for number, line in enumerate(source.splitlines(), 1):
        if number >= args.start and (args.end is None or number <= args.end):
            print(f"{number}: {line}")


if __name__ == "__main__":
    main()
