from database import db_session
from queries.vendor_queries import VendorQueries
from sqlalchemy import text
from flask import jsonify

def get_vendors():
    rows = db_session.execute(text(VendorQueries.get_all())).mappings().all()
    return jsonify([dict(row) for row in rows])

def get_vendor(id):
    row = db_session.execute(text(VendorQueries.get_by_id()), {"id": id}).mappings().first()

    if row is None:
        return jsonify({"error": "User not found"}), 400

    return jsonify(dict(row))
