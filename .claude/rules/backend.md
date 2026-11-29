---
paths:
  - "backend/**/*.py"
---

# Backend

- Erros de regra: `ApiError(status, "CODIGO", "Mensagem em português")`. A mensagem precisa de tradução.
- Toda função nova do armazenamento existe em `memory.py` **e** em `supabase_store.py` (com teste de formato da chamada).
- Ids vindos da URL só chegam ao PostgREST depois de `is_uuid`.
- Gravação de partida sempre com controle de versão (`_mutate`) e agendada por `games.finalize`.
- Os testes usam o armazenamento em memória; `sync_gate=False` no `conftest` (a trava tem testes próprios).
