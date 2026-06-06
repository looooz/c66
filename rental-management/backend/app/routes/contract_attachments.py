from flask import Blueprint, request, jsonify, current_app
from app.database import get_db
from werkzeug.utils import secure_filename
from datetime import datetime
import os

contract_attachments_bp = Blueprint('contract_attachments', __name__)

ALLOWED_EXTENSIONS = {'pdf', 'png', 'jpg', 'jpeg', 'gif', 'doc', 'docx'}

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

def get_file_type(filename):
    ext = filename.split('.')[-1].lower() if '.' in filename else ''
    types = {
        'pdf': 'PDF文档',
        'jpg': '图片', 'jpeg': '图片', 'png': '图片', 'gif': '图片',
        'doc': 'Word文档', 'docx': 'Word文档'
    }
    return types.get(ext, '其他')

@contract_attachments_bp.route('/contract/<int:contract_id>', methods=['GET'])
def get_contract_attachments(contract_id):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
        SELECT * FROM contract_attachments 
        WHERE contract_id = ? 
        ORDER BY created_at DESC
    ''', (contract_id,))
    attachments = [dict(row) for row in cursor.fetchall()]
    conn.close()
    return jsonify(attachments)

@contract_attachments_bp.route('/contract/<int:contract_id>/upload', methods=['POST'])
def upload_contract_attachment(contract_id):
    if 'file' not in request.files:
        return jsonify({'error': 'No file part'}), 400
    
    file = request.files['file']
    if file.filename == '':
        return jsonify({'error': 'No selected file'}), 400
    
    if file and allowed_file(file.filename):
        original_name = file.filename
        filename = secure_filename(original_name)
        timestamp = datetime.now().strftime('%Y%m%d%H%M%S')
        new_filename = f"{timestamp}_{filename}"
        filepath = os.path.join(current_app.config['UPLOAD_FOLDER'], new_filename)
        file.save(filepath)
        
        file_size = os.path.getsize(filepath)
        file_type = get_file_type(original_name)
        
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute('''
            INSERT INTO contract_attachments (contract_id, filename, original_name, file_type, file_size)
            VALUES (?, ?, ?, ?, ?)
        ''', (contract_id, new_filename, original_name, file_type, file_size))
        conn.commit()
        attachment_id = cursor.lastrowid
        conn.close()
        
        return jsonify({
            'id': attachment_id,
            'contract_id': contract_id,
            'filename': new_filename,
            'original_name': original_name,
            'file_type': file_type,
            'file_size': file_size,
            'url': f'/api/uploads/{new_filename}'
        }), 201
    
    return jsonify({'error': 'File type not allowed'}), 400

@contract_attachments_bp.route('/contract/<int:contract_id>/upload-direct', methods=['POST'])
def upload_direct(contract_id):
    filename = request.form.get('filename')
    original_name = request.form.get('original_name', filename)
    file_type = request.form.get('file_type', '')
    
    if not filename:
        return jsonify({'error': 'filename is required'}), 400
    
    filepath = os.path.join(current_app.config['UPLOAD_FOLDER'], filename)
    if not os.path.exists(filepath):
        return jsonify({'error': 'File not found'}), 404
    
    file_size = os.path.getsize(filepath)
    if not file_type:
        file_type = get_file_type(filename)
    
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
        INSERT INTO contract_attachments (contract_id, filename, original_name, file_type, file_size)
        VALUES (?, ?, ?, ?, ?)
    ''', (contract_id, filename, original_name, file_type, file_size))
    conn.commit()
    attachment_id = cursor.lastrowid
    conn.close()
    
    return jsonify({
        'id': attachment_id,
        'contract_id': contract_id,
        'filename': filename,
        'original_name': original_name,
        'file_type': file_type,
        'file_size': file_size
    }), 201

@contract_attachments_bp.route('/<int:attachment_id>', methods=['DELETE'])
def delete_contract_attachment(attachment_id):
    conn = get_db()
    cursor = conn.cursor()
    
    cursor.execute('SELECT * FROM contract_attachments WHERE id = ?', (attachment_id,))
    attachment = cursor.fetchone()
    
    if not attachment:
        conn.close()
        return jsonify({'error': 'Attachment not found'}), 404
    
    filepath = os.path.join(current_app.config['UPLOAD_FOLDER'], attachment['filename'])
    if os.path.exists(filepath):
        os.remove(filepath)
    
    cursor.execute('DELETE FROM contract_attachments WHERE id = ?', (attachment_id,))
    conn.commit()
    conn.close()
    
    return jsonify({'message': 'Attachment deleted successfully'})
