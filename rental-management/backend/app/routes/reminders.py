from flask import Blueprint, request, jsonify
from app.database import get_db
from datetime import datetime, timedelta

reminders_bp = Blueprint('reminders', __name__)

@reminders_bp.route('/contracts', methods=['GET'])
def get_contract_reminders():
    days = request.args.get('days', '30,15,7')
    day_list = [int(d) for d in days.split(',')]
    
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
        SELECT c.*, p.name as property_name, t.name as tenant_name
        FROM contracts c
        LEFT JOIN properties p ON c.property_id = p.id
        LEFT JOIN tenants t ON c.tenant_id = t.id
        WHERE c.status = "active"
    ''')
    contracts = [dict(row) for row in cursor.fetchall()]
    conn.close()
    
    today = datetime.now().date()
    reminders = []
    
    for contract in contracts:
        end_date = datetime.strptime(contract['end_date'], '%Y-%m-%d').date()
        days_remaining = (end_date - today).days
        
        if days_remaining in day_list or (days_remaining > 0 and days_remaining <= max(day_list)):
            level = 'urgent' if days_remaining <= 7 else 'warning' if days_remaining <= 15 else 'info'
            reminders.append({
                'type': 'contract',
                'contract': contract,
                'days_remaining': days_remaining,
                'level': level
            })
    
    reminders.sort(key=lambda x: x['days_remaining'])
    return jsonify(reminders)

@reminders_bp.route('/rents', methods=['GET'])
def get_rent_reminders():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
        SELECT r.*, c.contract_no, p.name as property_name, t.name as tenant_name,
               c.payment_day
        FROM rents r
        LEFT JOIN contracts c ON r.contract_id = c.id
        LEFT JOIN properties p ON c.property_id = p.id
        LEFT JOIN tenants t ON c.tenant_id = t.id
        WHERE r.amount_due > r.amount_paid
        ORDER BY r.month
    ''')
    rents = [dict(row) for row in cursor.fetchall()]
    conn.close()
    
    today = datetime.now().date()
    reminders = []
    
    for rent in rents:
        month = rent['month']
        payment_day = rent['payment_day'] or 1
        
        try:
            due_date = datetime.strptime(f"{month}-{payment_day:02d}", '%Y-%m-%d').date()
        except:
            continue
        
        days_overdue = (today - due_date).days
        
        if days_overdue > 0 or rent['is_overdue']:
            level = 'urgent' if days_overdue > 30 else 'warning' if days_overdue > 7 else 'info'
            reminders.append({
                'type': 'rent',
                'rent': rent,
                'days_overdue': days_overdue,
                'amount_owed': rent['amount_due'] - rent['amount_paid'],
                'level': level
            })
    
    reminders.sort(key=lambda x: x['days_overdue'], reverse=True)
    return jsonify(reminders)

@reminders_bp.route('/all', methods=['GET'])
def get_all_reminders():
    contract_reminders = get_contract_reminders().get_json()
    rent_reminders = get_rent_reminders().get_json()
    
    return jsonify({
        'contracts': contract_reminders,
        'rents': rent_reminders,
        'total_count': len(contract_reminders) + len(rent_reminders)
    })
