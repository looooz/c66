from flask import Blueprint, request, jsonify
from app.database import get_db

properties_bp = Blueprint('properties', __name__)

@properties_bp.route('/', methods=['GET'])
def get_properties():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM properties ORDER BY created_at DESC')
    properties = [dict(row) for row in cursor.fetchall()]
    conn.close()
    return jsonify(properties)

@properties_bp.route('/<int:id>', methods=['GET'])
def get_property(id):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM properties WHERE id = ?', (id,))
    prop = cursor.fetchone()
    conn.close()
    if prop is None:
        return jsonify({'error': 'Property not found'}), 404
    return jsonify(dict(prop))

@properties_bp.route('/', methods=['POST'])
def create_property():
    data = request.json
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
        INSERT INTO properties (name, address, layout, area, property_type, 
                               purchase_date, purchase_price, photo)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ''', (
        data.get('name'),
        data.get('address'),
        data.get('layout'),
        data.get('area'),
        data.get('property_type'),
        data.get('purchase_date'),
        data.get('purchase_price'),
        data.get('photo')
    ))
    conn.commit()
    prop_id = cursor.lastrowid
    conn.close()
    return jsonify({'id': prop_id, 'message': 'Property created successfully'}), 201

@properties_bp.route('/<int:id>', methods=['PUT'])
def update_property(id):
    data = request.json
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
        UPDATE properties SET name=?, address=?, layout=?, area=?, 
               property_type=?, purchase_date=?, purchase_price=?, photo=?
        WHERE id=?
    ''', (
        data.get('name'),
        data.get('address'),
        data.get('layout'),
        data.get('area'),
        data.get('property_type'),
        data.get('purchase_date'),
        data.get('purchase_price'),
        data.get('photo'),
        id
    ))
    conn.commit()
    conn.close()
    return jsonify({'message': 'Property updated successfully'})

@properties_bp.route('/<int:id>', methods=['DELETE'])
def delete_property(id):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('DELETE FROM properties WHERE id=?', (id,))
    conn.commit()
    conn.close()
    return jsonify({'message': 'Property deleted successfully'})
