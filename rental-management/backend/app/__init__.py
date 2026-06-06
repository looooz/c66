from flask import Flask
from flask_cors import CORS
import os

def create_app():
    app = Flask(__name__)
    CORS(app)
    
    app.config['UPLOAD_FOLDER'] = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'uploads')
    app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024
    app.config['SECRET_KEY'] = 'rental-management-secret-key'
    
    os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)
    
    from app.database import init_db
    init_db()
    
    from app.routes import (
        properties_bp,
        tenants_bp,
        contracts_bp,
        rents_bp,
        expenses_bp,
        repairs_bp,
        statistics_bp,
        reminders_bp,
        exports_bp,
        uploads_bp,
        bills_bp,
        contract_attachments_bp
    )
    
    app.register_blueprint(properties_bp, url_prefix='/api/properties')
    app.register_blueprint(tenants_bp, url_prefix='/api/tenants')
    app.register_blueprint(contracts_bp, url_prefix='/api/contracts')
    app.register_blueprint(rents_bp, url_prefix='/api/rents')
    app.register_blueprint(expenses_bp, url_prefix='/api/expenses')
    app.register_blueprint(repairs_bp, url_prefix='/api/repairs')
    app.register_blueprint(statistics_bp, url_prefix='/api/statistics')
    app.register_blueprint(reminders_bp, url_prefix='/api/reminders')
    app.register_blueprint(exports_bp, url_prefix='/api/exports')
    app.register_blueprint(uploads_bp, url_prefix='/api/uploads')
    app.register_blueprint(bills_bp, url_prefix='/api/bills')
    app.register_blueprint(contract_attachments_bp, url_prefix='/api/contract-attachments')
    
    from serve_frontend import register_frontend_routes
    register_frontend_routes(app)
    
    return app
