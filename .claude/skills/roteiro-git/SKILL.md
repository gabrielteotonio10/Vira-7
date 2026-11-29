---
name: roteiro-git
description: Preparar os comandos de branch, commits e push para o dono rodar, quando há mudanças prontas e não commitadas.
---

# Roteiro de commits

Quem commita é o dono. Escreva `ROTEIRO-GIT.md` (ignorado pelo Git):

1. `git status --porcelain -uall`: **todo** arquivo precisa estar em exatamente um commit.
2. Uma branch (`feat/...` ou `fix/...`), commits por assunto, na ordem em que cada um já funciona sozinho. Mensagens em português sem acento, no padrão `tipo(area): resumo`. Sem linhas de coautoria.
3. Comandos para **PowerShell 5.1**: um por linha, sem `&&`.
4. Havendo migration nova, o primeiro passo é `python backend/scripts/migrate.py`.
5. Fim: `git switch main`, `git merge --no-ff ...`, `git push origin main`.
6. Ensaie em um clone temporário (fora do repositório) e confirme que sobra árvore limpa. Nunca rode no repositório real.
