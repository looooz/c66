import sqlite3
import os

DB_PATH = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'rental.db')

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db()
    cursor = conn.cursor()
    
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS properties (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            address TEXT,
            layout TEXT,
            area REAL,
            property_type TEXT,
            purchase_date TEXT,
            purchase_price REAL,
            photo TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS tenants (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            phone TEXT,
            id_card TEXT,
            emergency_contact TEXT,
            emergency_phone TEXT,
            occupation TEXT,
            notes TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS contracts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            contract_no TEXT UNIQUE NOT NULL,
            property_id INTEGER,
            tenant_id INTEGER,
            start_date TEXT NOT NULL,
            end_date TEXT NOT NULL,
            monthly_rent REAL NOT NULL,
            deposit REAL,
            payment_method TEXT,
            payment_day INTEGER,
            attachment TEXT,
            status TEXT DEFAULT 'active',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (property_id) REFERENCES properties (id),
            FOREIGN KEY (tenant_id) REFERENCES tenants (id)
        )
    ''')
    
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS rents (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            contract_id INTEGER,
            month TEXT NOT NULL,
            amount_due REAL NOT NULL,
            amount_paid REAL DEFAULT 0,
            payment_date TEXT,
            payment_method TEXT,
            is_overdue INTEGER DEFAULT 0,
            notes TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (contract_id) REFERENCES contracts (id)
        )
    ''')
    
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS expenses (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            property_id INTEGER,
            expense_type TEXT NOT NULL,
            month TEXT NOT NULL,
            amount_due REAL NOT NULL,
            amount_paid REAL DEFAULT 0,
            payment_date TEXT,
            receipt TEXT,
            reading_start REAL,
            reading_end REAL,
            notes TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (property_id) REFERENCES properties (id)
        )
    ''')
    
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS repairs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            property_id INTEGER,
            report_date TEXT NOT NULL,
            item TEXT NOT NULL,
            cost REAL DEFAULT 0,
            repairer TEXT,
            status TEXT DEFAULT 'pending',
            photo TEXT,
            notes TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (property_id) REFERENCES properties (id)
        )
    ''')
    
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
    
    cursor.execute("PRAGMA table_info(contracts)")
    columns = [col[1] for col in cursor.fetchall()]
    
    if 'attachment' in columns:
        cursor.execute('SELECT id, attachment FROM contracts WHERE attachment IS NOT NULL AND attachment != ""')
        old_attachments = cursor.fetchall()
        
        for contract_id, filename in old_attachments:
            if filename:
                ext = filename.split('.')[-1].lower() if '.' in filename else ''
                types = {
                    'pdf': 'PDF文档',
                    'jpg': '图片', 'jpeg': '图片', 'png': '图片', 'gif': '图片',
                    'doc': 'Word文档', 'docx': 'Word文档'
                }
                file_type = types.get(ext, '其他')
                cursor.execute('''
                    INSERT OR IGNORE INTO contract_attachments (contract_id, filename, original_name, file_type)
                    VALUES (?, ?, ?, ?)
                ''', (contract_id, filename, filename, file_type))
    
    conn.commit()
    conn.close()
