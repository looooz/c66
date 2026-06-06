from flask import Blueprint, request, jsonify
from app.database import get_db
from datetime import datetime

contracts_bp = Blueprint('contracts', __name__)

@contracts_bp.route('/', methods=['GET'])
def get_contracts():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
        SELECT c.*, p.name as property_name, t.name as tenant_name
        FROM contracts c
        LEFT JOIN properties p ON c.property_id = p.id
        LEFT JOIN tenants t ON c.tenant_id = t.id
        ORDER BY c.created_at DESC
    ''')
    contracts = [dict(row) for row in cursor.fetchall()]
    conn.close()
    return jsonify(contracts)

@contracts_bp.route('/<int:id>', methods=['GET'])
def get_contract(id):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
        SELECT c.*, p.name as property_name, t.name as tenant_name
        FROM contracts c
        LEFT JOIN properties p ON c.property_id = p.id
        LEFT JOIN tenants t ON c.tenant_id = t.id
        WHERE c.id = ?
    ''', (id,))
    contract = cursor.fetchone()
    conn.close()
    if contract is None:
        return jsonify({'error': 'Contract not found'}), 404
    return jsonify(dict(contract))

@contracts_bp.route('/', methods=['POST'])
def create_contract():
    data = request.json
    conn = get_db()
    cursor = conn.cursor()
    
    contract_no = data.get('contract_no')
    if not contract_no:
        contract_no = f"CT{datetime.now().strftime('%Y%m%d%H%M%S')}"
    
    cursor.execute('''
        INSERT INTO contracts (contract_no, property_id, tenant_id, start_date, 
                              end_date, monthly_rent, deposit, payment_method, 
                              payment_day, attachment, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ''', (
        contract_no,
        data.get('property_id'),
        data.get('tenant_id'),
        data.get('start_date'),
        data.get('end_date'),
        data.get('monthly_rent'),
        data.get('deposit'),
        data.get('payment_method'),
        data.get('payment_day'),
        data.get('attachment'),
        data.get('status', 'active')
    ))
    conn.commit()
    contract_id = cursor.lastrowid
    conn.close()
    return jsonify({'id': contract_id, 'message': 'Contract created successfully'}), 201

@contracts_bp.route('/<int:id>', methods=['PUT'])
def update_contract(id):
    data = request.json
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
        UPDATE contracts SET property_id=?, tenant_id=?, start_date=?, 
               end_date=?, monthly_rent=?, deposit=?, payment_method=?,
               payment_day=?, attachment=?, status=?
        WHERE id=?
    ''', (
        data.get('property_id'),
        data.get('tenant_id'),
        data.get('start_date'),
        data.get('end_date'),
        data.get('monthly_rent'),
        data.get('deposit'),
        data.get('payment_method'),
        data.get('payment_day'),
        data.get('attachment'),
        data.get('status'),
        id
    ))
    conn.commit()
    conn.close()
    return jsonify({'message': 'Contract updated successfully'})

@contracts_bp.route('/<int:id>', methods=['DELETE'])
def delete_contract(id):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('DELETE FROM contracts WHERE id=?', (id,))
    conn.commit()
    conn.close()
    return jsonify({'message': 'Contract deleted successfully'})
