from sqlalchemy import create_engine, text
from sqlalchemy.orm import DeclarativeBase, scoped_session, sessionmaker

from config import Config

engine = create_engine(
    Config.DATABASE_URL,
    echo=Config.DB_ECHO,
    pool_pre_ping=True,  # drop dead connections before using them
)

# One session per thread/request; removed at the end of each request in main.py
db_session = scoped_session(sessionmaker(bind=engine, autoflush=False))


class Base(DeclarativeBase):
    pass


def check_connection():
    """Run a trivial query to confirm the database is reachable."""
    with engine.connect() as conn:
        return conn.execute(text("SELECT 1")).scalar() == 1
