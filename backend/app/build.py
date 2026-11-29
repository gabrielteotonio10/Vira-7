"""Identificação da versão do frontend: muda sempre que qualquer arquivo da página muda.

Serve para duas coisas: os endereços de JS/CSS ganham `?v=<versão>` (nenhum navegador
reaproveita arquivo antigo) e o jogo aberto percebe que há versão nova e se atualiza.
Sem isso, quem já tinha o jogo guardado podia continuar vendo animações antigas e jogar
fora de sincronia com os outros.
"""

from __future__ import annotations

import hashlib
import re
from pathlib import Path

FOLDERS = ("css", "js", "assets")
ROOT_FILES = ("index.html", "sw.js", "manifest.webmanifest")
_LOCAL_ASSET = re.compile(r'((?:src|href)=")((?:js|css)/[^"?#]+)(")')


def build_id(project: Path) -> str:
    digest = hashlib.sha1()
    files = [project / name for name in ROOT_FILES]
    for folder in FOLDERS:
        files += sorted((project / folder).rglob("*"))
    for path in files:
        if path.is_file():
            digest.update(path.relative_to(project).as_posix().encode())
            digest.update(path.read_bytes())
    return digest.hexdigest()[:10]


def stamp_page(html: str, build: str) -> str:
    """Coloca a versão na página e nos endereços dos scripts e estilos."""
    return _LOCAL_ASSET.sub(lambda m: f"{m[1]}{m[2]}?v={build}{m[3]}", html.replace("__BUILD__", build))
