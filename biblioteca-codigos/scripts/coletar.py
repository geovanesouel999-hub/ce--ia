#!/usr/bin/env python3
"""Baixa repositórios explicitamente catalogados após validar licença e tamanho.

Requisitos: Python 3.10+ e Git no PATH. Não usa tokens nem serviços pagos.
"""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CATALOG = ROOT / "fontes" / "catalogo.json"
ALLOWED_SPDX = {"MIT", "Apache-2.0", "BSD-2-Clause", "BSD-3-Clause", "ISC"}
MAX_SIZE_KB = 100_000  # 100 MB; evita clonar projetos enormes por padrão.
USER_AGENT = "ce-ia-code-library/1.0"


def github_metadata(full_name: str) -> dict:
    url = f"https://api.github.com/repos/{full_name}"
    request = urllib.request.Request(
        url,
        headers={"Accept": "application/vnd.github+json", "User-Agent": USER_AGENT},
    )
    with urllib.request.urlopen(request, timeout=30) as response:
        return json.load(response)


def run() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--destino", type=Path, default=Path("dados-baixados"))
    parser.add_argument("--limite-mb", type=int, default=100)
    args = parser.parse_args()

    if args.limite_mb < 1:
        parser.error("--limite-mb precisa ser maior que zero")
    max_size_kb = min(args.limite_mb, 500) * 1024

    catalog = json.loads(CATALOG.read_text(encoding="utf-8"))
    destination = args.destino.resolve()
    destination.mkdir(parents=True, exist_ok=True)
    report = []

    for item in catalog["repositories"]:
        name = item["repository"]
        try:
            metadata = github_metadata(name)
            license_info = metadata.get("license") or {}
            spdx = license_info.get("spdx_id")
            size_kb = int(metadata.get("size") or 0)

            if metadata.get("private"):
                status = "ignorado: repositório privado"
            elif spdx not in ALLOWED_SPDX:
                status = f"ignorado: licença não permitida ou não identificada ({spdx})"
            elif size_kb > max_size_kb:
                status = f"ignorado: {size_kb} KB excede limite de {max_size_kb} KB"
            else:
                target = destination / name.replace("/", "__")
                if target.exists():
                    status = "ignorado: destino já existe; nada foi sobrescrito"
                else:
                    subprocess.run(
                        ["git", "clone", "--depth", "1", "--filter=blob:none",
                         metadata["clone_url"], str(target)],
                        check=True,
                        timeout=1800,
                    )
                    status = f"baixado; licença verificada: {spdx}"
            report.append({"repository": name, "status": status})
            print(f"{name}: {status}")
        except (urllib.error.URLError, urllib.error.HTTPError, KeyError, ValueError,
                subprocess.SubprocessError, OSError) as exc:
            status = f"erro: {type(exc).__name__}: {exc}"
            report.append({"repository": name, "status": status})
            print(f"{name}: {status}", file=sys.stderr)

    report_path = destination / "relatorio-coleta.json"
    report_path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n",
                           encoding="utf-8")
    print(f"Relatório: {report_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(run())
