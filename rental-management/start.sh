#!/bin/bash

echo "======================================"
echo "  房屋租赁管理系统 - 启动脚本"
echo "======================================"
echo ""

cd "$(dirname "$0")"

# 检查Python环境
if ! command -v python3 &> /dev/null; then
    echo "❌ 错误: 未找到 Python3，请先安装 Python 3.8+"
    exit 1
fi

echo "📦 安装后端依赖..."
cd backend
python3 -m pip install -r requirements.txt -q

if [ $? -ne 0 ]; then
    echo "❌ 依赖安装失败，请检查网络连接"
    exit 1
fi

echo "✅ 依赖安装完成"
echo ""
echo "🚀 启动后端服务 (端口: 5001)..."
echo "📊 前端页面: http://localhost:5001"
echo "📡 API 地址: http://localhost:5001/api"
echo ""
echo "按 Ctrl+C 停止服务"
echo "======================================"

python3 run.py
