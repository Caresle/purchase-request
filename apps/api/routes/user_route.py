from flask import Blueprint
from controllers import user_controller as ctrl

user_bp = Blueprint("users", __name__)

user_bp.add_url_rule("/", view_func=ctrl.get_users, methods=["GET"])
user_bp.add_url_rule("/who-can", view_func=ctrl.get_who_can, methods=["GET"])
user_bp.add_url_rule("/<int:id>", view_func=ctrl.get_user, methods=["GET"])
user_bp.add_url_rule("/", view_func=ctrl.create_user, methods=["POST"])
user_bp.add_url_rule("/<int:id>", view_func=ctrl.update_user, methods=["PUT"])
user_bp.add_url_rule("/<int:id>", view_func=ctrl.delete_user, methods=["DELETE"])
