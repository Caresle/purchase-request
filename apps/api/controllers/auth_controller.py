from auth import create_token
from controllers.user_controller import to_user
from database import db_session
from flask import g, jsonify, request
from queries.user_queries import UserQueries
from sqlalchemy import text
from werkzeug.security import check_password_hash, generate_password_hash

# Checked when the email does not exist, so both cases take the same time to answer
NO_USER_HASH = generate_password_hash("")

def login():
    data = request.get_json(silent=True)
    data = data if isinstance(data, dict) else {}
    email, password = data.get("email"), data.get("password")

    if not isinstance(email, str) or not isinstance(password, str) or not email or not password:
        return jsonify({"error": "Missing fields: email, password"}), 400

    row = db_session.execute(text(UserQueries.get_by_email()), {"email": email.strip()}).mappings().first()
    valid = check_password_hash(row["password"] if row else NO_USER_HASH, password)

    # Same message for every case, to not tell which emails have an account
    if row is None or not valid:
        return jsonify({"error": "Wrong email or password"}), 401

    return jsonify({"token": create_token(row), "user": to_user(row)})

def get_me():
    return jsonify(to_user(g.user))
