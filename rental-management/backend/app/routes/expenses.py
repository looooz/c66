from flask import Blueprint, request, jsonify
from app.database import get_db

expenses_bp = Blueprint('expenses', __name__)

@expenses_bp.route('/', methods=['GET'])
def get_expenses():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
        SELECT e.*, p.name as property_name
        FROM expenses e
        LEFT JOIN properties p ON e.property_id = p.id
        ORDER BY e.month DESC, e.created_at DESC
    ''')
    expenses = [dict(row) for row in cursor.fetchall()]
    conn.close()
    return jsonify(expenses)

@expenses_bp.route('/<int:id>', methods=['GET'])
def get_expense(id):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM expenses WHERE id = ?', (id,))
    expense = cursor.fetchone()
    conn.close()
    if expense is None:
        return jsonify({'error': 'Expense record not found'}), 404
    return jsonify(dict(expense))

@expenses_bp.route('/', methods=['POST'])
def create_expense():
    data = request.json
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
        INSERT INTO expenses (property_id, expense_type, month, amount_due, 
                             amount_paid, payment_date, receipt, reading_start, 
                             reading_end, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ''', (
        data.get('property_id'),
        data.get('expense_type'),
        data.get('month'),
        data.get('amount_due'),
        data.get('amount_paid', 0),
        data.get('payment_date'),
        data.get('receipt'),
        data.get('reading_start'),
        data.get('reading_end'),
        data.get('notes')
    ))
    conn.commit()
    expense_id = cursor.lastrowid
    conn.close()
    return jsonify({'id': expense_id, 'message': 'Expense record created successfully'}), 201

@expenses_bp.route('/<int:id>', methods=['PUT'])
def update_expense(id):
    data = request.json
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
        UPDATE expenses SET property_id=?, expense_type=?, month=?, amount_due=?,
               amount_paid=?, payment_date=?, receipt=?, reading_start=?,
               reading_end=?, notes=?
        WHERE id=?
    ''', (
        data.get('property_id'),
        data.get('expense_type'),
        data.get('month'),
        data.get('amount_due'),
        data.get('amount_paid'),
        data.get('payment_date'),
        data.get('receipt'),
        data.get('reading_start'),
        data.get('reading_end'),
        data.get('notes'),
        id
    ))
    conn.commit()
    conn.close()
    return jsonify({'message': 'Expense record updated successfully'})

@expenses_bp.route('/<int:id>', methods=['DELETE'])
def delete_expense(id):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('DELETE FROM expenses WHERE id=?', (id,))
    conn.commit()
    conn.close()
    return jsonify({'message': 'Expense record deleted successfully'})
