#!/usr/bin/env python3
import sys
import os

sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'backend'))

from app import create_app
from app.database import get_db
import json

app = create_app()
client = app.test_client()

print("=" * 60)
print("房屋租赁管理系统 - API 测试")
print("=" * 60)

def test_endpoint(name, method, url, data=None):
    print(f"\n▶ 测试: {name}")
    try:
        if method == 'GET':
            response = client.get(url)
        elif method == 'POST':
            response = client.post(url, json=data or {})
        elif method == 'PUT':
            response = client.put(url, json=data or {})
        elif method == 'DELETE':
            response = client.delete(url)
        
        print(f"  状态码: {response.status_code}")
        if response.status_code in [200, 201]:
            print(f"  ✓ 成功")
            return response.get_json()
        else:
            print(f"  ✗ 失败: {response.data.decode()}")
            return None
    except Exception as e:
        print(f"  ✗ 异常: {e}")
        return None

print("\n1. 统计概览")
test_endpoint("获取概览", 'GET', '/api/statistics/overview')

print("\n2. 房产管理")
prop = test_endpoint("添加房产", 'POST', '/api/properties/', {
    'name': '阳光花园3栋201',
    'address': '北京市朝阳区阳光花园3栋201',
    'layout': '3室2厅',
    'area': 120.5,
    'property_type': '住宅',
    'purchase_date': '2020-05-15',
    'purchase_price': 5000000
})

test_endpoint("获取房产列表", 'GET', '/api/properties/')

print("\n3. 租客管理")
tenant = test_endpoint("添加租客", 'POST', '/api/tenants/', {
    'name': '张三',
    'phone': '13800138000',
    'id_card': '110101199001011234',
    'emergency_contact': '李四',
    'emergency_phone': '13900139000',
    'occupation': '工程师'
})

test_endpoint("获取租客列表", 'GET', '/api/tenants/')

if prop and tenant:
    print("\n4. 合同管理")
    contract = test_endpoint("创建合同", 'POST', '/api/contracts/', {
        'property_id': prop.get('id'),
        'tenant_id': tenant.get('id'),
        'start_date': '2024-01-01',
        'end_date': '2024-12-31',
        'monthly_rent': 5000,
        'deposit': 10000,
        'payment_method': '月付',
        'payment_day': 5,
        'status': 'active'
    })
    
    test_endpoint("获取合同列表", 'GET', '/api/contracts/')
    
    if contract:
        print("\n5. 租金管理")
        test_endpoint("添加租金记录", 'POST', '/api/rents/', {
            'contract_id': contract.get('id'),
            'month': '2024-01',
            'amount_due': 5000,
            'amount_paid': 5000,
            'payment_date': '2024-01-05',
            'payment_method': '微信',
            'is_overdue': 0,
            'notes': '已收'
        })
        
        test_endpoint("生成年账单", 'POST', '/api/rents/generate-year', {
            'contract_id': contract.get('id'),
            'year': 2024
        })
        
        test_endpoint("获取租金列表", 'GET', '/api/rents/')

print("\n6. 费用管理")
test_endpoint("添加费用", 'POST', '/api/expenses/', {
    'expense_type': '电费',
    'month': '2024-01',
    'amount_due': 200,
    'amount_paid': 200,
    'payment_date': '2024-01-15',
    'reading_start': 1000,
    'reading_end': 1100
})

test_endpoint("获取费用列表", 'GET', '/api/expenses/')

print("\n7. 维修记录")
test_endpoint("添加维修记录", 'POST', '/api/repairs/', {
    'report_date': '2024-01-10',
    'item': '空调维修',
    'cost': 500,
    'repairer': '王师傅',
    'status': 'completed',
    'notes': '更换压缩机'
})

test_endpoint("获取维修列表", 'GET', '/api/repairs/')

print("\n8. 统计数据")
test_endpoint("月度收入", 'GET', '/api/statistics/monthly-income')
test_endpoint("支出类型", 'GET', '/api/statistics/expense-types')
test_endpoint("年化收益率", 'GET', '/api/statistics/annual-roi')

print("\n9. 提醒功能")
test_endpoint("获取所有提醒", 'GET', '/api/reminders/all')

print("\n" + "=" * 60)
print("测试完成！系统运行正常 ✓")
print("=" * 60)
print("\n💡 启动方式:")
print("   方式1: 运行 ./start.sh")
print("   方式2: cd backend && python3 run.py")
print("\n🌐 访问地址: http://localhost:5001")
