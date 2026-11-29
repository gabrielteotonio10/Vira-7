"""Entrar em uma sala nunca leva a pessoa para outra (em especial, para a sala antiga)."""


def code_of(response):
    assert response.status_code in (200, 201), response.text
    return response.json()["room"]["code"]


def test_sozinho_no_lobby_troca_de_sala_sem_perguntar_e_a_antiga_fecha(signup):
    ana, beto = signup("Ana"), signup("Beto")
    old = code_of(ana.post("/rooms", {}))
    new = code_of(beto.post("/rooms", {}))
    assert code_of(ana.post(f"/rooms/{new}/join")) == new
    assert ana.get("/me").json()["activeRoom"]["code"] == new
    assert signup("Caio").post(f"/rooms/{old}/join").status_code == 409, "a sala antiga foi fechada"


def test_com_outras_pessoas_a_api_diz_qual_e_a_sala_e_so_sai_se_a_pessoa_confirmar(table, signup):
    (ana, beto), current = table("Ana", "Beto")
    other = code_of(signup("Caio").post("/rooms", {}))

    refused = beto.post(f"/rooms/{other}/join")
    assert refused.status_code == 409
    error = refused.json()["error"]
    assert error["code"] == "ALREADY_IN_ROOM"
    assert error["details"]["room"] == {
        "code": current, "name": error["details"]["room"]["name"], "status": "lobby", "isHost": False, "others": 1,
    }
    assert beto.get("/me").json()["activeRoom"]["code"] == current, "nada mudou sem confirmação"

    assert code_of(beto.post(f"/rooms/{other}/join", {"leaveCurrent": True})) == other
    assert ana.get(f"/rooms/{current}").json()["room"]["status"] == "lobby"


def test_criar_e_partida_rapida_nao_devolvem_a_sala_antiga(table):
    (ana, beto), current = table("Ana", "Beto")
    for path in ("/rooms", "/rooms/quick"):
        refused = beto.post(path, {})
        assert refused.status_code == 409 and refused.json()["error"]["details"]["room"]["code"] == current
    fresh = code_of(beto.post("/rooms/quick", {"leaveCurrent": True}))
    assert fresh != current


def test_partida_rapida_sozinho_em_outra_sala_vai_para_a_rapida(signup):
    ana = signup("Ana")
    old = code_of(ana.post("/rooms", {}))
    quick = ana.post("/rooms/quick").json()["room"]
    assert quick["code"] != old and quick["mode"] == "quick"


def test_tentar_sala_fechada_nao_tira_ninguem_da_sala_atual(signup):
    ana, beto = signup("Ana"), signup("Beto")
    closed = code_of(ana.post("/rooms", {}))
    assert ana.post(f"/rooms/{closed}/leave").json()["closed"] is True
    mine = code_of(beto.post("/rooms", {}))
    answer = beto.post(f"/rooms/{closed}/join")
    assert answer.status_code == 409 and answer.json()["error"]["code"] == "ROOM_NOT_OPEN"
    assert beto.get("/me").json()["activeRoom"]["code"] == mine


def test_lista_publica_mantem_as_salas_ja_mostradas_na_mesma_ordem(signup):
    for i in range(14):
        signup(f"Host{i}").post("/rooms", {"visibility": "public"})
    viewer = signup("Viewer")
    first = [r["code"] for r in viewer.get("/rooms/public").json()["rooms"]]
    for _ in range(5):
        again = viewer.get(f"/rooms/public?keep={','.join(first)}").json()["rooms"]
        assert [r["code"] for r in again] == first
    junk = viewer.get("/rooms/public?keep=<script>,zzz")
    assert junk.status_code == 200 and len(junk.json()["rooms"]) == 10


def test_nivel_sobe_com_as_estatisticas_e_aparece_no_perfil(signup, store):
    ana, beto = signup("Ana"), signup("Beto")
    start = ana.get("/me").json()["level"]
    assert start == {"level": 1, "xp": 0, "intoLevel": 0, "levelSize": 100}
    store.stats[ana.id].update(games_played=5, wins=2, flip7_count=1, total_points=400)
    mine = ana.get("/me").json()["level"]
    assert mine == {"level": 2, "xp": 195, "intoLevel": 95, "levelSize": 200}
    assert beto.get("/profiles/Ana").json()["level"] == mine
