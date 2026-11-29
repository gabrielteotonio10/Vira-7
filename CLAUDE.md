# Vira-7

Jogo de cartas online (regras do Flip 7). Frontend em HTML/CSS/JS sem build, API em FastAPI, banco no Supabase, publicado no Render (https://vira7.onrender.com).

## Como trabalhar neste repositório

- Converse em **português**. Textos da interface e comentários também são em português.
- **Nunca faça commit nem push.** Quem versiona é o dono do projeto: entregue os comandos prontos (veja a skill `roteiro-git`).
- O terminal do dono é o **PowerShell 5.1**: não use `&&` nem `||` nos comandos que ele vai rodar (um comando por linha, ou `;`).
- **Nunca leia nem mostre os valores de `backend/.env`.** Ele aponta para o **Supabase real**; para testar, use o modo local (skill `rodar-local`).
- Migration nova precisa ser aplicada **antes** do `git push`: o Render publica sozinho.

## Comandos

| O que | Comando (na raiz) |
| --- | --- |
| Jogo em modo local, porta 8010 | `backend\.venv\Scripts\python.exe backend\scripts\dev_local.py` |
| Testes do motor e do frontend | `npm test` |
| Testes do banco (migrations e RLS) | `npm run test:db` |
| Testes da API | `backend\.venv\Scripts\python.exe -m pytest backend` |
| Regerar traduções | `python tools/i18n-table.py` |
| Aplicar migrations no Supabase (o dono roda) | `python backend/scripts/migrate.py` |

## Mapa

- `js/core/` motor de regras do modo "mesma tela" · `backend/app/game/` o mesmo motor no servidor (autoridade no online).
- `js/ui/` mesa e componentes · `js/screens/` telas (rotas por hash em `js/main.js`) · `js/online/` partida online · `js/app/` API, login, tempo real, preferências.
- `backend/app/services/` regras de salas, partidas, perfis · `backend/app/store/` memória (testes/local) e Supabase.
- `database/migrations/` SQL numerado e idempotente · `docs/` arquitetura e hospedagem.

## Regras que não podem quebrar

1. **Os dois motores andam juntos**: uma regra mudada em `js/core/` muda também em `backend/app/game/`, com teste nos dois.
2. **Sincronia do online**: cada evento tem horário (`payload.at`) e a mesa só libera a jogada em `readyAt`. A tabela de durações existe em `backend/app/game/timeline.py` e `js/online/timeline.js` (iguais; há teste). Animação nova ou mais longa em `js/ui/game-controller.js` exige atualizar a tabela. O online não usa velocidade pessoal.
3. **O servidor decide tudo** no online; o cliente só envia intenções.
4. **Telas assíncronas** usam `const stale = App.guard()` e param se `stale()`: uma tela abandonada não pode desenhar por cima da nova.
5. **Entrar em sala** passa por `F7.Screens.withRoomSwitch`; a API nunca leva a pessoa para a sala antiga.
6. Texto novo na interface precisa de linha em `tools/i18n-table.py` (skill `traduzir`).
7. Sem CDN: bibliotecas e fontes ficam em `assets/` (a CSP bloqueia o resto).

## Antes de dizer que terminou

Rode os três conjuntos de testes e confira a mudança no navegador (celular e computador). Diga claramente o que não foi verificado.
