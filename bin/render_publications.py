#!/usr/bin/env python3
"""Render the published papers catalog into dist/index.html."""

import json
import re
import sys
from collections import defaultdict
from html import escape
from pathlib import Path

DIST = Path(__file__).resolve().parents[1] / "dist"
BEGIN = "<!-- BEGIN PUBLISHED PAPERS -->"
END = "<!-- END PUBLISHED PAPERS -->"
DOI = re.compile(r"10\.[0-9]{4,9}/[-._;()/:A-Za-z0-9]+")
POSITION = re.compile(r"[1-9][0-9]*/[1-9][0-9]*")
ROLES = {
    "first": ("第一作者", "First author"),
    "co-first": ("共同一作", "Co-first author"),
    "last-corresponding": ("共同通讯 · 末位作者", "Co-corresponding author · Last author"),
}


def read_papers(catalog):
    papers = json.loads(catalog.read_text(encoding="utf-8"))
    if not isinstance(papers, list) or not papers:
        raise ValueError(f"{catalog.name} must contain a non-empty list")

    by_year = defaultdict(list)
    seen = set()
    for index, paper in enumerate(papers, start=1):
        label = f"{catalog.name} entry {index}"
        if not isinstance(paper, dict):
            raise ValueError(f"{label} must be an object")
        for field in ("title", "journal", "doi"):
            if not isinstance(paper.get(field), str) or not paper[field].strip():
                raise ValueError(f"{label} requires a non-empty {field}")
        year = paper.get("year")
        if type(year) is not int or not 1000 <= year <= 9999:
            raise ValueError(f"{label} requires a four-digit integer year")
        doi = paper["doi"]
        if not DOI.fullmatch(doi):
            raise ValueError(f"{label} has an invalid DOI")
        if doi.casefold() in seen:
            raise ValueError(f"{label} repeats DOI {doi}")
        seen.add(doi.casefold())

        if "role" in paper and (not isinstance(paper["role"], str) or paper["role"] not in ROLES):
            raise ValueError(f"{label} has an unknown author role")
        if "position" in paper and (not isinstance(paper["position"], str) or not POSITION.fullmatch(paper["position"])):
            raise ValueError(f"{label} requires an author position such as 3/7")
        by_year[year].append(paper)
    return by_year


def localized_span(chinese, english):
    return f'<span data-zh="{escape(chinese)}" data-en="{escape(english)}">{escape(chinese)}</span>'


def render_papers(by_year, indent, newline):
    lines = []
    for index, year in enumerate(sorted(by_year, reverse=True)):
        papers = by_year[year]
        count = len(papers)
        noun = "paper" if count == 1 else "papers"
        label = localized_span(f"{count} 篇", f"{count} {noun}")
        opened = " open" if index == 0 else ""
        lines.extend((f'<details class="archive-year"{opened}>', f"  <summary>{year}{label}</summary>", "  <ul>"))
        for paper in papers:
            doi = escape(paper["doi"])
            title = escape(paper["title"])
            journal = escape(paper["journal"])
            credit = ""
            if "role" in paper:
                credit = localized_span(*ROLES[paper["role"]])
            elif "position" in paper:
                position = paper["position"]
                credit = localized_span(f"作者排序 {position}", f"Author position {position}")
            lines.extend(
                (
                    "    <li>",
                    f'      <a href="https://doi.org/{doi}" target="_blank" rel="noopener">{title}</a>',
                    f'      <div class="archive-meta">{journal}{credit}</div>',
                    "    </li>",
                )
            )
        lines.extend(("  </ul>", "</details>"))
    return "".join(f"{indent}{line}{newline}" for line in lines)


def replace_papers(html, by_year):
    lines = html.splitlines(keepends=True)
    start = [index for index, line in enumerate(lines) if line.strip() == BEGIN]
    end = [index for index, line in enumerate(lines) if line.strip() == END]
    if len(start) != 1 or len(end) != 1 or start[0] >= end[0]:
        raise ValueError("index.html must contain exactly one ordered pair of published papers markers")

    start, end = start[0], end[0]
    indent = lines[start].split(BEGIN, maxsplit=1)[0]
    newline = "\r\n" if lines[start].endswith("\r\n") else "\n"
    return "".join(lines[:start + 1]) + render_papers(by_year, indent, newline) + "".join(lines[end:])


def main():
    page = DIST / "index.html"
    try:
        original = page.read_bytes().decode("utf-8")
        updated = replace_papers(original, read_papers(DIST / "publications.json"))
        if updated != original:
            page.write_bytes(updated.encode("utf-8"))
    except (OSError, ValueError) as error:
        print(f"Could not render published papers: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
