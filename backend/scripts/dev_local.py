"""Sobe o jogo em modo local (sem Supabase), para testar sem tocar no banco de verdade.

    backend\\.venv\\Scripts\\python.exe backend\\scripts\\dev_local.py          # http://localhost:8010
    backend\\.venv\\Scripts\\python.exe backend\\scripts\\dev_local.py 8020     # outra porta

Esvazia as credenciais ANTES de o `.env` ser lido (o carregador não sobrescreve variáveis
que já existem). Fazer isso pelo terminal não serve no PowerShell: atribuir "" apaga a
variável, e a API usaria o Supabase real.
"""

from __future__ import annotations

import os
import sys
from pathlib import Path

for name in (
    "SUPABASE_URL", "SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_JWT_SECRET", "DATABASE_URL",
):
    os.environ[name] = ""
os.environ["APP_ENV"] = "development"

BACKEND = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND))

if __name__ == "__main__":
    import uvicorn

    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8010
    uvicorn.run("app.main:app", host="127.0.0.1", port=port, app_dir=str(BACKEND))
