import json

from database import db_session
from flask import jsonify
from queries.role_queries import RoleQueries
from sqlalchemy import text

def _to_role(row):
    role = dict(row)
    # The view returns permissions as a JSON string (NULL when there are none)
    role["permissions"] = json.loads(role["permissions"] or "[]")
    return role

def get_roles():
    rows = db_session.execute(text(RoleQueries.get_all())).mappings().all()
    return jsonify([_to_role(row) for row in rows])
