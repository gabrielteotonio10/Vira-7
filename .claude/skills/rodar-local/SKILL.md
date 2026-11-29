---
name: rodar-local
description: Subir o Vira-7 em modo local (sem tocar no Supabase real) para ver uma mudança no navegador ou testar com dois jogadores. Use sempre que precisar rodar o jogo.
---

# Rodar o jogo em modo local

`backend/.env` aponta para o Supabase **real**. Nunca suba a API para testes sem o script abaixo.

1. Na raiz: `backend/.venv/Scripts/python.exe backend/scripts/dev_local.py` (porta 8010; outra porta como argumento). Rode em segundo plano.
2. Confira `http://localhost:8010/api/config`: precisa mostrar `"devMode": true`. Se mostrar `false`, pare o servidor.
3. No modo local o banco fica em memória (some ao reiniciar) e **cada aba é um jogador** ("Entrar como convidado").
4. Para testar o online: abra duas abas, crie a sala em uma, entre pelo código na outra, marque "pronto" e inicie. Compare as duas telas: os eventos têm de acontecer ao mesmo tempo.
5. Mudou código Python? Reinicie o servidor (não há recarga automática). JS/CSS bastam recarregar a página.
6. Ao terminar, encerre o processo do servidor.
