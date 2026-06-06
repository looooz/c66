from flask import Blueprint, request, jsonify
from app.database import get_db
from datetime import datetime

rents_bp = Blueprint('rents', __name__)

@rents_bp.route('/', methods=['GET'])
def get_rents():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
        SELECT r.*, c.contract_no, p.name as property_name, t.name as tenant_name
        FROM rents r
        LEFT JOIN contracts c ON r.contract_id = c.id
        LEFT JOIN properties p ON c.property_id = p.id
        LEFT JOIN tenants t ON c.tenant_id = t.id
        ORDER BY r.month DESC
    ''')
    rents = [dict(row) for row in cursor.fetchall()]
    conn.close()
    return jsonify(rents)

@rents_bp.route('/<int:id>', methods=['GET'])
def get_rent(id):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM rents WHERE id = ?', (id,))
    rent = cursor.fetchone()
    conn.close()
    if rent is None:
        return jsonify({'error': 'Rent record not found'}), 404
    return jsonify(dict(rent))

@rents_bp.route('/', methods=['POST'])
def create_rent():
    data = request.json
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
        INSERT INTO rents (contract_id, month, amount_due, amount_paid, 
                          payment_date, payment_method, is_overdue, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ''', (
        data.get('contract_id'),
        data.get('month'),
        data.get('amount_due'),
        data.get('amount_paid', 0),
        data.get('payment_date'),
        data.get('payment_method'),
        data.get('is_overdue', 0),
        data.get('notes')
    ))
    conn.commit()
    rent_id = cursor.lastrowid
    conn.close()
    return jsonify({'id': rent_id, 'message': 'Rent record created successfully'}), 201

@rents_bp.route('/generate-year', methods=['POST'])
def generate_year_rents():
    data = request.json
    contract_id = data.get('contract_id')
    year = data.get('year', datetime.now().year)
    
    conn = get_db()
    cursor = conn.cursor()
    
    cursor.execute('SELECT * FROM contracts WHERE id = ?', (contract_id,))
    contract = cursor.fetchone()
    
    if not contract:
        conn.close()
        return jsonify({'error': 'Contract not found'}), 404
    
    monthly_rent = contract['monthly_rent']
    created_count = 0
    
    for month in range(1, 13):
        month_str = f"{year}-{month:02d}"
        cursor.execute('SELECT id FROM rents WHERE contract_id = ? AND month = ?', 
                       (contract_id, month_str))
        if not cursor.fetchone():
            cursor.execute('''
                INSERT INTO rents (contract_id, month, amount_due, amount_paid, is_overdue)
                VALUES (?, ?, ?, 0, 0)
            ''', (contract_id, month_str, monthly_rent))
            created_count += 1
    
    conn.commit()
    conn.close()
    return jsonify({'message': f'Generated {created_count} rent records for {year}'})

@rents_bp.route('/<int:id>/pay', methods=['POST'])
def pay_rent(id):
    data = request.json
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
        UPDATE rents SET amount_paid=?, payment_date=?, payment_method=?, notes=?
        WHERE id=?
    ''', (
        data.get('amount_paid'),
        data.get('payment_date', datetime.now().strftime('%Y-%m-%d')),
        data.get('payment_method'),
        data.get('notes'),
        id
    ))
    conn.commit()
    conn.close()
    return jsonify({'message': 'Rent payment recorded successfully'})

@rents_bp.route('/<int:id>', methods=['PUT'])
def update_rent(id):
    data = request.json
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
        UPDATE rents SET contract_id=?, month=?, amount_due=?, amount_paid=?,
               payment_date=?, payment_method=?, is_overdue=?, notes=?
        WHERE id=?
    ''', (
        data.get('contract_id'),
        data.get('month'),
        data.get('amount_due'),
        data.get('amount_paid'),
        data.get('payment_date'),
        data.get('payment_method'),
        data.get('is_overdue'),
        data.get('notes'),
        id
    ))
    conn.commit()
    conn.close()
    return jsonify({'message': 'Rent record updated successfully'})

@rents_bp.route('/<int:id>', methods=['DELETE'])
def delete_rent(id):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('DELETE FROM rents WHERE id=?', (id,))
    conn.commit()
    conn.close()
    return jsonify({'message': 'Rent record deleted successfully'})

@rents_bp.route('/statistics/overdue', methods=['GET'])
def overdue_statistics():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
        SELECT COUNT(*) as count, COALESCE(SUM(amount_due - amount_paid), 0) as total
        FROM rents 
        WHERE is_overdue = 1 AND amount_due > amount_paid
    ''')
    result = dict(cursor.fetchone())
    conn.close()
    return jsonify(result)
