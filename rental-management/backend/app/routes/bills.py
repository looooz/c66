from flask import Blueprint, request, jsonify
from app.database import get_db
from openpyxl import Workbook
from openpyxl.styles import Font, Alignment, PatternFill
from datetime import datetime
import os

bills_bp = Blueprint('bills', __name__)

EXPORT_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), 'exports')
os.makedirs(EXPORT_DIR, exist_ok=True)

@bills_bp.route('/annual/<int:contract_id>/<int:year>', methods=['GET'])
def get_annual_bill(contract_id, year):
    conn = get_db()
    cursor = conn.cursor()
    
    cursor.execute('''
        SELECT c.*, p.name as property_name, t.name as tenant_name, p.address as property_address
        FROM contracts c
        LEFT JOIN properties p ON c.property_id = p.id
        LEFT JOIN tenants t ON c.tenant_id = t.id
        WHERE c.id = ?
    ''', (contract_id,))
    contract = cursor.fetchone()
    
    if not contract:
        conn.close()
        return jsonify({'error': 'Contract not found'}), 404
    
    cursor.execute('''
        SELECT * FROM rents 
        WHERE contract_id = ? AND month LIKE ?
        ORDER BY month
    ''', (contract_id, f'{year}-%'))
    
    rents = [dict(row) for row in cursor.fetchall()]
    
    total_due = sum(r['amount_due'] for r in rents)
    total_paid = sum(r['amount_paid'] for r in rents)
    
    conn.close()
    
    return jsonify({
        'contract': dict(contract),
        'year': year,
        'rents': rents,
        'summary': {
            'total_due': total_due,
            'total_paid': total_paid,
            'total_owed': total_due - total_paid,
            'months_count': len(rents)
        }
    })

@bills_bp.route('/annual/export/<int:contract_id>/<int:year>', methods=['GET'])
def export_annual_bill(contract_id, year):
    from flask import send_file
    
    conn = get_db()
    cursor = conn.cursor()
    
    cursor.execute('''
        SELECT c.*, p.name as property_name, t.name as tenant_name, p.address as property_address
        FROM contracts c
        LEFT JOIN properties p ON c.property_id = p.id
        LEFT JOIN tenants t ON c.tenant_id = t.id
        WHERE c.id = ?
    ''', (contract_id,))
    contract = cursor.fetchone()
    
    if not contract:
        conn.close()
        return jsonify({'error': 'Contract not found'}), 404
    
    cursor.execute('''
        SELECT * FROM rents 
        WHERE contract_id = ? AND month LIKE ?
        ORDER BY month
    ''', (contract_id, f'{year}-%'))
    
    rents = cursor.fetchall()
    conn.close()
    
    wb = Workbook()
    ws = wb.active
    ws.title = f"{year}年账单"
    
    header_fill = PatternFill(start_color="4FC3F7", end_color="4FC3F7", fill_type="solid")
    header_font = Font(bold=True, color="FFFFFF")
    
    ws.merge_cells('A1:H1')
    ws['A1'] = f"{contract['property_name']} - {contract['tenant_name']} {year}年度租金账单"
    ws['A1'].font = Font(bold=True, size=14)
    ws['A1'].alignment = Alignment(horizontal='center')
    
    ws.merge_cells('A2:B2')
    ws['A2'] = f"合同编号: {contract['contract_no']}"
    ws.merge_cells('C2:D2')
    ws['C2'] = f"房产地址: {contract['property_address'] or '-'}"
    ws.merge_cells('E2:F2')
    ws['E2'] = f"月租金: ¥{contract['monthly_rent']}"
    ws.merge_cells('G2:H2')
    ws['G2'] = f"租赁期限: {contract['start_date']} 至 {contract['end_date']}"
    
    headers = ['月份', '应收金额', '实收金额', '收款日期', '付款方式', '是否逾期', '差额', '备注']
    for col, header in enumerate(headers, 1):
        cell = ws.cell(row=4, column=col, value=header)
        cell.font = header_font
        cell.fill = header_fill
        cell.alignment = Alignment(horizontal='center')
    
    total_due = 0
    total_paid = 0
    
    for row_idx, rent in enumerate(rents, 5):
        amount_owed = rent['amount_due'] - rent['amount_paid']
        total_due += rent['amount_due']
        total_paid += rent['amount_paid']
        
        ws.cell(row=row_idx, column=1, value=rent['month'])
        ws.cell(row=row_idx, column=2, value=rent['amount_due'])
        ws.cell(row=row_idx, column=3, value=rent['amount_paid'])
        ws.cell(row=row_idx, column=4, value=rent['payment_date'] or '-')
        ws.cell(row=row_idx, column=5, value=rent['payment_method'] or '-')
        ws.cell(row=row_idx, column=6, value='是' if rent['is_overdue'] else '否')
        ws.cell(row=row_idx, column=7, value=amount_owed)
        ws.cell(row=row_idx, column=8, value=rent['notes'] or '-')
        
        if amount_owed > 0:
            for col in range(1, 9):
                ws.cell(row=row_idx, column=col).fill = PatternFill(
                    start_color="FFEBEE", end_color="FFEBEE", fill_type="solid")
    
    summary_row = 5 + len(rents) + 1
    ws.merge_cells(f'A{summary_row}:B{summary_row}')
    ws[f'A{summary_row}'] = '合计'
    ws[f'A{summary_row}'].font = Font(bold=True)
    ws[f'C{summary_row}'] = total_due
    ws[f'C{summary_row}'].font = Font(bold=True)
    ws[f'D{summary_row}'] = total_paid
    ws[f'D{summary_row}'].font = Font(bold=True)
    ws[f'G{summary_row}'] = total_due - total_paid
    ws[f'G{summary_row}'].font = Font(bold=True, color="FF5757" if (total_due - total_paid) > 0 else "4CAF50")
    
    for col in range(1, 9):
        ws.column_dimensions[chr(64 + col)].width = 15
    
    filename = f"{contract['property_name']}_{contract['tenant_name']}_{year}年度账单_{datetime.now().strftime('%Y%m%d%H%M%S')}.xlsx"
    filepath = os.path.join(EXPORT_DIR, filename)
    wb.save(filepath)
    
    return send_file(filepath, as_attachment=True, download_name=filename)
