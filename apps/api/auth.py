import json
from datetime import datetime, timedelta, timezone
from functools import wraps

import jwt
from config import Config
from database import db_session
from flask import g, jsonify, request
from queries.user_queries import UserQueries
from sqlalchemy import text

ALGORITHM = "HS256"

# Endpoints that work without signing in
PUBLIC_ENDPOINTS = ("main", "auth.login")

def create_token(user):
    now = datetime.now(timezone.utc)
    return jwt.encode(
        {
            "sub": str(user["user_id"]),
            "email": user["email"],
            "role": user["role_name"],
            "iat": now,
            "exp": now + timedelta(hours=Config.TOKEN_HOURS),
        },
        Config.SECRET_KEY,
        algorithm=ALGORITHM,
    )

def _token_user_id():
    scheme, _, token = request.headers.get("Authorization", "").partition(" ")
    if scheme.lower() != "bearer":
        return None

    try:
        claims = jwt.decode(
            token, Config.SECRET_KEY, algorithms=[ALGORITHM], options={"require": ["sub", "exp"]}
        )
        return int(claims["sub"])
    except (jwt.InvalidTokenError, ValueError):
        return None

def load_user():
    """Runs before every request and leaves the signed-in user in g.user.

    The user is read from the database each time, so a role change or a deactivation
    applies right away and not when the token expires.
    """
    if request.endpoint is None or request.endpoint in PUBLIC_ENDPOINTS:
        return None

    user_id = _token_user_id()
    row = None
    if user_id is not None:
        row = db_session.execute(text(UserQueries.get_by_id()), {"id": user_id}).mappings().first()

    if row is None:
        return jsonify({"error": "You need to sign in"}), 401

    g.user = dict(row)
    g.permissions = {p["text_key"] for p in json.loads(row["permissions"] or "[]")}
    return None

def has_permission(text_key):
    return text_key in g.permissions

def require_permission(text_key):
    def decorator(view):
        @wraps(view)
        def wrapper(*args, **kwargs):
            if not has_permission(text_key):
                return jsonify({"error": "You don't have permission to do this"}), 403
            return view(*args, **kwargs)
        return wrapper
    return decorator
