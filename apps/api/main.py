from flask import Flask

def create_app():
    app = Flask(__name__)

    from routes.department_route import department_bp
    from routes.vendor_route import vendor_bp
    from routes.request_route import request_bp
    from routes.user_route import user_bp

    @app.route("/api/")
    def main():
        return "API"

    app.register_blueprint(department_bp, url_prefix="/api/departments")
    app.register_blueprint(vendor_bp, url_prefix="/api/vendors")
    app.register_blueprint(request_bp, url_prefix="/api/requests")
    app.register_blueprint(user_bp, url_prefix="/api/users")

    from database import db_session

    @app.teardown_appcontext
    def shutdown_session(exception=None):
        db_session.remove()

    return app
