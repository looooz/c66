from flask import Blueprint, request, jsonify, send_file
from app.database import get_db
from openpyxl import Workbook
from openpyxl.styles import Font, Alignment
import os
from datetime import datetime

exports_bp = Blueprint('exports', __name__)

EXPORT_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), 'exports')
os.makedirs(EXPORT_DIR, exist_ok=True)

@exports_bp.route('/rents', methods=['GET'])
def export_rents():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
        SELECT r.month, c.contract_no, p.name as property_name, t.name as tenant_name,
               r.amount_due, r.amount_paid, r.payment_date, r.payment_method,
               CASE WHEN r.is_overdue = 1 THEN '是' ELSE '否' END as is_overdue, r.notes
        FROM rents r
        LEFT JOIN contracts c ON r.contract_id = c.id
        LEFT JOIN properties p ON c.property_id = p.id
        LEFT JOIN tenants t ON c.tenant_id = t.id
        ORDER BY r.month DESC
    ''')
    rows = cursor.fetchall()
    conn.close()
    
    wb = Workbook()
    ws = wb.active
    ws.title = "租金收入明细"
    
    headers = ['月份', '合同编号', '房产名称', '租客姓名', '应收金额', '实收金额', 
               '收款日期', '付款方式', '是否逾期', '备注']
    
    for col, header in enumerate(headers, 1):
        cell = ws.cell(row=1, column=col, value=header)
        cell.font = Font(bold=True)
        cell.alignment = Alignment(horizontal='center')
    
    for row_idx, row in enumerate(rows, 2):
        for col_idx, value in enumerate(row, 1):
            ws.cell(row=row_idx, column=col_idx, value=value)
    
    for col in ws.columns:
        max_length = 0
        column = col[0].column_letter
        for cell in col:
            try:
                if len(str(cell.value)) > max_length:
                    max_length = len(str(cell.value))
            except:
                pass
        adjusted_width = (max_length + 2)
        ws.column_dimensions[column].width = adjusted_width
    
    filename = f"租金收入明细_{datetime.now().strftime('%Y%m%d%H%M%S')}.xlsx"
    filepath = os.path.join(EXPORT_DIR, filename)
    wb.save(filepath)
    
    return send_file(filepath, as_attachment=True, download_name=filename)

@exports_bp.route('/expenses', methods=['GET'])
def export_expenses():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
        SELECT e.month, e.expense_type, p.name as property_name,
               e.amount_due, e.amount_paid, e.payment_date,
               e.reading_start, e.reading_end, e.notes
        FROM expenses e
        LEFT JOIN properties p ON e.property_id = p.id
        ORDER BY e.month DESC, e.expense_type
    ''')
    rows = cursor.fetchall()
    conn.close()
    
    wb = Workbook()
    ws = wb.active
    ws.title = "费用明细"
    
    headers = ['月份', '费用类型', '房产名称', '应收金额', '实收金额', 
               '缴费日期', '起始读数', '结束读数', '备注']
    
    for col, header in enumerate(headers, 1):
        cell = ws.cell(row=1, column=col, value=header)
        cell.font = Font(bold=True)
        cell.alignment = Alignment(horizontal='center')
    
    for row_idx, row in enumerate(rows, 2):
        for col_idx, value in enumerate(row, 1):
            ws.cell(row=row_idx, column=col_idx, value=value)
    
    for col in ws.columns:
        max_length = 0
        column = col[0].column_letter
        for cell in col:
            try:
                if len(str(cell.value)) > max_length:
                    max_length = len(str(cell.value))
            except:
                pass
        adjusted_width = (max_length + 2)
        ws.column_dimensions[column].width = adjusted_width
    
    filename = f"费用明细_{datetime.now().strftime('%Y%m%d%H%M%S')}.xlsx"
    filepath = os.path.join(EXPORT_DIR, filename)
    wb.save(filepath)
    
    return send_file(filepath, as_attachment=True, download_name=filename)

@exports_bp.route('/tenants', methods=['GET'])
def export_tenants():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
        SELECT name, phone, id_card, emergency_contact, emergency_phone,
               occupation, notes, created_at
        FROM tenants
        ORDER BY created_at DESC
    ''')
    rows = cursor.fetchall()
    conn.close()
    
    wb = Workbook()
    ws = wb.active
    ws.title = "租客信息"
    
    headers = ['姓名', '联系电话', '身份证号', '紧急联系人', '紧急联系电话',
               '职业', '备注', '创建时间']
    
    for col, header in enumerate(headers, 1):
        cell = ws.cell(row=1, column=col, value=header)
        cell.font = Font(bold=True)
        cell.alignment = Alignment(horizontal='center')
    
    for row_idx, row in enumerate(rows, 2):
        for col_idx, value in enumerate(row, 1):
            ws.cell(row=row_idx, column=col_idx, value=value)
    
    for col in ws.columns:
        max_length = 0
        column = col[0].column_letter
        for cell in col:
            try:
                if len(str(cell.value)) > max_length:
                    max_length = len(str(cell.value))
            except:
                pass
        adjusted_width = (max_length + 2)
        ws.column_dimensions[column].width = adjusted_width
    
    filename = f"租客信息_{datetime.now().strftime('%Y%m%d%H%M%S')}.xlsx"
    filepath = os.path.join(EXPORT_DIR, filename)
    wb.save(filepath)
    
    return send_file(filepath, as_attachment=True, download_name=filename)
