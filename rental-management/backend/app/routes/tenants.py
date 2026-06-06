from flask import Blueprint, request, jsonify
from app.database import get_db

tenants_bp = Blueprint('tenants', __name__)

@tenants_bp.route('/', methods=['GET'])
def get_tenants():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM tenants ORDER BY created_at DESC')
    tenants = [dict(row) for row in cursor.fetchall()]
    conn.close()
    return jsonify(tenants)

@tenants_bp.route('/<int:id>', methods=['GET'])
def get_tenant(id):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM tenants WHERE id = ?', (id,))
    tenant = cursor.fetchone()
    conn.close()
    if tenant is None:
        return jsonify({'error': 'Tenant not found'}), 404
    return jsonify(dict(tenant))

@tenants_bp.route('/', methods=['POST'])
def create_tenant():
    data = request.json
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
        INSERT INTO tenants (name, phone, id_card, emergency_contact, 
                            emergency_phone, occupation, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    ''', (
        data.get('name'),
        data.get('phone'),
        data.get('id_card'),
        data.get('emergency_contact'),
        data.get('emergency_phone'),
        data.get('occupation'),
        data.get('notes')
    ))
    conn.commit()
    tenant_id = cursor.lastrowid
    conn.close()
    return jsonify({'id': tenant_id, 'message': 'Tenant created successfully'}), 201

@tenants_bp.route('/<int:id>', methods=['PUT'])
def update_tenant(id):
    data = request.json
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
        UPDATE tenants SET name=?, phone=?, id_card=?, emergency_contact=?,
               emergency_phone=?, occupation=?, notes=?
        WHERE id=?
    ''', (
        data.get('name'),
        data.get('phone'),
        data.get('id_card'),
        data.get('emergency_contact'),
        data.get('emergency_phone'),
        data.get('occupation'),
        data.get('notes'),
        id
    ))
    conn.commit()
    conn.close()
    return jsonify({'message': 'Tenant updated successfully'})

@tenants_bp.route('/<int:id>', methods=['DELETE'])
def delete_tenant(id):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('DELETE FROM tenants WHERE id=?', (id,))
    conn.commit()
    conn.close()
    return jsonify({'message': 'Tenant deleted successfully'})
