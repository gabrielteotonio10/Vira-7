---
paths:
  - "js/**/*.js"
  - "css/**/*.css"
  - "index.html"
---

# Frontend

- Scripts clássicos no namespace `F7` (sem módulos nem build). Arquivo novo entra no `index.html`, na ordem das dependências.
- Crie elementos com `F7.dom.h` (texto nunca vira HTML). `html:` só para ícones do próprio projeto.
- Telas devolvem uma função de limpeza que remove timers e ouvintes.
- Depois de um `await` em uma tela: `if (stale()) return;` (`const stale = App.guard()`).
- Toda animação respeita movimento reduzido (`F7.FX.dur`, `.reduced-motion`, `prefers-reduced-motion`).
- Confira no celular (375px) e no tema escuro.
