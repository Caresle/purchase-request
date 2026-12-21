from queries.departments_queries import DepartmentQueries
from flask import jsonify, request
from sqlalchemy import text
from database import db_session

def get_departments():
    rows = db_session.execute(
        text(DepartmentQueries.get_all())
    ).mappings().all()

    return jsonify([dict(row) for row in rows])
