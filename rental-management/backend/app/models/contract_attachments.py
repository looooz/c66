from app.database import get_db

def init_contract_attachments_table():
    conn = get_db()
    cursor = conn.cursor()
    
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS contract_attachments (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            contract_id INTEGER NOT NULL,
            filename TEXT NOT NULL,
            original_name TEXT NOT NULL,
            file_type TEXT,
            file_size INTEGER,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (contract_id) REFERENCES contracts (id) ON DELETE CASCADE
        )
    ''')
    
    cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='contracts'")
    table_exists = cursor.fetchone()
    
    if table_exists:
        cursor.execute("PRAGMA table_info(contracts)")
        columns = [col[1] for col in cursor.fetchall()]
        
        if 'attachment' in columns:
            cursor.execute('SELECT id, attachment FROM contracts WHERE attachment IS NOT NULL AND attachment != ""')
            old_attachments = cursor.fetchall()
            
            for contract_id, filename in old_attachments:
                if filename:
                    cursor.execute('''
                        INSERT OR IGNORE INTO contract_attachments (contract_id, filename, original_name, file_type)
                        VALUES (?, ?, ?, ?)
                    ''', (contract_id, filename, filename, get_file_type(filename)))
    
    conn.commit()
    conn.close()

def get_file_type(filename):
    ext = filename.split('.')[-1].lower() if '.' in filename else ''
    types = {
        'pdf': 'PDF文档',
        'jpg': '图片', 'jpeg': '图片', 'png': '图片', 'gif': '图片',
        'doc': 'Word文档', 'docx': 'Word文档'
    }
    return types.get(ext, '其他')
