from flask import Blueprint
from controllers import department_controller as ctrl

department_bp = Blueprint("departments", __name__)

department_bp.add_url_rule("/", view_func=ctrl.get_departments, methods=["GET"])
