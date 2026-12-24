from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from starlette.concurrency import run_in_threadpool

from app.api.v1.router import router
from app.core.config import settings
from app.core.exceptions import register_handlers
from app.core.logging import logger
from app.ml.model_loader import load_predictor
from app.schemas.health import Info


@asynccontextmanager
async def lifespan(app):
    try:
        app.state.predictor = await run_in_threadpool(load_predictor)
        logger.info(
            "Loaded ML model version=%s", app.state.predictor.info.model_version
        )
    except Exception as exc:
        app.state.predictor = None
        logger.error(
            "ML unavailable. Check artifacts and dependencies (%s)", type(exc).__name__
        )
    yield
    app.state.predictor = None


app = FastAPI(lifespan=lifespan, title=settings.app_name, version=settings.app_version)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_methods=["GET", "POST", "PATCH"],
)
app.include_router(router, prefix=settings.api_v1_prefix)


register_handlers(app)


@app.get("/", tags=["Application"])
def information() -> Info:
    return Info(name=app.title, version=app.version)
