const { createApp, ref, computed, onMounted } = Vue;
const { createRouter, createWebHashHistory } = VueRouter;

const API_BASE = '/api';

async function api(url, options = {}) {
    try {
        const res = await fetch(API_BASE + url, {
            headers: { 'Content-Type': 'application/json', ...options.headers },
            ...options
        });
        return await res.json();
    } catch (e) {
        console.error('API Error:', e);
        return null;
    }
}

function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
}

const Dashboard = {
    template: `
        <div class="page-content">
            <div class="stats-grid">
                <div class="stat-card">
                    <div class="stat-icon blue"><i class="ri-home-line"></i></div>
                    <div class="stat-info">
                        <h3>{{ overview.properties_count || 0 }}</h3>
                        <p>房产总数</p>
                    </div>
                </div>
                <div class="stat-card">
                    <div class="stat-icon green"><i class="ri-user-line"></i></div>
                    <div class="stat-info">
                        <h3>{{ overview.tenants_count || 0 }}</h3>
                        <p>租客总数</p>
                    </div>
                </div>
                <div class="stat-card">
                    <div class="stat-icon orange"><i class="ri-file-text-line"></i></div>
                    <div class="stat-info">
                        <h3>{{ overview.active_contracts || 0 }}</h3>
                        <p>进行中合同</p>
                    </div>
                </div>
                <div class="stat-card">
                    <div class="stat-icon purple"><i class="ri-money-cny-circle-line"></i></div>
                    <div class="stat-info">
                        <h3>¥{{ formatMoney(overview.total_rent_income) }}</h3>
                        <p>累计租金收入</p>
                    </div>
                </div>
                <div class="stat-card">
                    <div class="stat-icon red"><i class="ri-bill-line"></i></div>
                    <div class="stat-info">
                        <h3>¥{{ formatMoney(overview.total_expenses) }}</h3>
                        <p>累计支出</p>
                    </div>
                </div>
                <div class="stat-card">
                    <div class="stat-icon cyan"><i class="ri-exchange-dollar-line"></i></div>
                    <div class="stat-info">
                        <h3>¥{{ formatMoney(overview.net_income) }}</h3>
                        <p>净收入</p>
                    </div>
                </div>
            </div>
            
            <div class="charts-grid">
                <div class="chart-container">
                    <h3>月度收入趋势</h3>
                    <canvas ref="incomeChart"></canvas>
                </div>
                <div class="chart-container">
                    <h3>支出类型占比</h3>
                    <canvas ref="expenseChart"></canvas>
                </div>
            </div>
            
            <div class="card">
                <div class="card-header">
                    <h3>快捷操作</h3>
                </div>
                <div style="display: flex; gap: 12px; flex-wrap: wrap;">
                    <button class="btn btn-primary" @click="$router.push('/properties')">
                        <i class="ri-add-line"></i> 添加房产
                    </button>
                    <button class="btn btn-success" @click="$router.push('/tenants')">
                        <i class="ri-user-add-line"></i> 添加租客
                    </button>
                    <button class="btn btn-primary" @click="$router.push('/contracts')">
                        <i class="ri-file-add-line"></i> 创建合同
                    </button>
                    <button class="btn btn-success" @click="$router.push('/rents')">
                        <i class="ri-money-dollar-circle-line"></i> 登记收款
                    </button>
                </div>
            </div>
        </div>
    `,
    setup() {
        const overview = ref({});
        const incomeChart = ref(null);
        const expenseChart = ref(null);
        
        const formatMoney = (val) => {
            return Number(val || 0).toLocaleString('zh-CN');
        };
        
        const loadData = async () => {
            overview.value = await api('/statistics/overview') || {};
            
            const monthlyData = await api('/statistics/monthly-income') || [];
            const expenseData = await api('/statistics/expense-types') || [];
            
            setTimeout(() => {
                if (incomeChart.value) {
                    new Chart(incomeChart.value, {
                        type: 'line',
                        data: {
                            labels: monthlyData.map(d => d.month.slice(5)),
                            datasets: [{
                                label: '租金收入',
                                data: monthlyData.map(d => d.income),
                                borderColor: '#4fc3f7',
                                backgroundColor: 'rgba(79, 195, 247, 0.1)',
                                fill: true,
                                tension: 0.4
                            }]
                        },
                        options: { responsive: true, maintainAspectRatio: false }
                    });
                }
                
                if (expenseChart.value && expenseData.length > 0) {
                    const colors = ['#4fc3f7', '#ff9800', '#4caf50', '#ff5757', '#9c27b0', '#00bcd4'];
                    new Chart(expenseChart.value, {
                        type: 'doughnut',
                        data: {
                            labels: expenseData.map(d => d.expense_type),
                            datasets: [{
                                data: expenseData.map(d => d.total),
                                backgroundColor: colors.slice(0, expenseData.length)
                            }]
                        },
                        options: { responsive: true, maintainAspectRatio: false }
                    });
                }
            }, 100);
        };
        
        onMounted(loadData);
        
        return { overview, incomeChart, expenseChart, formatMoney };
    }
};

const Properties = {
    template: `
        <div class="page-content">
            <div class="card">
                <div class="card-header">
                    <h3>房产管理</h3>
                    <button class="btn btn-primary" @click="openModal()">
                        <i class="ri-add-line"></i> 添加房产
                    </button>
                </div>
                
                <div class="property-list">
                    <div class="property-card" v-for="prop in properties" :key="prop.id">
                        <div class="property-image">
                            <i class="ri-home-4-line"></i>
                        </div>
                        <div class="property-info">
                            <h4>{{ prop.name }}</h4>
                            <p><i class="ri-map-pin-line"></i> {{ prop.address || '暂无地址' }}</p>
                            <p>{{ prop.layout || '' }} · {{ prop.area || 0 }}㎡ · {{ prop.property_type || '' }}</p>
                            <div class="property-meta">
                                <span><i class="ri-calendar-line"></i> {{ prop.purchase_date || '-' }}</span>
                                <span><i class="ri-money-cny-circle-line"></i> ¥{{ formatMoney(prop.purchase_price) }}</span>
                            </div>
                            <div class="action-btns" style="margin-top: 12px;">
                                <button class="btn btn-sm btn-secondary" @click="openModal(prop)">
                                    <i class="ri-edit-line"></i> 编辑
                                </button>
                                <button class="btn btn-sm btn-danger" @click="deleteItem(prop.id)">
                                    <i class="ri-delete-bin-line"></i> 删除
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
                
                <div class="empty-state" v-if="properties.length === 0">
                    <i class="ri-home-line"></i>
                    <p>暂无房产，点击右上角添加</p>
                </div>
            </div>
            
            <div class="modal-overlay" v-if="showModal" @click.self="showModal = false">
                <div class="modal">
                    <div class="modal-header">
                        <h3>{{ editing ? '编辑房产' : '添加房产' }}</h3>
                        <button class="close-btn" @click="showModal = false">
                            <i class="ri-close-line"></i>
                        </button>
                    </div>
                    <div class="modal-body">
                        <div class="form-row">
                            <div class="form-group">
                                <label>房产名称 *</label>
                                <input v-model="form.name" placeholder="如：阳光花园3栋201">
                            </div>
                            <div class="form-group">
                                <label>房产类型</label>
                                <select v-model="form.property_type">
                                    <option value="">请选择</option>
                                    <option value="住宅">住宅</option>
                                    <option value="商铺">商铺</option>
                                    <option value="公寓">公寓</option>
                                    <option value="写字楼">写字楼</option>
                                </select>
                            </div>
                        </div>
                        <div class="form-group">
                            <label>地址</label>
                            <input v-model="form.address" placeholder="详细地址">
                        </div>
                        <div class="form-row">
                            <div class="form-group">
                                <label>户型</label>
                                <input v-model="form.layout" placeholder="如：3室2厅">
                            </div>
                            <div class="form-group">
                                <label>面积 (㎡)</label>
                                <input type="number" v-model="form.area" placeholder="面积">
                            </div>
                        </div>
                        <div class="form-row">
                            <div class="form-group">
                                <label>购买日期</label>
                                <input type="date" v-model="form.purchase_date">
                            </div>
                            <div class="form-group">
                                <label>购买价格 (元)</label>
                                <input type="number" v-model="form.purchase_price" placeholder="购买价格">
                            </div>
                        </div>
                    </div>
                    <div class="modal-footer">
                        <button class="btn btn-secondary" @click="showModal = false">取消</button>
                        <button class="btn btn-primary" @click="save">保存</button>
                    </div>
                </div>
            </div>
        </div>
    `,
    setup() {
        const properties = ref([]);
        const showModal = ref(false);
        const editing = ref(null);
        const form = ref({});
        
        const formatMoney = (val) => Number(val || 0).toLocaleString('zh-CN');
        
        const loadData = async () => {
            properties.value = await api('/properties/') || [];
        };
        
        const openModal = (item = null) => {
            editing.value = item;
            form.value = item ? { ...item } : {
                name: '', address: '', layout: '', area: '',
                property_type: '', purchase_date: '', purchase_price: '', photo: ''
            };
            showModal.value = true;
        };
        
        const save = async () => {
            if (!form.value.name) {
                showToast('请填写房产名称', 'error');
                return;
            }
            
            if (editing.value) {
                await api(`/properties/${editing.value.id}`, {
                    method: 'PUT',
                    body: JSON.stringify(form.value)
                });
                showToast('更新成功');
            } else {
                await api('/properties/', {
                    method: 'POST',
                    body: JSON.stringify(form.value)
                });
                showToast('添加成功');
            }
            
            showModal.value = false;
            loadData();
        };
        
        const deleteItem = async (id) => {
            if (confirm('确定删除此房产？')) {
                await api(`/properties/${id}`, { method: 'DELETE' });
                showToast('删除成功');
                loadData();
            }
        };
        
        onMounted(loadData);
        
        return { properties, showModal, editing, form, openModal, save, deleteItem, formatMoney };
    }
};

const Tenants = {
    template: `
        <div class="page-content">
            <div class="card">
                <div class="card-header">
                    <h3>租客管理</h3>
                    <button class="btn btn-primary" @click="openModal()">
                        <i class="ri-add-line"></i> 添加租客
                    </button>
                </div>
                
                <table v-if="tenants.length > 0">
                    <thead>
                        <tr>
                            <th>姓名</th>
                            <th>联系电话</th>
                            <th>身份证号</th>
                            <th>紧急联系人</th>
                            <th>职业</th>
                            <th>操作</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="item in tenants" :key="item.id">
                            <td><strong>{{ item.name }}</strong></td>
                            <td>{{ item.phone || '-' }}</td>
                            <td>{{ item.id_card || '-' }}</td>
                            <td>{{ item.emergency_contact || '-' }} ({{ item.emergency_phone || '-' }})</td>
                            <td>{{ item.occupation || '-' }}</td>
                            <td>
                                <div class="action-btns">
                                    <button class="btn btn-sm btn-secondary" @click="openModal(item)">
                                        <i class="ri-edit-line"></i>
                                    </button>
                                    <button class="btn btn-sm btn-danger" @click="deleteItem(item.id)">
                                        <i class="ri-delete-bin-line"></i>
                                    </button>
                                </div>
                            </td>
                        </tr>
                    </tbody>
                </table>
                
                <div class="empty-state" v-if="tenants.length === 0">
                    <i class="ri-user-line"></i>
                    <p>暂无租客，点击右上角添加</p>
                </div>
            </div>
            
            <div class="modal-overlay" v-if="showModal" @click.self="showModal = false">
                <div class="modal">
                    <div class="modal-header">
                        <h3>{{ editing ? '编辑租客' : '添加租客' }}</h3>
                        <button class="close-btn" @click="showModal = false">
                            <i class="ri-close-line"></i>
                        </button>
                    </div>
                    <div class="modal-body">
                        <div class="form-row">
                            <div class="form-group">
                                <label>姓名 *</label>
                                <input v-model="form.name" placeholder="租客姓名">
                            </div>
                            <div class="form-group">
                                <label>联系电话</label>
                                <input v-model="form.phone" placeholder="手机号码">
                            </div>
                        </div>
                        <div class="form-group">
                            <label>身份证号</label>
                            <input v-model="form.id_card" placeholder="身份证号码">
                        </div>
                        <div class="form-row">
                            <div class="form-group">
                                <label>紧急联系人</label>
                                <input v-model="form.emergency_contact" placeholder="紧急联系人姓名">
                            </div>
                            <div class="form-group">
                                <label>紧急联系电话</label>
                                <input v-model="form.emergency_phone" placeholder="紧急联系电话">
                            </div>
                        </div>
                        <div class="form-row">
                            <div class="form-group">
                                <label>职业</label>
                                <input v-model="form.occupation" placeholder="职业">
                            </div>
                        </div>
                        <div class="form-group">
                            <label>备注</label>
                            <textarea v-model="form.notes" rows="3" placeholder="备注信息"></textarea>
                        </div>
                    </div>
                    <div class="modal-footer">
                        <button class="btn btn-secondary" @click="showModal = false">取消</button>
                        <button class="btn btn-primary" @click="save">保存</button>
                    </div>
                </div>
            </div>
        </div>
    `,
    setup() {
        const tenants = ref([]);
        const showModal = ref(false);
        const editing = ref(null);
        const form = ref({});
        
        const loadData = async () => {
            tenants.value = await api('/tenants/') || [];
        };
        
        const openModal = (item = null) => {
            editing.value = item;
            form.value = item ? { ...item } : {
                name: '', phone: '', id_card: '', emergency_contact: '',
                emergency_phone: '', occupation: '', notes: ''
            };
            showModal.value = true;
        };
        
        const save = async () => {
            if (!form.value.name) {
                showToast('请填写姓名', 'error');
                return;
            }
            
            if (editing.value) {
                await api(`/tenants/${editing.value.id}`, {
                    method: 'PUT',
                    body: JSON.stringify(form.value)
                });
                showToast('更新成功');
            } else {
                await api('/tenants/', {
                    method: 'POST',
                    body: JSON.stringify(form.value)
                });
                showToast('添加成功');
            }
            
            showModal.value = false;
            loadData();
        };
        
        const deleteItem = async (id) => {
            if (confirm('确定删除此租客？')) {
                await api(`/tenants/${id}`, { method: 'DELETE' });
                showToast('删除成功');
                loadData();
            }
        };
        
        onMounted(loadData);
        
        return { tenants, showModal, editing, form, openModal, save, deleteItem };
    }
};

const Contracts = {
    template: `
        <div class="page-content">
            <div class="card">
                <div class="card-header">
                    <h3>合同管理</h3>
                    <button class="btn btn-primary" @click="openModal()">
                        <i class="ri-add-line"></i> 创建合同
                    </button>
                </div>
                
                <table v-if="contracts.length > 0">
                    <thead>
                        <tr>
                            <th>合同编号</th>
                            <th>房产</th>
                            <th>租客</th>
                            <th>起租日期</th>
                            <th>结束日期</th>
                            <th>月租金</th>
                            <th>状态</th>
                            <th>操作</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="item in contracts" :key="item.id">
                            <td><strong>{{ item.contract_no }}</strong></td>
                            <td>{{ item.property_name || '-' }}</td>
                            <td>{{ item.tenant_name || '-' }}</td>
                            <td>{{ item.start_date }}</td>
                            <td>{{ item.end_date }}</td>
                            <td>¥{{ formatMoney(item.monthly_rent) }}</td>
                            <td>
                                <span class="status-tag" :class="item.status">
                                    {{ statusText(item.status) }}
                                </span>
                            </td>
                            <td>
                                <div class="action-btns">
                                    <button class="btn btn-sm btn-secondary" @click="openModal(item)">
                                        <i class="ri-edit-line"></i>
                                    </button>
                                    <button class="btn btn-sm btn-danger" @click="deleteItem(item.id)">
                                        <i class="ri-delete-bin-line"></i>
                                    </button>
                                </div>
                            </td>
                        </tr>
                    </tbody>
                </table>
                
                <div class="empty-state" v-if="contracts.length === 0">
                    <i class="ri-file-text-line"></i>
                    <p>暂无合同，点击右上角创建</p>
                </div>
            </div>
            
            <div class="modal-overlay" v-if="showModal" @click.self="showModal = false">
                <div class="modal">
                    <div class="modal-header">
                        <h3>{{ editing ? '编辑合同' : '创建合同' }}</h3>
                        <button class="close-btn" @click="showModal = false">
                            <i class="ri-close-line"></i>
                        </button>
                    </div>
                    <div class="modal-body">
                        <div class="form-row">
                            <div class="form-group">
                                <label>合同编号</label>
                                <input v-model="form.contract_no" placeholder="留空自动生成">
                            </div>
                            <div class="form-group">
                                <label>状态</label>
                                <select v-model="form.status">
                                    <option value="active">进行中</option>
                                    <option value="ended">已结束</option>
                                    <option value="renewed">已续签</option>
                                </select>
                            </div>
                        </div>
                        <div class="form-row">
                            <div class="form-group">
                                <label>关联房产 *</label>
                                <select v-model="form.property_id">
                                    <option value="">请选择房产</option>
                                    <option v-for="p in properties" :key="p.id" :value="p.id">
                                        {{ p.name }}
                                    </option>
                                </select>
                            </div>
                            <div class="form-group">
                                <label>关联租客 *</label>
                                <select v-model="form.tenant_id">
                                    <option value="">请选择租客</option>
                                    <option v-for="t in tenants" :key="t.id" :value="t.id">
                                        {{ t.name }}
                                    </option>
                                </select>
                            </div>
                        </div>
                        <div class="form-row">
                            <div class="form-group">
                                <label>起租日期 *</label>
                                <input type="date" v-model="form.start_date">
                            </div>
                            <div class="form-group">
                                <label>结束日期 *</label>
                                <input type="date" v-model="form.end_date">
                            </div>
                        </div>
                        <div class="form-row">
                            <div class="form-group">
                                <label>月租金 (元) *</label>
                                <input type="number" v-model="form.monthly_rent" placeholder="月租金">
                            </div>
                            <div class="form-group">
                                <label>押金 (元)</label>
                                <input type="number" v-model="form.deposit" placeholder="押金金额">
                            </div>
                        </div>
                        <div class="form-row">
                            <div class="form-group">
                                <label>付款方式</label>
                                <select v-model="form.payment_method">
                                    <option value="">请选择</option>
                                    <option value="月付">月付</option>
                                    <option value="季付">季付</option>
                                    <option value="半年付">半年付</option>
                                    <option value="年付">年付</option>
                                </select>
                            </div>
                            <div class="form-group">
                                <label>付款日 (每月几号)</label>
                                <input type="number" v-model="form.payment_day" min="1" max="31" placeholder="1-31">
                            </div>
                        </div>
                    </div>
                    <div class="modal-footer">
                        <button class="btn btn-secondary" @click="showModal = false">取消</button>
                        <button class="btn btn-primary" @click="save">保存</button>
                    </div>
                </div>
            </div>
        </div>
    `,
    setup() {
        const contracts = ref([]);
        const properties = ref([]);
        const tenants = ref([]);
        const showModal = ref(false);
        const editing = ref(null);
        const form = ref({});
        
        const formatMoney = (val) => Number(val || 0).toLocaleString('zh-CN');
        const statusText = (s) => ({ active: '进行中', ended: '已结束', renewed: '已续签' }[s] || s);
        
        const loadData = async () => {
            contracts.value = await api('/contracts/') || [];
            properties.value = await api('/properties/') || [];
            tenants.value = await api('/tenants/') || [];
        };
        
        const openModal = (item = null) => {
            editing.value = item;
            form.value = item ? { ...item } : {
                contract_no: '', property_id: '', tenant_id: '', start_date: '',
                end_date: '', monthly_rent: '', deposit: '', payment_method: '',
                payment_day: 5, status: 'active'
            };
            showModal.value = true;
        };
        
        const save = async () => {
            if (!form.value.property_id || !form.value.tenant_id || 
                !form.value.start_date || !form.value.end_date || !form.value.monthly_rent) {
                showToast('请填写必填项', 'error');
                return;
            }
            
            if (editing.value) {
                await api(`/contracts/${editing.value.id}`, {
                    method: 'PUT',
                    body: JSON.stringify(form.value)
                });
                showToast('更新成功');
            } else {
                await api('/contracts/', {
                    method: 'POST',
                    body: JSON.stringify(form.value)
                });
                showToast('创建成功');
            }
            
            showModal.value = false;
            loadData();
        };
        
        const deleteItem = async (id) => {
            if (confirm('确定删除此合同？')) {
                await api(`/contracts/${id}`, { method: 'DELETE' });
                showToast('删除成功');
                loadData();
            }
        };
        
        onMounted(loadData);
        
        return { contracts, properties, tenants, showModal, editing, form, 
                 openModal, save, deleteItem, formatMoney, statusText };
    }
};

const Rents = {
    template: `
        <div class="page-content">
            <div class="card">
                <div class="card-header">
                    <h3>租金管理</h3>
                    <div style="display: flex; gap: 10px;">
                        <select v-model="filterContract" style="padding: 8px 12px; border-radius: 8px; border: 1px solid #ddd;">
                            <option value="">全部合同</option>
                            <option v-for="c in contracts" :key="c.id" :value="c.id">
                                {{ c.contract_no }} - {{ c.property_name }}
                            </option>
                        </select>
                        <button class="btn btn-success" @click="generateYear">
                            <i class="ri-calendar-event-line"></i> 生成年账单
                        </button>
                        <button class="btn btn-primary" @click="openModal()">
                            <i class="ri-add-line"></i> 登记收款
                        </button>
                    </div>
                </div>
                
                <table v-if="rents.length > 0">
                    <thead>
                        <tr>
                            <th>月份</th>
                            <th>房产</th>
                            <th>租客</th>
                            <th>应收金额</th>
                            <th>实收金额</th>
                            <th>收款日期</th>
                            <th>状态</th>
                            <th>操作</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="item in filteredRents" :key="item.id">
                            <td><strong>{{ item.month }}</strong></td>
                            <td>{{ item.property_name || '-' }}</td>
                            <td>{{ item.tenant_name || '-' }}</td>
                            <td>¥{{ formatMoney(item.amount_due) }}</td>
                            <td>¥{{ formatMoney(item.amount_paid) }}</td>
                            <td>{{ item.payment_date || '-' }}</td>
                            <td>
                                <span class="status-tag" :class="item.is_overdue || (item.amount_due > item.amount_paid) ? 'overdue' : 'paid'">
                                    {{ item.amount_due > item.amount_paid ? (item.is_overdue ? '已逾期' : '待缴纳') : '已缴纳' }}
                                </span>
                            </td>
                            <td>
                                <div class="action-btns">
                                    <button class="btn btn-sm btn-success" v-if="item.amount_due > item.amount_paid" @click="openPayModal(item)">
                                        <i class="ri-check-line"></i> 收款
                                    </button>
                                    <button class="btn btn-sm btn-secondary" @click="openModal(item)">
                                        <i class="ri-edit-line"></i>
                                    </button>
                                    <button class="btn btn-sm btn-danger" @click="deleteItem(item.id)">
                                        <i class="ri-delete-bin-line"></i>
                                    </button>
                                </div>
                            </td>
                        </tr>
                    </tbody>
                </table>
                
                <div class="empty-state" v-if="rents.length === 0">
                    <i class="ri-money-cny-circle-line"></i>
                    <p>暂无租金记录</p>
                </div>
            </div>
            
            <div class="modal-overlay" v-if="showModal" @click.self="showModal = false">
                <div class="modal">
                    <div class="modal-header">
                        <h3>{{ editing ? '编辑租金' : '添加租金记录' }}</h3>
                        <button class="close-btn" @click="showModal = false">
                            <i class="ri-close-line"></i>
                        </button>
                    </div>
                    <div class="modal-body">
                        <div class="form-row">
                            <div class="form-group">
                                <label>关联合同 *</label>
                                <select v-model="form.contract_id">
                                    <option value="">请选择合同</option>
                                    <option v-for="c in contracts" :key="c.id" :value="c.id">
                                        {{ c.contract_no }} - {{ c.property_name }}
                                    </option>
                                </select>
                            </div>
                            <div class="form-group">
                                <label>月份 *</label>
                                <input type="month" v-model="form.month">
                            </div>
                        </div>
                        <div class="form-row">
                            <div class="form-group">
                                <label>应收金额 *</label>
                                <input type="number" v-model="form.amount_due" placeholder="应收金额">
                            </div>
                            <div class="form-group">
                                <label>实收金额</label>
                                <input type="number" v-model="form.amount_paid" placeholder="实收金额">
                            </div>
                        </div>
                        <div class="form-row">
                            <div class="form-group">
                                <label>收款日期</label>
                                <input type="date" v-model="form.payment_date">
                            </div>
                            <div class="form-group">
                                <label>付款方式</label>
                                <select v-model="form.payment_method">
                                    <option value="">请选择</option>
                                    <option value="现金">现金</option>
                                    <option value="微信">微信</option>
                                    <option value="支付宝">支付宝</option>
                                    <option value="银行">银行转账</option>
                                </select>
                            </div>
                        </div>
                        <div class="form-row">
                            <div class="form-group">
                                <label>
                                    <input type="checkbox" v-model="form.is_overdue"> 标记为逾期
                                </label>
                            </div>
                        </div>
                        <div class="form-group">
                            <label>备注</label>
                            <textarea v-model="form.notes" rows="2" placeholder="备注"></textarea>
                        </div>
                    </div>
                    <div class="modal-footer">
                        <button class="btn btn-secondary" @click="showModal = false">取消</button>
                        <button class="btn btn-primary" @click="save">保存</button>
                    </div>
                </div>
            </div>
            
            <div class="modal-overlay" v-if="showPayModal" @click.self="showPayModal = false">
                <div class="modal" style="max-width: 400px;">
                    <div class="modal-header">
                        <h3>登记收款</h3>
                        <button class="close-btn" @click="showPayModal = false">
                            <i class="ri-close-line"></i>
                        </button>
                    </div>
                    <div class="modal-body">
                        <div class="form-group">
                            <label>应收金额</label>
                            <input type="text" :value="'¥' + formatMoney(payForm.amount_due)" disabled>
                        </div>
                        <div class="form-group">
                            <label>实收金额 *</label>
                            <input type="number" v-model="payForm.amount_paid">
                        </div>
                        <div class="form-group">
                            <label>收款日期</label>
                            <input type="date" v-model="payForm.payment_date">
                        </div>
                        <div class="form-group">
                            <label>付款方式</label>
                            <select v-model="payForm.payment_method">
                                <option value="">请选择</option>
                                <option value="现金">现金</option>
                                <option value="微信">微信</option>
                                <option value="支付宝">支付宝</option>
                                <option value="银行">银行转账</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label>备注</label>
                            <input v-model="payForm.notes" placeholder="备注">
                        </div>
                    </div>
                    <div class="modal-footer">
                        <button class="btn btn-secondary" @click="showPayModal = false">取消</button>
                        <button class="btn btn-success" @click="confirmPay">确认收款</button>
                    </div>
                </div>
            </div>
        </div>
    `,
    setup() {
        const rents = ref([]);
        const contracts = ref([]);
        const showModal = ref(false);
        const showPayModal = ref(false);
        const editing = ref(null);
        const form = ref({});
        const payForm = ref({});
        const filterContract = ref('');
        
        const formatMoney = (val) => Number(val || 0).toLocaleString('zh-CN');
        
        const filteredRents = computed(() => {
            if (!filterContract.value) return rents.value;
            return rents.value.filter(r => r.contract_id == filterContract.value);
        });
        
        const loadData = async () => {
            rents.value = await api('/rents/') || [];
            contracts.value = await api('/contracts/') || [];
        };
        
        const openModal = (item = null) => {
            editing.value = item;
            form.value = item ? { ...item } : {
                contract_id: '', month: '', amount_due: '', amount_paid: 0,
                payment_date: '', payment_method: '', is_overdue: 0, notes: ''
            };
            showModal.value = true;
        };
        
        const openPayModal = (item) => {
            payForm.value = {
                id: item.id,
                amount_due: item.amount_due,
                amount_paid: item.amount_due,
                payment_date: new Date().toISOString().slice(0, 10),
                payment_method: '',
                notes: ''
            };
            showPayModal.value = true;
        };
        
        const confirmPay = async () => {
            await api(`/rents/${payForm.value.id}/pay`, {
                method: 'POST',
                body: JSON.stringify(payForm.value)
            });
            showPayModal.value = false;
            showToast('收款登记成功');
            loadData();
        };
        
        const save = async () => {
            if (!form.value.contract_id || !form.value.month || !form.value.amount_due) {
                showToast('请填写必填项', 'error');
                return;
            }
            
            form.value.is_overdue = form.value.is_overdue ? 1 : 0;
            
            if (editing.value) {
                await api(`/rents/${editing.value.id}`, {
                    method: 'PUT',
                    body: JSON.stringify(form.value)
                });
                showToast('更新成功');
            } else {
                await api('/rents/', {
                    method: 'POST',
                    body: JSON.stringify(form.value)
                });
                showToast('添加成功');
            }
            
            showModal.value = false;
            loadData();
        };
        
        const generateYear = async () => {
            if (!contracts.value.length) {
                showToast('请先创建合同', 'error');
                return;
            }
            const contractId = prompt('请输入合同ID:', contracts.value[0].id);
            const year = prompt('请输入年份:', new Date().getFullYear());
            
            if (contractId && year) {
                await api('/rents/generate-year', {
                    method: 'POST',
                    body: JSON.stringify({ contract_id: Number(contractId), year: Number(year) })
                });
                showToast('生成成功');
                loadData();
            }
        };
        
        const deleteItem = async (id) => {
            if (confirm('确定删除此记录？')) {
                await api(`/rents/${id}`, { method: 'DELETE' });
                showToast('删除成功');
                loadData();
            }
        };
        
        onMounted(loadData);
        
        return { rents, contracts, showModal, showPayModal, editing, form, payForm,
                 filterContract, filteredRents, openModal, openPayModal, confirmPay,
                 save, generateYear, deleteItem, formatMoney };
    }
};

const Expenses = {
    template: `
        <div class="page-content">
            <div class="card">
                <div class="card-header">
                    <h3>费用管理（水电煤物业）</h3>
                    <button class="btn btn-primary" @click="openModal()">
                        <i class="ri-add-line"></i> 添加费用
                    </button>
                </div>
                
                <table v-if="expenses.length > 0">
                    <thead>
                        <tr>
                            <th>月份</th>
                            <th>费用类型</th>
                            <th>房产</th>
                            <th>应收金额</th>
                            <th>实收金额</th>
                            <th>缴费日期</th>
                            <th>读数</th>
                            <th>操作</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="item in expenses" :key="item.id">
                            <td><strong>{{ item.month }}</strong></td>
                            <td>{{ item.expense_type }}</td>
                            <td>{{ item.property_name || '-' }}</td>
                            <td>¥{{ formatMoney(item.amount_due) }}</td>
                            <td>¥{{ formatMoney(item.amount_paid) }}</td>
                            <td>{{ item.payment_date || '-' }}</td>
                            <td>
                                {{ item.reading_start || '-' }} ~ {{ item.reading_end || '-' }}
                            </td>
                            <td>
                                <div class="action-btns">
                                    <button class="btn btn-sm btn-secondary" @click="openModal(item)">
                                        <i class="ri-edit-line"></i>
                                    </button>
                                    <button class="btn btn-sm btn-danger" @click="deleteItem(item.id)">
                                        <i class="ri-delete-bin-line"></i>
                                    </button>
                                </div>
                            </td>
                        </tr>
                    </tbody>
                </table>
                
                <div class="empty-state" v-if="expenses.length === 0">
                    <i class="ri-bill-line"></i>
                    <p>暂无费用记录</p>
                </div>
            </div>
            
            <div class="modal-overlay" v-if="showModal" @click.self="showModal = false">
                <div class="modal">
                    <div class="modal-header">
                        <h3>{{ editing ? '编辑费用' : '添加费用' }}</h3>
                        <button class="close-btn" @click="showModal = false">
                            <i class="ri-close-line"></i>
                        </button>
                    </div>
                    <div class="modal-body">
                        <div class="form-row">
                            <div class="form-group">
                                <label>费用类型 *</label>
                                <select v-model="form.expense_type">
                                    <option value="">请选择</option>
                                    <option value="水费">水费</option>
                                    <option value="电费">电费</option>
                                    <option value="燃气费">燃气费</option>
                                    <option value="物业费">物业费</option>
                                    <option value="网络费">网络费</option>
                                </select>
                            </div>
                            <div class="form-group">
                                <label>关联房产</label>
                                <select v-model="form.property_id">
                                    <option value="">请选择房产</option>
                                    <option v-for="p in properties" :key="p.id" :value="p.id">
                                        {{ p.name }}
                                    </option>
                                </select>
                            </div>
                        </div>
                        <div class="form-row">
                            <div class="form-group">
                                <label>月份 *</label>
                                <input type="month" v-model="form.month">
                            </div>
                            <div class="form-group">
                                <label>应收金额 *</label>
                                <input type="number" v-model="form.amount_due" placeholder="应收金额">
                            </div>
                        </div>
                        <div class="form-row">
                            <div class="form-group">
                                <label>实收金额</label>
                                <input type="number" v-model="form.amount_paid" placeholder="实收金额">
                            </div>
                            <div class="form-group">
                                <label>缴费日期</label>
                                <input type="date" v-model="form.payment_date">
                            </div>
                        </div>
                        <div class="form-row">
                            <div class="form-group">
                                <label>起始读数</label>
                                <input type="number" v-model="form.reading_start" placeholder="起始读数">
                            </div>
                            <div class="form-group">
                                <label>结束读数</label>
                                <input type="number" v-model="form.reading_end" placeholder="结束读数">
                            </div>
                        </div>
                        <div class="form-group">
                            <label>备注</label>
                            <textarea v-model="form.notes" rows="2" placeholder="备注"></textarea>
                        </div>
                    </div>
                    <div class="modal-footer">
                        <button class="btn btn-secondary" @click="showModal = false">取消</button>
                        <button class="btn btn-primary" @click="save">保存</button>
                    </div>
                </div>
            </div>
        </div>
    `,
    setup() {
        const expenses = ref([]);
        const properties = ref([]);
        const showModal = ref(false);
        const editing = ref(null);
        const form = ref({});
        
        const formatMoney = (val) => Number(val || 0).toLocaleString('zh-CN');
        
        const loadData = async () => {
            expenses.value = await api('/expenses/') || [];
            properties.value = await api('/properties/') || [];
        };
        
        const openModal = (item = null) => {
            editing.value = item;
            form.value = item ? { ...item } : {
                expense_type: '', property_id: '', month: '', amount_due: '',
                amount_paid: 0, payment_date: '', reading_start: '', reading_end: '', notes: ''
            };
            showModal.value = true;
        };
        
        const save = async () => {
            if (!form.value.expense_type || !form.value.month || !form.value.amount_due) {
                showToast('请填写必填项', 'error');
                return;
            }
            
            if (editing.value) {
                await api(`/expenses/${editing.value.id}`, {
                    method: 'PUT',
                    body: JSON.stringify(form.value)
                });
                showToast('更新成功');
            } else {
                await api('/expenses/', {
                    method: 'POST',
                    body: JSON.stringify(form.value)
                });
                showToast('添加成功');
            }
            
            showModal.value = false;
            loadData();
        };
        
        const deleteItem = async (id) => {
            if (confirm('确定删除此记录？')) {
                await api(`/expenses/${id}`, { method: 'DELETE' });
                showToast('删除成功');
                loadData();
            }
        };
        
        onMounted(loadData);
        
        return { expenses, properties, showModal, editing, form, openModal, save, deleteItem, formatMoney };
    }
};

const Repairs = {
    template: `
        <div class="page-content">
            <div class="card">
                <div class="card-header">
                    <h3>维修记录</h3>
                    <button class="btn btn-primary" @click="openModal()">
                        <i class="ri-add-line"></i> 添报修
                    </button>
                </div>
                
                <table v-if="repairs.length > 0">
                    <thead>
                        <tr>
                            <th>报修日期</th>
                            <th>房产</th>
                            <th>维修项目</th>
                            <th>维修费用</th>
                            <th>维修人员</th>
                            <th>状态</th>
                            <th>操作</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="item in repairs" :key="item.id">
                            <td>{{ item.report_date }}</td>
                            <td>{{ item.property_name || '-' }}</td>
                            <td>{{ item.item }}</td>
                            <td>¥{{ formatMoney(item.cost) }}</td>
                            <td>{{ item.repairer || '-' }}</td>
                            <td>
                                <span class="status-tag" :class="item.status">
                                    {{ item.status === 'pending' ? '待维修' : '已完成' }}
                                </span>
                            </td>
                            <td>
                                <div class="action-btns">
                                    <button class="btn btn-sm btn-success" v-if="item.status === 'pending'" @click="complete(item)">
                                        <i class="ri-check-line"></i> 完成
                                    </button>
                                    <button class="btn btn-sm btn-secondary" @click="openModal(item)">
                                        <i class="ri-edit-line"></i>
                                    </button>
                                    <button class="btn btn-sm btn-danger" @click="deleteItem(item.id)">
                                        <i class="ri-delete-bin-line"></i>
                                    </button>
                                </div>
                            </td>
                        </tr>
                    </tbody>
                </table>
                
                <div class="empty-state" v-if="repairs.length === 0">
                    <i class="ri-tools-line"></i>
                    <p>暂无维修记录</p>
                </div>
            </div>
            
            <div class="modal-overlay" v-if="showModal" @click.self="showModal = false">
                <div class="modal">
                    <div class="modal-header">
                        <h3>{{ editing ? '编辑维修' : '添加报修' }}</h3>
                        <button class="close-btn" @click="showModal = false">
                            <i class="ri-close-line"></i>
                        </button>
                    </div>
                    <div class="modal-body">
                        <div class="form-row">
                            <div class="form-group">
                                <label>关联房产</label>
                                <select v-model="form.property_id">
                                    <option value="">请选择房产</option>
                                    <option v-for="p in properties" :key="p.id" :value="p.id">
                                        {{ p.name }}
                                    </option>
                                </select>
                            </div>
                            <div class="form-group">
                                <label>报修日期 *</label>
                                <input type="date" v-model="form.report_date">
                            </div>
                        </div>
                        <div class="form-group">
                            <label>维修项目 *</label>
                            <input v-model="form.item" placeholder="如：水管漏水、空调维修">
                        </div>
                        <div class="form-row">
                            <div class="form-group">
                                <label>维修费用</label>
                                <input type="number" v-model="form.cost" placeholder="维修费用">
                            </div>
                            <div class="form-group">
                                <label>维修人员</label>
                                <input v-model="form.repairer" placeholder="维修人员姓名">
                            </div>
                        </div>
                        <div class="form-group">
                            <label>状态</label>
                            <select v-model="form.status">
                                <option value="pending">待维修</option>
                                <option value="completed">已完成</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label>备注</label>
                            <textarea v-model="form.notes" rows="2" placeholder="备注"></textarea>
                        </div>
                    </div>
                    <div class="modal-footer">
                        <button class="btn btn-secondary" @click="showModal = false">取消</button>
                        <button class="btn btn-primary" @click="save">保存</button>
                    </div>
                </div>
            </div>
        </div>
    `,
    setup() {
        const repairs = ref([]);
        const properties = ref([]);
        const showModal = ref(false);
        const editing = ref(null);
        const form = ref({});
        
        const formatMoney = (val) => Number(val || 0).toLocaleString('zh-CN');
        
        const loadData = async () => {
            repairs.value = await api('/repairs/') || [];
            properties.value = await api('/properties/') || [];
        };
        
        const openModal = (item = null) => {
            editing.value = item;
            form.value = item ? { ...item } : {
                property_id: '', report_date: new Date().toISOString().slice(0, 10),
                item: '', cost: 0, repairer: '', status: 'pending', notes: ''
            };
            showModal.value = true;
        };
        
        const complete = async (item) => {
            const cost = prompt('请输入维修费用:', item.cost || 0);
            const repairer = prompt('请输入维修人员:', item.repairer || '');
            
            await api(`/repairs/${item.id}/complete`, {
                method: 'POST',
                body: JSON.stringify({ cost: Number(cost) || 0, repairer })
            });
            showToast('已标记为完成');
            loadData();
        };
        
        const save = async () => {
            if (!form.value.report_date || !form.value.item) {
                showToast('请填写必填项', 'error');
                return;
            }
            
            if (editing.value) {
                await api(`/repairs/${editing.value.id}`, {
                    method: 'PUT',
                    body: JSON.stringify(form.value)
                });
                showToast('更新成功');
            } else {
                await api('/repairs/', {
                    method: 'POST',
                    body: JSON.stringify(form.value)
                });
                showToast('添加成功');
            }
            
            showModal.value = false;
            loadData();
        };
        
        const deleteItem = async (id) => {
            if (confirm('确定删除此记录？')) {
                await api(`/repairs/${id}`, { method: 'DELETE' });
                showToast('删除成功');
                loadData();
            }
        };
        
        onMounted(loadData);
        
        return { repairs, properties, showModal, editing, form, openModal, complete, save, deleteItem, formatMoney };
    }
};

const Statistics = {
    template: `
        <div class="page-content">
            <div class="stats-grid">
                <div class="stat-card">
                    <div class="stat-icon blue"><i class="ri-money-cny-circle-line"></i></div>
                    <div class="stat-info">
                        <h3>¥{{ formatMoney(roi.total_rent_income) }}</h3>
                        <p>累计租金收入</p>
                    </div>
                </div>
                <div class="stat-card">
                    <div class="stat-icon purple"><i class="ri-home-line"></i></div>
                    <div class="stat-info">
                        <h3>¥{{ formatMoney(roi.total_property_value) }}</h3>
                        <p>房产总价值</p>
                    </div>
                </div>
                <div class="stat-card">
                    <div class="stat-icon green"><i class="ri-percent-line"></i></div>
                    <div class="stat-info">
                        <h3>{{ roi.roi || 0 }}%</h3>
                        <p>年化收益率</p>
                    </div>
                </div>
                <div class="stat-card">
                    <div class="stat-icon orange"><i class="ri-exchange-dollar-line"></i></div>
                    <div class="stat-info">
                        <h3>¥{{ formatMoney(overview.net_income) }}</h3>
                        <p>净收入</p>
                    </div>
                </div>
            </div>
            
            <div class="charts-grid">
                <div class="chart-container">
                    <h3>月度收入趋势</h3>
                    <canvas ref="incomeChart"></canvas>
                </div>
                <div class="chart-container">
                    <h3>支出类型占比</h3>
                    <canvas ref="expenseChart"></canvas>
                </div>
            </div>
            
            <div class="card">
                <div class="card-header">
                    <h3>各房产收入排行</h3>
                </div>
                <table v-if="propertyIncome.length > 0">
                    <thead>
                        <tr>
                            <th>排名</th>
                            <th>房产名称</th>
                            <th>累计收入</th>
                            <th>占比</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="(item, index) in propertyIncome" :key="item.id">
                            <td>
                                <span :style="{ color: index < 3 ? '#ff9800' : '#666', fontWeight: 'bold' }">
                                    #{{ index + 1 }}
                                </span>
                            </td>
                            <td>{{ item.name }}</td>
                            <td>¥{{ formatMoney(item.total_income) }}</td>
                            <td>
                                <div style="width: 200px; height: 8px; background: #f0f0f0; border-radius: 4px; overflow: hidden;">
                                    <div :style="{ 
                                        width: (item.total_income / maxIncome * 100) + '%', 
                                        height: '100%', 
                                        background: 'linear-gradient(90deg, #4fc3f7, #29b6f6)' 
                                    }"></div>
                                </div>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
            
            <div class="card">
                <div class="card-header">
                    <h3>数据导出</h3>
                </div>
                <div style="display: flex; gap: 12px; flex-wrap: wrap;">
                    <button class="btn btn-success" @click="exportData('rents')">
                        <i class="ri-file-excel-line"></i> 导出租金收入明细
                    </button>
                    <button class="btn btn-success" @click="exportData('expenses')">
                        <i class="ri-file-excel-line"></i> 导出费用明细
                    </button>
                    <button class="btn btn-success" @click="exportData('tenants')">
                        <i class="ri-file-excel-line"></i> 导出租客信息
                    </button>
                </div>
            </div>
        </div>
    `,
    setup() {
        const overview = ref({});
        const roi = ref({});
        const propertyIncome = ref([]);
        const incomeChart = ref(null);
        const expenseChart = ref(null);
        
        const formatMoney = (val) => Number(val || 0).toLocaleString('zh-CN');
        
        const maxIncome = computed(() => {
            if (!propertyIncome.value.length) return 1;
            return Math.max(...propertyIncome.value.map(p => p.total_income));
        });
        
        const loadData = async () => {
            overview.value = await api('/statistics/overview') || {};
            roi.value = await api('/statistics/annual-roi') || {};
            propertyIncome.value = await api('/statistics/property-income') || [];
            
            const monthlyData = await api('/statistics/monthly-income') || [];
            const expenseData = await api('/statistics/expense-types') || [];
            
            setTimeout(() => {
                if (incomeChart.value) {
                    new Chart(incomeChart.value, {
                        type: 'bar',
                        data: {
                            labels: monthlyData.map(d => d.month.slice(5) + '月'),
                            datasets: [{
                                label: '租金收入 (元)',
                                data: monthlyData.map(d => d.income),
                                backgroundColor: 'rgba(79, 195, 247, 0.8)',
                                borderRadius: 6
                            }]
                        },
                        options: { responsive: true, maintainAspectRatio: false }
                    });
                }
                
                if (expenseChart.value) {
                    const colors = ['#4fc3f7', '#ff9800', '#4caf50', '#ff5757', '#9c27b0', '#00bcd4'];
                    new Chart(expenseChart.value, {
                        type: 'pie',
                        data: {
                            labels: expenseData.map(d => d.expense_type || '其他'),
                            datasets: [{
                                data: expenseData.map(d => d.total),
                                backgroundColor: colors.slice(0, expenseData.length || 1)
                            }]
                        },
                        options: { responsive: true, maintainAspectRatio: false }
                    });
                }
            }, 100);
        };
        
        const exportData = (type) => {
            window.open(`${API_BASE}/exports/${type}`, '_blank');
        };
        
        onMounted(loadData);
        
        return { overview, roi, propertyIncome, incomeChart, expenseChart, 
                 formatMoney, maxIncome, exportData };
    }
};

const routes = [
    { path: '/', component: Dashboard, meta: { title: '概览' } },
    { path: '/properties', component: Properties, meta: { title: '房产管理' } },
    { path: '/tenants', component: Tenants, meta: { title: '租客管理' } },
    { path: '/contracts', component: Contracts, meta: { title: '合同管理' } },
    { path: '/rents', component: Rents, meta: { title: '租金管理' } },
    { path: '/expenses', component: Expenses, meta: { title: '费用管理' } },
    { path: '/repairs', component: Repairs, meta: { title: '维修记录' } },
    { path: '/statistics', component: Statistics, meta: { title: '收支统计' } }
];

const router = createRouter({
    history: createWebHashHistory(),
    routes
});

const App = {
    setup() {
        const showReminders = ref(false);
        const reminders = ref({ contracts: [], rents: [] });
        
        const reminderCount = computed(() => {
            return (reminders.value.contracts?.length || 0) + (reminders.value.rents?.length || 0);
        });
        
        const currentPageTitle = computed(() => {
            const route = router.currentRoute.value;
            return route.meta?.title || '租赁管理系统';
        });
        
        const loadReminders = async () => {
            const data = await api('/reminders/all') || {};
            reminders.value = data;
        };
        
        onMounted(() => {
            loadReminders();
            setInterval(loadReminders, 60000);
        });
        
        return { showReminders, reminders, reminderCount, currentPageTitle };
    }
};

const app = createApp(App);
app.use(router);
app.mount('#app');
