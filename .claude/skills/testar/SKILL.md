---
name: testar
description: Rodar todas as verificações do Vira-7 (sintaxe, motor JS, banco e API) antes de entregar uma mudança.
---

# Testar

Na raiz, os três conjuntos:

```bash
npm test
npm run test:db
backend/.venv/Scripts/python.exe -m pytest backend -q
```

- `npm run test:db` precisa de `npm install` uma vez (Postgres embutido).
- Falhou? Leia o teste antes de mudá-lo: só ajuste o teste se o comportamento mudou de propósito, e diga isso ao dono.
- Mudou a interface: confira também no navegador (skill `rodar-local`), no celular (375px) e no computador.
- O CI (`.github/workflows/ci.yml`) roda os mesmos três conjuntos em Linux com Python 3.12.
- `backend/scripts/smoke_online.py` testa contra o Supabase **real**: só com pedido explícito do dono.
