"""Todos veem a mesma coisa ao mesmo tempo, e ninguém joga antes de a mesa terminar de mostrar."""

from __future__ import annotations

import pytest

from app.config import Settings
from app.game import timeline
from app.services import games as game_service

from .conftest import JWT_SECRET


@pytest.fixture
def settings() -> Settings:
    return Settings(supabase_jwt_secret=JWT_SECRET, referee_enabled=False, serve_frontend=False, rate_limit_enabled=False)


def start(players, code):
    for player in players[1:]:
        player.post(f"/rooms/{code}/ready", {"ready": True})
    return players[0].post(f"/rooms/{code}/start").json()["room"]["gameId"]


def snapshot(player, game_id):
    return player.get(f"/games/{game_id}").json()


def test_eventos_saem_agendados_e_iguais_para_os_dois_jogadores(table):
    (ana, beto), code = table("Ana", "Beto", turnSeconds=15)
    game_id = start((ana, beto), code)
    before = game_service.now_ms()
    mine = ana.get(f"/games/{game_id}/events?after=0").json()["events"]
    theirs = beto.get(f"/games/{game_id}/events?after=0").json()["events"]
    assert [e["payload"]["at"] for e in mine] == [e["payload"]["at"] for e in theirs]
    stamps = [e["payload"]["at"] for e in mine]
    assert stamps == sorted(stamps) and stamps[0] > before, "o primeiro evento espera as telas abrirem"
    state = snapshot(ana, game_id)["state"]
    assert state["readyAt"] == stamps[-1] + timeline.EVENT_MS.get(mine[-1]["type"], 0)
    deadline = game_service.parse_time(state["deadline"]).timestamp() * 1000
    assert abs(deadline - (state["readyAt"] + 15_000)) < 50, "o relógio só vale depois das animações"


def test_jogada_antes_de_a_mesa_terminar_e_recusada(table, store):
    (ana, beto), code = table("Ana", "Beto")
    game_id = start((ana, beto), code)
    state = snapshot(ana, game_id)["state"]
    awaiting = state["awaiting"]
    actor = next(p for p in (ana, beto) if p.id == state["players"][awaiting["seat"]]["userId"])
    body = {"type": "hit", "token": awaiting["token"]}
    if awaiting["kind"] == "target":
        body = {"type": "target", "target": awaiting["candidates"][0], "token": awaiting["token"]}

    early = actor.post(f"/games/{game_id}/actions", body)
    assert early.status_code == 409 and early.json()["error"]["code"] == "TOO_EARLY"

    # Passado o tempo das animações, a mesma jogada vale.
    store.games[game_id]["public_state"]["readyAt"] = game_service.now_ms() - 10
    answer = actor.post(f"/games/{game_id}/actions", body)
    assert answer.status_code == 200, answer.text
    first = answer.json()["events"][0]["payload"]["at"]
    assert first >= game_service.now_ms() - 200, "o novo lote é agendado para daqui a pouco"


def test_a_tabela_de_duracoes_do_servidor_e_a_do_navegador_sao_a_mesma():
    import re

    from app.config import PROJECT_DIR

    source = (PROJECT_DIR / "js" / "online" / "timeline.js").read_text(encoding="utf-8")
    block = source.split("const EVENT_MS = {", 1)[1].split("};", 1)[0]
    client = {name: int(value) for name, value in re.findall(r"(\w+):\s*(\d+)", block)}
    assert client == timeline.EVENT_MS
