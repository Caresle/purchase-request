from flask import jsonify, request

def get_departments():
    return jsonify(["dep1", "dep2"])
