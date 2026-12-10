from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_settings
from app.core.supabase_client import close_db_pool, init_db_pool
from app.routers import (
    acfs,
    analytics,
    evaluations,
    fsm,
    groups,
    health,
    manuscripts,
    milestones,
    observations,
    research_standards,
    tasks,
    users,
)


@asynccontextmanager
async def lifespan(_: FastAPI):
    settings = get_settings()
    if settings.database_url:
        init_db_pool()
    yield
    close_db_pool()


def create_app() -> FastAPI:
    settings = get_settings()

    app = FastAPI(
        title=settings.app_name,
        version="0.1.0",
        description=(
            "Gabay REST API for BSCS/BSIT thesis and capstone lifecycle governance, "
            "FSM curriculum progression, workspace tracking, ACF verification, and "
            "deterministic research standards evaluation."
        ),
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(health.router)
    app.include_router(users.router)
    app.include_router(groups.router)
    app.include_router(fsm.router)
    app.include_router(milestones.router)
    app.include_router(tasks.router)
    app.include_router(observations.router)
    app.include_router(manuscripts.router)
    app.include_router(acfs.router)
    app.include_router(research_standards.router, prefix="/api/research-standards")
    app.include_router(research_standards.router, prefix="/api/standards", tags=["Research Standards"])
    app.include_router(evaluations.router)
    app.include_router(analytics.router)

    return app


app = create_app()
