from flask import Blueprint
from controllers import request_controller as ctrl

request_bp = Blueprint("requests", __name__)

request_bp.add_url_rule("/", view_func=ctrl.get_requests, methods=["GET"])
request_bp.add_url_rule("/<int:id>", view_func=ctrl.get_request, methods=["GET"])
request_bp.add_url_rule("/", view_func=ctrl.create_request, methods=["POST"])
request_bp.add_url_rule("/<int:id>", view_func=ctrl.update_request, methods=["PUT"])
request_bp.add_url_rule("/<int:id>", view_func=ctrl.delete_request, methods=["DELETE"])
request_bp.add_url_rule("/<int:id>/status", view_func=ctrl.update_request_status, methods=["PUT"])
