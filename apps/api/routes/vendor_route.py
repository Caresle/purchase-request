from flask import Blueprint
from controllers import vendor_controller as ctrl

vendor_bp = Blueprint("vendors", __name__)

vendor_bp.add_url_rule("/", view_func=ctrl.get_vendors, methods=["GET"])
vendor_bp.add_url_rule("/<int:id>", view_func=ctrl.get_vendor, methods=["GET"])
