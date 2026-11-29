---
paths:
  - "database/**"
---

# Banco

- Migrations numeradas, **idempotentes** (rodam duas vezes sem erro) e nunca editadas depois de publicadas: crie a próxima.
- RLS ligada em toda tabela nova, com política e teste em `database/tests/migrations.test.mjs`.
- Funções `security definer` com `set search_path = ''`.
- O dono aplica no Supabase (`python backend/scripts/migrate.py`) **antes** do `git push`.
