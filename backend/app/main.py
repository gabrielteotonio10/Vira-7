"""Aplicação FastAPI do Vira-7.

Executar em desenvolvimento (a partir da pasta `backend/`):

    uvicorn app.main:app --reload --port 8000

A API fica em /api e, por padrão, também serve o frontend em /.
"""

from __future__ import annotations

import asyncio
import contextlib
import logging
import secrets

import httpx
from fastapi import APIRouter, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse, Response
from fastapi.staticfiles import StaticFiles

from . import __version__, errors
from .auth import TokenVerifier
from .build import build_id, stamp_page
from .config import PROJECT_DIR, Settings
from .ratelimit import RateLimiter, client_ip, too_many
from .routers import account, dev, friends, games, meta, rooms
from .services import referee
from .store import MemoryStore, SupabaseStore

log = logging.getLogger("vira7")
STATIC_DIRS = ("css", "js", "assets")
STATIC_PREFIXES = tuple(f"/{name}/" for name in STATIC_DIRS)


def content_security_policy(settings: Settings) -> str:
    """Política de segurança da página: só o próprio site, o Supabase configurado e as
    fontes e o script do Supabase (CDN) que o jogo realmente usa."""
    connect = ["'self'"]
    if settings.supabase_url:
        connect.append(settings.supabase_url)
        connect.append(settings.supabase_url.replace("https://", "wss://", 1).replace("http://", "ws://", 1))
    return "; ".join(
        [
            "default-src 'self'",
            "script-src 'self'",
            "style-src 'self' 'unsafe-inline'",
            "font-src 'self'",
            "img-src 'self' data:",
            "worker-src 'self'",
            "manifest-src 'self'",
            f"connect-src {' '.join(connect)}",
            "object-src 'none'",
            "base-uri 'self'",
            "form-action 'self'",
            "frame-ancestors 'none'",
        ]
    )


def create_app(settings: Settings | None = None, store=None) -> FastAPI:
    settings = settings or Settings.from_env()

    if settings.dev_mode and not settings.supabase_jwt_secret:
        # Segredo descartável para assinar os tokens do login local.
        settings.supabase_jwt_secret = secrets.token_urlsafe(48)

    @contextlib.asynccontextmanager
    async def lifespan(app: FastAPI):
        http = httpx.AsyncClient(timeout=15)
        app.state.http = http
        app.state.store = store or (
            MemoryStore() if settings.dev_mode
            else SupabaseStore(settings.supabase_url, settings.supabase_service_key, http)
        )
        app.state.verifier = TokenVerifier(settings, http)
        if settings.dev_mode:
            log.warning("MODO DE DESENVOLVIMENTO LOCAL: sem Supabase, dados apenas em memória.")

        task = None
        if settings.referee_enabled:
            task = asyncio.create_task(
                referee.run(
                    app.state.store, settings.referee_interval, settings.disconnect_grace_seconds,
                    stale_room_seconds=settings.stale_room_seconds,
                    host_away_seconds=settings.host_away_seconds,
                    prune_games_days=settings.prune_games_days,
                )
            )
        try:
            yield
        finally:
            if task:
                task.cancel()
                with contextlib.suppress(asyncio.CancelledError):
                    await task
            await http.aclose()

    app = FastAPI(
        title="Vira-7 API",
        version=__version__,
        description="API do jogo de cartas Vira-7: contas, salas e partidas online em tempo real.",
        lifespan=lifespan,
        # A documentação interativa só existe fora de produção.
        docs_url=None if settings.environment == "production" else "/api/docs",
        openapi_url=None if settings.environment == "production" else "/api/openapi.json",
        redoc_url=None,
    )
    app.state.settings = settings
    app.state.build = (
        build_id(PROJECT_DIR) if settings.serve_frontend and (PROJECT_DIR / "index.html").exists() else None
    )
    app.state.limiter = RateLimiter(enabled=settings.rate_limit_enabled)
    errors.install(app)

    @app.middleware("http")
    async def guard(request, call_next):
        """Limite por IP nas rotas da API, cabeçalhos de segurança e cache dos arquivos."""
        path = request.url.path
        if path.startswith("/api/") and app.state.limiter.enabled:
            rule = app.state.limiter.rule_for(request.method, path)
            wait = app.state.limiter.check(rule, client_ip(request, settings.trust_proxy, settings.trusted_proxy_hops))
            if wait is not None:
                error = too_many(wait)
                return JSONResponse(
                    {"error": {"code": error.code, "message": error.message}}, status_code=429, headers=error.headers
                )
        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        # O microfone fica liberado só para a própria página (modo mãos livres).
        response.headers.setdefault("Permissions-Policy", "camera=(), microphone=(self), geolocation=(), payment=()")
        response.headers.setdefault("Cross-Origin-Opener-Policy", "same-origin")
        if settings.environment == "production":
            response.headers.setdefault("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
        if path.startswith(STATIC_PREFIXES):
            # O navegador sempre confere se o arquivo mudou (304 quando não mudou),
            # então ninguém fica com CSS/JS antigo depois de uma atualização.
            response.headers["Cache-Control"] = "no-cache"
        return response

    # Compacta respostas grandes (JS, CSS, listas): a página abre bem mais rápido no celular.
    app.add_middleware(GZipMiddleware, minimum_size=800, compresslevel=6)

    if settings.cors_origins:
        app.add_middleware(
            CORSMiddleware,
            allow_origins=settings.cors_origins,
            allow_methods=["GET", "POST", "PATCH", "PUT", "DELETE"],
            allow_headers=["Authorization", "Content-Type"],
        )

    api = APIRouter(prefix="/api")
    api.include_router(meta.router)
    api.include_router(account.router)
    api.include_router(rooms.router)
    api.include_router(friends.router)
    api.include_router(games.router)
    if settings.dev_mode:
        api.include_router(dev.router)
    app.include_router(api)

    if settings.serve_frontend and (PROJECT_DIR / "index.html").exists():
        # Só as pastas do frontend são expostas; `backend/` (com o .env) nunca é servido.
        for name in STATIC_DIRS:
            if (PROJECT_DIR / name).is_dir():
                app.mount(f"/{name}", StaticFiles(directory=PROJECT_DIR / name), name=name)

        page_headers = {"Cache-Control": "no-cache", "Content-Security-Policy": content_security_policy(settings)}

        # App instalável: o service worker precisa estar na raiz para controlar o site todo.
        @app.api_route("/sw.js", methods=["GET", "HEAD"], include_in_schema=False)
        async def service_worker() -> Response:
            return Response(
                worker, media_type="text/javascript",
                headers={"Cache-Control": "no-cache", "Service-Worker-Allowed": "/"},
            )

        @app.api_route("/manifest.webmanifest", methods=["GET", "HEAD"], include_in_schema=False)
        async def manifest() -> FileResponse:
            return FileResponse(
                PROJECT_DIR / "manifest.webmanifest", media_type="application/manifest+json",
                headers={"Cache-Control": "no-cache"},
            )

        template = stamp_page((PROJECT_DIR / "index.html").read_text(encoding="utf-8"), app.state.build)
        worker = (PROJECT_DIR / "sw.js").read_text(encoding="utf-8").replace("__BUILD__", app.state.build)

        @app.api_route("/", methods=["GET", "HEAD"], include_in_schema=False)
        async def index(request: Request) -> HTMLResponse:
            # A prévia do link (og:image) exige endereço absoluto: usa o do próprio pedido.
            proto = request.headers.get("x-forwarded-proto", request.url.scheme) if settings.trust_proxy else request.url.scheme
            origin = f"{proto}://{request.headers.get('host', request.url.netloc)}"
            return HTMLResponse(template.replace("__ORIGIN__", origin), headers=page_headers)

    return app


def _lazy_app() -> FastAPI:
    return create_app()


# `uvicorn app.main:app` — a aplicação é criada na importação, lendo o ambiente.
def __getattr__(name: str):
    if name == "app":
        application = _lazy_app()
        globals()["app"] = application
        return application
    raise AttributeError(name)
