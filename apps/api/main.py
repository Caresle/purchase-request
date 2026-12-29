from flask import Flask

def create_app():
    app = Flask(__name__)

    from auth import load_user
    from commands import create_admin
    from routes.auth_route import auth_bp
    from routes.department_route import department_bp
    from routes.vendor_route import vendor_bp
    from routes.request_route import request_bp
    from routes.role_route import role_bp
    from routes.user_route import user_bp

    @app.route("/api/")
    def main():
        return "API"

    # Every endpoint needs a signed-in user, except the public ones listed in auth.py
    app.before_request(load_user)

    app.register_blueprint(auth_bp, url_prefix="/api/auth")
    app.register_blueprint(department_bp, url_prefix="/api/departments")
    app.register_blueprint(vendor_bp, url_prefix="/api/vendors")
    app.register_blueprint(request_bp, url_prefix="/api/requests")
    app.register_blueprint(role_bp, url_prefix="/api/roles")
    app.register_blueprint(user_bp, url_prefix="/api/users")

    app.cli.add_command(create_admin)

    from database import db_session

    @app.teardown_appcontext
    def shutdown_session(exception=None):
        db_session.remove()

    return app
