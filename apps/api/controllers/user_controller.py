import json

from auth import require_permission
from database import db_session
from queries.user_queries import UserQueries
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from flask import jsonify, request
from werkzeug.security import generate_password_hash

def to_user(row):
    user = dict(row)
    user.pop("password", None)  # never send the hash to the client

    # The view returns permissions as a JSON string (NULL when there are none)
    permissions = user.get("permissions")
    if isinstance(permissions, str):
        permissions = json.loads(permissions)
    user["permissions"] = permissions or []

    return user

def _missing_fields(data, fields):
    return [field for field in fields if not data.get(field)]

def _role_exists(role_id):
    return db_session.execute(text(UserQueries.role_exists()), {"role_id": role_id}).first() is not None

def _is_duplicate(error):
    # SQL Server: 2627 = unique constraint violation, 2601 = unique index violation
    return any(code in str(error.orig) for code in ("2627", "2601"))

@require_permission("manage_users")
def get_users():
    rows = db_session.execute(text(UserQueries.get_all())).mappings().all()
    return jsonify([to_user(row) for row in rows])

def get_who_can():
    """Names of the users with a permission. For everyone, so it has no emails or ids."""
    rows = db_session.execute(text(UserQueries.get_who_can()), {"permission": request.args.get("permission")})
    return jsonify(list(rows.scalars()))

@require_permission("manage_users")
def get_user(id):
    row = db_session.execute(text(UserQueries.get_by_id()), {"id": id}).mappings().first()

    if row is None:
        return jsonify({"error": "User not found"}), 404

    return jsonify(to_user(row))

@require_permission("manage_users")
def create_user():
    data = request.get_json(silent=True) or {}

    missing = _missing_fields(data, ["username", "password", "email", "role_id"])
    if missing:
        return jsonify({"error": f"Missing fields: {', '.join(missing)}"}), 400

    if not _role_exists(data["role_id"]):
        return jsonify({"error": "Role not found"}), 400

    try:
        id = db_session.execute(text(UserQueries.create()), {
            "username": data["username"],
            "password": generate_password_hash(data["password"]),
            "email": data["email"],
            "role_id": data["role_id"],
        }).scalar_one()
        db_session.commit()
    except IntegrityError as error:
        db_session.rollback()
        if not _is_duplicate(error):
            raise
        return jsonify({"error": "Email already in use"}), 409

    return jsonify({"message": "User created", "user_id": id}), 201

@require_permission("manage_users")
def update_user(id):
    data = request.get_json(silent=True) or {}

    missing = _missing_fields(data, ["username", "email", "role_id"])
    if missing:
        return jsonify({"error": f"Missing fields: {', '.join(missing)}"}), 400

    if not _role_exists(data["role_id"]):
        return jsonify({"error": "Role not found"}), 400

    # The password is optional here: None means "keep the current one"
    password = data.get("password")

    try:
        result = db_session.execute(text(UserQueries.update()), {
            "id": id,
            "username": data["username"],
            "password": generate_password_hash(password) if password else None,
            "email": data["email"],
            "role_id": data["role_id"],
        })
        db_session.commit()
    except IntegrityError as error:
        db_session.rollback()
        if not _is_duplicate(error):
            raise
        return jsonify({"error": "Email already in use"}), 409

    if result.rowcount == 0:
        return jsonify({"error": "User not found"}), 404

    return jsonify({"message": "User updated"})

@require_permission("manage_users")
def delete_user(id):
    result = db_session.execute(text(UserQueries.delete()), {"id": id})
    db_session.commit()

    if result.rowcount == 0:
        return jsonify({"error": "User not found"}), 404

    return jsonify({"message": "User deleted"})
