import json
import math
from datetime import datetime

from database import db_session
from queries.request_queries import RequestQueries
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError
from flask import jsonify, request

# Errors thrown by p_pr_status_request -> HTTP status
PROCEDURE_ERRORS = {
    50403: (403, "You don't have permission to do this change"),
    50404: (404, "Request not found"),
    50409: (409, "The request cannot change to that status"),
}

# Statuses a user can send. Compared here because SQL Server ignores the case and the
# trailing spaces, so "SUBMITTED" would be accepted and saved like that.
STATUSES = ("submitted", "director", "approved", "hold", "rejected")

MAX_INT = 2_147_483_647  # SQL Server int

def _to_request(row):
    data = dict(row)

    # The view returns details as a JSON string (NULL when there are none)
    details = data.get("details")
    data["details"] = json.loads(details) if details else []

    for field in ("needed_by", "created_at", "updated_at"):
        if data.get(field) is not None:
            data[field] = data[field].isoformat()

    return data

def _error(message, status):
    db_session.rollback()
    return jsonify({"error": message}), status

def _body():
    data = request.get_json(silent=True)
    return data if isinstance(data, dict) else {}

def _is_id(value):
    return type(value) is int and 0 < value <= MAX_INT

def _is_text(value):
    return isinstance(value, str) and 0 < len(value.strip()) <= 255

def _exists(query, params):
    return db_session.execute(text(query), params).first() is not None

def _find(id):
    return db_session.execute(text(RequestQueries.get_status()), {"id": id}).mappings().first()

def _validate(data):
    """Return (values, details, error) for the fields shared by create and update."""
    if not _is_text(data.get("name")):
        return None, None, "name is required (max 255 characters)"

    description = data.get("description")
    if description is not None and not isinstance(description, str):
        return None, None, "description must be a text"

    needed_by = data.get("needed_by") or None
    if needed_by is not None:
        try:
            needed_by = datetime.strptime(needed_by, "%Y-%m-%d")
        except (TypeError, ValueError):
            return None, None, "needed_by must be a date (YYYY-MM-DD)"

    department_id = data.get("department_id")
    if department_id is not None and not (
        _is_id(department_id) and _exists(RequestQueries.department_exists(), {"id": department_id})
    ):
        return None, None, "Department not found"

    vendor_id = data.get("vendor_id")
    if vendor_id is not None and not (
        _is_id(vendor_id) and _exists(RequestQueries.vendor_exists(), {"id": vendor_id})
    ):
        return None, None, "Vendor not found"

    lines = data.get("details")
    if lines is None:
        lines = []
    if not isinstance(lines, list):
        return None, None, "details must be a list"

    details = []
    for number, line in enumerate(lines, start=1):
        if not isinstance(line, dict) or not _is_text(line.get("item_name")):
            return None, None, f"details[{number}]: item_name is required (max 255 characters)"

        qty = line.get("qty")
        if type(qty) is not int or not 0 <= qty <= MAX_INT:
            return None, None, f"details[{number}]: qty must be a whole number, 0 or more"

        unit_price = line.get("unit_price", 0)
        if type(unit_price) not in (int, float) or not 0 <= unit_price <= 1e15 or not math.isfinite(unit_price):
            return None, None, f"details[{number}]: unit_price must be a number, 0 or more"

        details.append({
            "item_name": line["item_name"].strip(),
            "qty": qty,
            "unit_price": float(unit_price),
        })

    values = {
        "name": data["name"].strip(),
        "department_id": department_id,
        "vendor_id": vendor_id,
        "description": description,
        "needed_by": needed_by,
    }
    return values, details, None

def _save_details(id, details):
    if details:
        db_session.execute(
            text(RequestQueries.create_detail()),
            [{"request_id": id, **detail} for detail in details],
        )

def _check_draft_owner(id, user_id):
    """Only the requester can edit or delete a request, and only while it is a draft."""
    if not _is_id(user_id):
        return _error("user_id is required", 400)

    row = _find(id)
    if row is None:
        return _error("Request not found", 404)
    if row["user_id"] != user_id or not _exists(RequestQueries.can_create(), {"user_id": user_id}):
        return _error("You don't have permission to change this request", 403)
    if row["status"] != "draft":
        return _error("Only draft requests can be changed", 409)

    return None

def get_requests():
    rows = db_session.execute(text(RequestQueries.get_all())).mappings().all()
    return jsonify([_to_request(row) for row in rows])

def get_request(id):
    row = db_session.execute(text(RequestQueries.get_by_id()), {"id": id}).mappings().first()

    if row is None:
        return jsonify({"error": "Request not found"}), 404

    return jsonify(_to_request(row))

def create_request():
    data = _body()

    # TODO: take the user from the session when there is a login
    user_id = data.get("user_id")
    if not _is_id(user_id):
        return _error("user_id is required", 400)
    if not _exists(RequestQueries.can_create(), {"user_id": user_id}):
        return _error("You don't have permission to create requests", 403)

    values, details, error = _validate(data)
    if error:
        return _error(error, 400)

    id = db_session.execute(text(RequestQueries.create()), {**values, "user_id": user_id}).scalar_one()
    _save_details(id, details)
    db_session.commit()

    return jsonify({"message": "Request created", "request_id": id}), 201

def update_request(id):
    data = _body()

    denied = _check_draft_owner(id, data.get("user_id"))
    if denied:
        return denied

    values, details, error = _validate(data)
    if error:
        return _error(error, 400)

    result = db_session.execute(text(RequestQueries.update()), {**values, "id": id})
    if result.rowcount == 0:  # submitted or deleted after the check
        return _error("Only draft requests can be changed", 409)

    # The lines sent replace the saved ones
    db_session.execute(text(RequestQueries.delete_details()), {"id": id})
    _save_details(id, details)
    db_session.commit()

    return jsonify({"message": "Request updated"})

def delete_request(id):
    denied = _check_draft_owner(id, _body().get("user_id"))
    if denied:
        return denied

    # The lines go first because of the foreign key
    db_session.execute(text(RequestQueries.delete_details()), {"id": id})
    result = db_session.execute(text(RequestQueries.delete()), {"id": id})
    if result.rowcount == 0:  # submitted or deleted after the check
        return _error("Only draft requests can be changed", 409)
    db_session.commit()

    return jsonify({"message": "Request deleted"})

def update_request_status(id):
    data = _body()
    user_id, status = data.get("user_id"), data.get("status")

    if not _is_id(user_id):
        return _error("user_id is required", 400)
    if status not in STATUSES:
        return _error(f"status must be one of: {', '.join(STATUSES)}", 400)
    if not _is_id(id):  # too big for the procedure parameter
        return _error("Request not found", 404)

    try:
        # The procedure checks the permissions and the allowed changes
        row = db_session.execute(text(RequestQueries.update_status()), {
            "id": id,
            "user_id": user_id,
            "status": status,
        }).mappings().one()
    except DBAPIError as error:
        code = error.orig.args[0] if error.orig.args else None
        if code not in PROCEDURE_ERRORS:
            raise
        http_status, message = PROCEDURE_ERRORS[code]
        return _error(message, http_status)

    # A request needs a vendor and priced lines to be reviewed. Checked before the
    # commit, so the change is undone when something is missing.
    if row["status"] == "submitted":
        lines = db_session.execute(text(RequestQueries.count_details()), {"id": id}).mappings().one()
        if _find(id)["vendor_id"] is None:
            return _error("A vendor is required to submit the request", 400)
        if lines["total"] == 0 or lines["valid"] != lines["total"]:
            return _error("At least one item is required, all with qty and unit_price above 0", 400)

    db_session.commit()

    # Can be different from the one sent: over the limit, "approved" gives "director"
    return jsonify({"message": "Status updated", "status": row["status"]})
