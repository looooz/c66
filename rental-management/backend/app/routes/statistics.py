from flask import Blueprint, request, jsonify
from app.database import get_db

statistics_bp = Blueprint('statistics', __name__)

@statistics_bp.route('/overview', methods=['GET'])
def get_overview():
    conn = get_db()
    cursor = conn.cursor()
    
    cursor.execute('SELECT COUNT(*) as count FROM properties')
    properties_count = cursor.fetchone()['count']
    
    cursor.execute('SELECT COUNT(*) as count FROM tenants')
    tenants_count = cursor.fetchone()['count']
    
    cursor.execute('SELECT COUNT(*) as count FROM contracts WHERE status = "active"')
    active_contracts = cursor.fetchone()['count']
    
    cursor.execute('''
        SELECT COALESCE(SUM(amount_paid), 0) as total
        FROM rents
    ''')
    total_rent_income = cursor.fetchone()['total']
    
    cursor.execute('''
        SELECT COALESCE(SUM(amount_paid), 0) as total
        FROM expenses
    ''')
    total_expenses = cursor.fetchone()['total']
    
    cursor.execute('''
        SELECT COUNT(*) as count
        FROM rents WHERE is_overdue = 1 AND amount_due > amount_paid
    ''')
    overdue_count = cursor.fetchone()['count']
    
    cursor.execute('''
        SELECT COUNT(*) as count FROM repairs WHERE status = "pending"
    ''')
    pending_repairs = cursor.fetchone()['count']
    
    conn.close()
    
    return jsonify({
        'properties_count': properties_count,
        'tenants_count': tenants_count,
        'active_contracts': active_contracts,
        'total_rent_income': total_rent_income,
        'total_expenses': total_expenses,
        'net_income': total_rent_income - total_expenses,
        'overdue_count': overdue_count,
        'pending_repairs': pending_repairs
    })

@statistics_bp.route('/monthly-income', methods=['GET'])
def get_monthly_income():
    year = request.args.get('year', '2024')
    conn = get_db()
    cursor = conn.cursor()
    
    cursor.execute('''
        SELECT month, COALESCE(SUM(amount_paid), 0) as income
        FROM rents
        WHERE month LIKE ?
        GROUP BY month
        ORDER BY month
    ''', (f'{year}-%',))
    
    data = [dict(row) for row in cursor.fetchall()]
    conn.close()
    
    result = []
    for m in range(1, 13):
        month_str = f'{year}-{m:02d}'
        income = 0
        for d in data:
            if d['month'] == month_str:
                income = d['income']
                break
        result.append({'month': month_str, 'income': income})
    
    return jsonify(result)

@statistics_bp.route('/expense-types', methods=['GET'])
def get_expense_types():
    year = request.args.get('year', '2024')
    conn = get_db()
    cursor = conn.cursor()
    
    cursor.execute('''
        SELECT expense_type, COALESCE(SUM(amount_paid), 0) as total
        FROM expenses
        WHERE month LIKE ?
        GROUP BY expense_type
    ''', (f'{year}-%',))
    
    data = [dict(row) for row in cursor.fetchall()]
    conn.close()
    return jsonify(data)

@statistics_bp.route('/annual-roi', methods=['GET'])
def get_annual_roi():
    conn = get_db()
    cursor = conn.cursor()
    
    cursor.execute('SELECT COALESCE(SUM(purchase_price), 0) as total FROM properties')
    total_property_value = cursor.fetchone()['total']
    
    cursor.execute('''
        SELECT COALESCE(SUM(amount_paid), 0) as total
        FROM rents
    ''')
    total_rent_income = cursor.fetchone()['total']
    
    conn.close()
    
    roi = 0
    if total_property_value > 0:
        roi = (total_rent_income / total_property_value) * 100
    
    return jsonify({
        'total_property_value': total_property_value,
        'total_rent_income': total_rent_income,
        'roi': round(roi, 2)
    })

@statistics_bp.route('/property-income', methods=['GET'])
def get_property_income():
    conn = get_db()
    cursor = conn.cursor()
    
    cursor.execute('''
        SELECT p.id, p.name, COALESCE(SUM(r.amount_paid), 0) as total_income
        FROM properties p
        LEFT JOIN contracts c ON p.id = c.property_id
        LEFT JOIN rents r ON c.id = r.contract_id
        GROUP BY p.id, p.name
        ORDER BY total_income DESC
    ''')
    
    data = [dict(row) for row in cursor.fetchall()]
    conn.close()
    return jsonify(data)
