---
name: traduzir
description: Adicionar ou corrigir traduções (inglês e espanhol) quando um texto novo aparece na interface ou em uma mensagem de erro da API.
---

# Traduzir

O texto-fonte é o português. `js/app/i18n.js` troca o que aparece na página usando os dicionários de `js/i18n/`, que são **gerados**: não edite `en.js`/`es.js` à mão.

1. Em `tools/i18n-table.py`, adicione uma linha `("português", "inglês", "espanhol")`, com o português exatamente como aparece na tela.
2. Texto com valor variável (nome, número, código): adicione em `PATTERNS` uma expressão regular ancorada (`^...$`) com `$1`, `$2` na tradução. Cuidado para o padrão não capturar uma frase fixa parecida.
3. Rode `python tools/i18n-table.py`.
4. Rode `npm test` (há testes dos dicionários) e confira a tela com o idioma trocado em Ajustes.
