---
name: migrar-banco
description: Criar uma migration do Supabase com teste e RLS quando o banco precisa de tabela, coluna, função ou política nova.
---

# Nova migration

1. Arquivo `database/migrations/NNNN_descricao.sql` com o próximo número. Idempotente (`if not exists`, `create or replace`, checar `pg_constraint`/`pg_policies`).
2. Tabela nova: RLS ligada, políticas, permissões e, se a tela precisa de aviso ao vivo, publicação no Realtime.
3. Testes em `database/tests/migrations.test.mjs` (inclusive o que **não** pode ser lido ou escrito). Ajuste a contagem de migrations.
4. Espelhe no código: `backend/app/store/memory.py` e `supabase_store.py`.
5. Atualize `database/README.md`.
6. `npm run test:db` e os testes da API.
7. **Avise o dono**: rodar `python backend/scripts/migrate.py` **antes** do `git push`. Não aplique no Supabase real por conta própria.
