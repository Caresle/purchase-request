from flask import Flask

def create_app():
    app = Flask(__name__)

    from routes.department_route import department_bp

    @app.route("/api/")
    def main():
        return "API"

    app.register_blueprint(department_bp, url_prefix="/api/departments")

    return app
