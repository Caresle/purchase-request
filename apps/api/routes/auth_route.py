from flask import Blueprint
from controllers import auth_controller as ctrl

auth_bp = Blueprint("auth", __name__)

auth_bp.add_url_rule("/login", view_func=ctrl.login, methods=["POST"])
auth_bp.add_url_rule("/me", view_func=ctrl.get_me, methods=["GET"])
