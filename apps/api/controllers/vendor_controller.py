from flask import jsonify

def get_vendors():
    return jsonify(["vendor1", "vendor2"])

def get_vendor(id):
    return jsonify({"id": id, "name": f"vendor{id}"})
