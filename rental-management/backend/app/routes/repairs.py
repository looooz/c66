from flask import Blueprint, request, jsonify
from app.database import get_db

repairs_bp = Blueprint('repairs', __name__)

@repairs_bp.route('/', methods=['GET'])
def get_repairs():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
        SELECT r.*, p.name as property_name
        FROM repairs r
        LEFT JOIN properties p ON r.property_id = p.id
        ORDER BY r.report_date DESC
    ''')
    repairs = [dict(row) for row in cursor.fetchall()]
    conn.close()
    return jsonify(repairs)

@repairs_bp.route('/<int:id>', methods=['GET'])
def get_repair(id):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM repairs WHERE id = ?', (id,))
    repair = cursor.fetchone()
    conn.close()
    if repair is None:
        return jsonify({'error': 'Repair record not found'}), 404
    return jsonify(dict(repair))

@repairs_bp.route('/', methods=['POST'])
def create_repair():
    data = request.json
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
        INSERT INTO repairs (property_id, report_date, item, cost, repairer, 
                            status, photo, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ''', (
        data.get('property_id'),
        data.get('report_date'),
        data.get('item'),
        data.get('cost', 0),
        data.get('repairer'),
        data.get('status', 'pending'),
        data.get('photo'),
        data.get('notes')
    ))
    conn.commit()
    repair_id = cursor.lastrowid
    conn.close()
    return jsonify({'id': repair_id, 'message': 'Repair record created successfully'}), 201

@repairs_bp.route('/<int:id>', methods=['PUT'])
def update_repair(id):
    data = request.json
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
        UPDATE repairs SET property_id=?, report_date=?, item=?, cost=?,
               repairer=?, status=?, photo=?, notes=?
        WHERE id=?
    ''', (
        data.get('property_id'),
        data.get('report_date'),
        data.get('item'),
        data.get('cost'),
        data.get('repairer'),
        data.get('status'),
        data.get('photo'),
        data.get('notes'),
        id
    ))
    conn.commit()
    conn.close()
    return jsonify({'message': 'Repair record updated successfully'})

@repairs_bp.route('/<int:id>/complete', methods=['POST'])
def complete_repair(id):
    data = request.json
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
        UPDATE repairs SET status='completed', cost=?, repairer=?, notes=?
        WHERE id=?
    ''', (
        data.get('cost', 0),
        data.get('repairer'),
        data.get('notes'),
        id
    ))
    conn.commit()
    conn.close()
    return jsonify({'message': 'Repair marked as completed'})

@repairs_bp.route('/<int:id>', methods=['DELETE'])
def delete_repair(id):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('DELETE FROM repairs WHERE id=?', (id,))
    conn.commit()
    conn.close()
    return jsonify({'message': 'Repair record deleted successfully'})
