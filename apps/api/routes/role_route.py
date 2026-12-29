from flask import Blueprint
from controllers import role_controller as ctrl

role_bp = Blueprint("roles", __name__)

role_bp.add_url_rule("/", view_func=ctrl.get_roles, methods=["GET"])
