import os

from dotenv import load_dotenv
from sqlalchemy import URL

load_dotenv()


class Config:
    DB_HOST = os.getenv("DB_HOST", "localhost")
    DB_PORT = int(os.getenv("DB_PORT", "1433"))
    DB_NAME = os.getenv("DB_NAME", "purchase_request")
    DB_USER = os.getenv("DB_USER", "sa")
    DB_PASSWORD = os.getenv("DB_PASSWORD", "")
    DB_ECHO = os.getenv("DB_ECHO", "false").lower() == "true"

    # URL.create escapes special characters in the password (e.g. "!", "@")
    DATABASE_URL = URL.create(
        "mssql+pymssql",
        username=DB_USER,
        password=DB_PASSWORD,
        host=DB_HOST,
        port=DB_PORT,
        database=DB_NAME,
    )
