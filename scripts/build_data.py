#!/usr/bin/env python3
"""Fetch upstream public-apis README.md and rebuild data.json."""

import json
import re
import urllib.request
from pathlib import Path

UPSTREAM_URL = "https://raw.githubusercontent.com/public-apis/public-apis/master/README.md"
ROOT = Path(__file__).resolve().parent.parent
OUT_PATH = ROOT / "data.json"

LINK_RE = re.compile(r"^\[([^\]]+)\]\(([^)]+)\)$")
ALL_LINKS_RE = re.compile(r"\[([^\]]+)\]\(([^)]+)\)")


def clean_code(value: str) -> str:
    return value.strip().strip("`").strip()


def fetch_readme() -> str:
    req = urllib.request.Request(
        UPSTREAM_URL,
        headers={"User-Agent": "public-apis-directory-sync/1.0"},
    )
    with urllib.request.urlopen(req, timeout=30) as resp:
        return resp.read().decode("utf-8")


def parse_readme(markdown: str) -> dict:
    apis = []
    mcp_servers = []
    section = None
    mode = None

    for raw_line in markdown.splitlines():
        s = raw_line.strip()
        if s.startswith("## "):
            h2 = s[3:].strip()
            if h2 == "MCP Servers":
                mode = "mcp"
                section = "MCP Servers"
            elif h2 == "License":
                mode = None
                section = None
            else:
                mode = None
            continue

        if s.startswith("### "):
            h3 = s[4:].strip()
            if h3 == "APILayer APIs":
                mode = None
            else:
                mode = "api"
                section = h3
            continue

        if not s.startswith("|") or not mode:
            continue
        if (
            s.startswith("|:---")
            or s.startswith("| :---")
            or s.startswith("| API ")
            or s.startswith("| Name ")
        ):
            continue

        parts = [p.strip() for p in s.strip("|").split("|")]
        if mode == "api" and len(parts) >= 5:
            match = LINK_RE.match(parts[0])
            if not match:
                continue
            apis.append(
                {
                    "category": section,
                    "name": match.group(1).strip(),
                    "url": match.group(2).strip(),
                    "description": parts[1].strip(),
                    "auth": clean_code(parts[2]) or "No",
                    "https": clean_code(parts[3]),
                    "cors": clean_code(parts[4]),
                }
            )
        elif mode == "mcp" and len(parts) >= 5:
            match = LINK_RE.match(parts[0])
            if not match:
                continue
            transport = [clean_code(t) for t in parts[3].split(",") if clean_code(t)]
            installs = [
                {"label": lbl.strip(), "url": url.strip()}
                for lbl, url in ALL_LINKS_RE.findall(parts[4])
            ]
            mcp_servers.append(
                {
                    "name": match.group(1).strip(),
                    "url": match.group(2).strip(),
                    "description": parts[1].strip(),
                    "auth": clean_code(parts[2]) or "No",
                    "transport": transport,
                    "installs": installs,
                }
            )

    categories = sorted({a["category"] for a in apis})
    auth_types = sorted({a["auth"] for a in apis})
    return {
        "stats": {
            "totalApis": len(apis),
            "totalCategories": len(categories),
            "totalMcp": len(mcp_servers),
        },
        "categories": categories,
        "authTypes": auth_types,
        "apis": apis,
        "mcpServers": mcp_servers,
    }


def main() -> None:
    markdown = fetch_readme()
    data = parse_readme(markdown)
    if data["stats"]["totalApis"] < 100:
        raise RuntimeError(f"Unexpectedly low API count: {data['stats']}")
    OUT_PATH.write_text(
        json.dumps(data, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    print(
        f"Synced {data['stats']['totalApis']} APIs, "
        f"{data['stats']['totalCategories']} categories, "
        f"{data['stats']['totalMcp']} MCP servers."
    )


if __name__ == "__main__":
    main()
