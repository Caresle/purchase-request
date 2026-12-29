import click
from database import db_session
from queries.user_queries import UserQueries
from sqlalchemy import text
from werkzeug.security import generate_password_hash

@click.command("create-admin")
@click.option("--username", prompt="Name")
@click.option("--email", prompt=True)
@click.option("--password", prompt=True, hide_input=True, confirmation_prompt=True)
def create_admin(username, email, password):
    """Create the first admin. The users endpoints need one, so it can't be done from the API."""
    exists = db_session.execute(text(UserQueries.email_exists()), {"email": email}).first()
    if exists:
        raise click.ClickException("Email already in use")

    db_session.execute(text(UserQueries.create_admin()), {
        "username": username,
        "email": email,
        "password": generate_password_hash(password),
    })
    db_session.commit()
    click.echo(f"Admin {email} created")
