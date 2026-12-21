from flask import jsonify, request

def get_requests():
    return jsonify(["request1", "request2"])

def get_request(id):
    return jsonify({"id": id, "name": f"request{id}"})

def create_request():
    data = request.get_json(silent=True) or {}
    return jsonify({"message": "Request created", "data": data}), 201

def update_request(id):
    data = request.get_json(silent=True) or {}
    return jsonify({"message": f"Request {id} updated", "data": data})

def delete_request(id):
    return jsonify({"message": f"Request {id} deleted"})
