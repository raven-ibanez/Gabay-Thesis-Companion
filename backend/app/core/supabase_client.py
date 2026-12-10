from contextlib import contextmanager
from typing import Iterator

from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool
from supabase import Client, create_client

from app.core.config import get_settings

_pool: ConnectionPool | None = None
_supabase_client: Client | None = None


def init_db_pool() -> None:
    global _pool
    settings = get_settings()
    if settings.database_url and _pool is None:
        _pool = ConnectionPool(
            conninfo=settings.database_url,
            min_size=1,
            max_size=10,
            kwargs={"row_factory": dict_row},
            open=True,
        )


def close_db_pool() -> None:
    global _pool
    if _pool is not None:
        _pool.close()
        _pool = None


@contextmanager
def get_db_connection() -> Iterator:
    if _pool is None:
        init_db_pool()
    if _pool is None:
        raise RuntimeError(
            "DATABASE_URL is not configured. Set DATABASE_URL in backend/.env."
        )
    with _pool.connection() as conn:
        yield conn


def get_supabase_admin() -> Client:
    global _supabase_client
    settings = get_settings()
    if not settings.supabase_url or not settings.supabase_service_role_key:
        raise RuntimeError(
            "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be configured in backend/.env."
        )
    if _supabase_client is None:
        _supabase_client = create_client(
            settings.supabase_url,
            settings.supabase_service_role_key,
        )
    return _supabase_client
