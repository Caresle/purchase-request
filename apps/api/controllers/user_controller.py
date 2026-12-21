from flask import jsonify, request

def get_users():
    return jsonify(["user1", "user2"])

def get_user(id):
    return jsonify({"id": id, "name": f"user{id}"})

def create_user():
    data = request.get_json(silent=True) or {}
    return jsonify({"message": "User created", "data": data}), 201

def update_user(id):
    data = request.get_json(silent=True) or {}
    return jsonify({"message": f"User {id} updated", "data": data})

def delete_user(id):
    return jsonify({"message": f"User {id} deleted"})
