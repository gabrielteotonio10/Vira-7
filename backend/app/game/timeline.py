"""Linha do tempo da partida online: o instante em que cada evento aparece nas telas.

O servidor carimba em cada evento (`payload.at`, em milissegundos desde 1970) quando ele
deve começar a ser animado. Todos os aparelhos seguem o mesmo relógio, então a mesa de
um mostra a mesma coisa que a do outro, no mesmo momento. `readyAt` é o fim da última
animação: antes dele ninguém joga.

As durações precisam ser iguais (ou maiores) que as das animações do cliente em
`js/ui/game-controller.js`, na velocidade normal. A tabela é conferida por um teste
contra `js/online/timeline.js`.
"""

from __future__ import annotations

#: Duração (ms) de cada evento na tela. Eventos fora da tabela não ocupam tempo.
EVENT_MS: dict[str, int] = {
    "gameStart": 900,
    "reshuffle": 1050,
    "roundStart": 1450,
    "turnStart": 350,
    "cardDrawn": 1200,
    "bust": 1500,
    "secondChanceUsed": 1400,
    "secondChanceGiven": 800,
    "cardDiscarded": 650,
    "actionPlayed": 750,
    "freeze": 1550,
    "flipThreeStart": 1450,
    "flipThreeEnd": 300,
    "flip7": 2350,
    "stay": 1250,
    "turnEnd": 150,
    "autoPlay": 500,
    "playerLeft": 500,
    "roundEnd": 9000,
    "roundCleanup": 1450,
    "tieBreak": 1700,
}

#: Folga para o evento chegar a todos os aparelhos antes de começar.
LEAD_MS = 700
#: No início da partida cada tela ainda precisa abrir a mesa.
START_LEAD_MS = 2500


def schedule(events: list[dict], now_ms: int, ready_at: int | None = None, lead_ms: int = LEAD_MS) -> int:
    """Carimba `payload.at` em cada evento, em sequência, e devolve o novo `readyAt`.

    Nada começa antes de o lote anterior terminar de ser mostrado (`ready_at`)."""
    cursor = max(now_ms + lead_ms, int(ready_at or 0))
    for event in events:
        event["payload"] = {**event.get("payload", {}), "at": cursor}
        cursor += EVENT_MS.get(event["type"], 0)
    return cursor
