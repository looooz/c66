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
                    <div class="chart-wrapper">
                        <canvas ref="incomeChart"></canvas>
                    </div>
                </div>
                <div class="chart-container">
                    <h3>支出类型占比</h3>
                    <div class="chart-wrapper">
                        <canvas ref="expenseChart"></canvas>
                    </div>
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
        let incomeChartInstance = null;
        let expenseChartInstance = null;
        let monthlyCache = [];
        let expenseCache = [];
        
        const formatMoney = (val) => {
            return Number(val || 0).toLocaleString('zh-CN');
        };
        
        const isDark = () => document.body.classList.contains('dark');
        
        const getChartOptions = () => {
            const dark = isDark();
            const textColor = dark ? '#e4e4e7' : '#333';
            const gridColor = dark ? '#2d3748' : '#e0e0e0';
            return { textColor, gridColor, dark };
        };
        
        const destroyCharts = () => {
            if (incomeChartInstance) {
                incomeChartInstance.destroy();
                incomeChartInstance = null;
            }
            if (expenseChartInstance) {
                expenseChartInstance.destroy();
                expenseChartInstance = null;
            }
        };
        
        const renderCharts = () => {
            destroyCharts();
            const { textColor, gridColor } = getChartOptions();
            
            if (incomeChart.value && monthlyCache.length > 0) {
                incomeChartInstance = new Chart(incomeChart.value, {
                    type: 'line',
                    data: {
                        labels: monthlyCache.map(d => d.month.slice(5)),
                        datasets: [{
                            label: '租金收入',
                            data: monthlyCache.map(d => d.income),
                            borderColor: '#4fc3f7',
                            backgroundColor: 'rgba(79, 195, 247, 0.1)',
                            fill: true,
                            tension: 0.4
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: {
                            legend: {
                                display: true,
                                position: 'top',
                                labels: { color: textColor }
                            }
                        },
                        scales: {
                            x: {
                                ticks: { color: textColor },
                                grid: { color: gridColor }
                            },
                            y: {
                                beginAtZero: true,
                                ticks: { color: textColor },
                                grid: { color: gridColor }
                            }
                        }
                    }
                });
            }
            
            if (expenseChart.value) {
                const colors = ['#4fc3f7', '#ff9800', '#4caf50', '#ff5757', '#9c27b0', '#00bcd4'];
                const data = expenseCache.length > 0 ? expenseCache : [{ expense_type: '暂无数据', total: 1 }];
                expenseChartInstance = new Chart(expenseChart.value, {
                    type: 'doughnut',
                    data: {
                        labels: data.map(d => d.expense_type),
                        datasets: [{
                            data: data.map(d => d.total),
                            backgroundColor: colors.slice(0, data.length)
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: {
                            legend: {
                                position: 'bottom',
                                labels: { color: textColor }
                            }
                        }
                    }
                });
            }
        };
        
        const loadData = async () => {
            overview.value = await api('/statistics/overview') || {};
            monthlyCache = await api('/statistics/monthly-income') || [];
            expenseCache = await api('/statistics/expense-types') || [];
            setTimeout(renderCharts, 100);
        };
        
        const handleThemeChange = () => {
            setTimeout(renderCharts, 50);
        };
        
        onMounted(() => {
            loadData();
            window.addEventListener('theme-changed', handleThemeChange);
        });
        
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
                                <input v-model="form.name" :class="{ error: errors.name }" placeholder="租客姓名">
                                <div class="error-text" v-if="errors.name">{{ errors.name }}</div>
                            </div>
                            <div class="form-group">
                                <label>联系电话</label>
                                <input v-model="form.phone" :class="{ error: errors.phone }" placeholder="11位手机号码">
                                <div class="error-text" v-if="errors.phone">{{ errors.phone }}</div>
                            </div>
                        </div>
                        <div class="form-group">
                            <label>身份证号</label>
                            <input v-model="form.id_card" :class="{ error: errors.id_card }" placeholder="15或18位身份证号">
                            <div class="error-text" v-if="errors.id_card">{{ errors.id_card }}</div>
                        </div>
                        <div class="form-row">
                            <div class="form-group">
                                <label>紧急联系人</label>
                                <input v-model="form.emergency_contact" placeholder="紧急联系人姓名">
                            </div>
                            <div class="form-group">
                                <label>紧急联系电话</label>
                                <input v-model="form.emergency_phone" :class="{ error: errors.emergency_phone }" placeholder="11位手机号码">
                                <div class="error-text" v-if="errors.emergency_phone">{{ errors.emergency_phone }}</div>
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
        const errors = ref({});
        
        const validatePhone = (phone) => {
            if (!phone) return true;
            return /^1[3-9]\d{9}$/.test(phone);
        };
        
        const validateIdCard = (idCard) => {
            if (!idCard) return true;
            return /(^\d{15}$)|(^\d{18}$)|(^\d{17}(\d|X|x)$)/.test(idCard);
        };
        
        const validateForm = () => {
            errors.value = {};
            
            if (!form.value.name) {
                errors.value.name = '请填写姓名';
            }
            
            if (form.value.phone && !validatePhone(form.value.phone)) {
                errors.value.phone = '手机号格式不正确';
            }
            
            if (form.value.id_card && !validateIdCard(form.value.id_card)) {
                errors.value.id_card = '身份证号格式不正确';
            }
            
            if (form.value.emergency_phone && !validatePhone(form.value.emergency_phone)) {
                errors.value.emergency_phone = '紧急联系电话格式不正确';
            }
            
            return Object.keys(errors.value).length === 0;
        };
        
        const loadData = async () => {
            tenants.value = await api('/tenants/') || [];
        };
        
        const openModal = (item = null) => {
            editing.value = item;
            form.value = item ? { ...item } : {
                name: '', phone: '', id_card: '', emergency_contact: '',
                emergency_phone: '', occupation: '', notes: ''
            };
            errors.value = {};
            showModal.value = true;
        };
        
        const save = async () => {
            if (!validateForm()) {
                const firstError = Object.values(errors.value)[0];
                showToast(firstError, 'error');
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
        
        return { tenants, showModal, editing, form, errors, openModal, save, deleteItem };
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
                            <th>附件</th>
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
                                <button v-if="item.attachments && item.attachments.length > 0" 
                                        class="btn btn-sm btn-secondary" style="padding: 4px 10px;"
                                        @click="viewContractAttachments(item)">
                                    <i class="ri-attachment-line"></i> 
                                    {{ item.attachments.length }}个
                                </button>
                                <span v-else style="color: #999; font-size: 12px;">无</span>
                            </td>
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
                        <div class="form-group">
                            <label>合同附件 (支持多个)</label>
                            <div class="attachment-upload-area">
                                <input type="file" ref="fileInput" @change="handleFileUpload" multiple
                                       accept=".pdf,.jpg,.jpeg,.png,.doc,.docx" style="display: none;">
                                
                                <div class="attachments-list">
                                    <div class="attachment-item" v-for="(att, index) in attachments" :key="index">
                                        <div class="attachment-icon" :class="getFileTypeClass(att.filename)">
                                            <i :class="getFileIcon(att.filename)"></i>
                                        </div>
                                        <div class="attachment-info">
                                            <p class="attachment-name">{{ getFileName(att.original_name || att.filename) }}</p>
                                            <p class="attachment-type">{{ getFileType(att.filename) }}</p>
                                        </div>
                                        <div class="attachment-actions">
                                            <button type="button" class="btn btn-sm btn-primary" 
                                                    @click="previewAttachment(att)" :disabled="!isPreviewable(att.filename)">
                                                <i class="ri-eye-line"></i>
                                            </button>
                                            <button type="button" class="btn btn-sm btn-danger" @click="removeAttachment(index)">
                                                <i class="ri-delete-bin-line"></i>
                                            </button>
                                        </div>
                                    </div>
                                </div>
                                
                                <div class="attachment-add-more" @click="$refs.fileInput.click()">
                                    <i class="ri-add-circle-line"></i>
                                    <span>添加附件</span>
                                </div>
                                
                                <div v-if="uploading" class="attachment-uploading-inline">
                                    <i class="ri-loader-4-line"></i> 上传中...
                                </div>
                            </div>
                        </div>
                    </div>
                    <div class="modal-footer">
                        <button class="btn btn-secondary" @click="showModal = false">取消</button>
                        <button class="btn btn-primary" @click="save">保存</button>
                    </div>
                </div>
            </div>
            
            <div class="modal-overlay" v-if="showPreview" @click.self="showPreview = false">
                <div class="modal preview-modal">
                    <div class="modal-header">
                        <h3>附件预览 - {{ previewFileName }}</h3>
                        <button class="close-btn" @click="showPreview = false">
                            <i class="ri-close-line"></i>
                        </button>
                    </div>
                    <div class="modal-body preview-body">
                        <img v-if="isImagePreview" :src="previewUrl" class="preview-image" alt="预览">
                        <iframe v-else-if="isPdfPreview" :src="previewUrl" class="preview-pdf"></iframe>
                        <div v-else class="preview-unsupported">
                            <i class="ri-file-unknow-line"></i>
                            <p>此文件类型不支持在线预览</p>
                            <button class="btn btn-primary" @click="downloadAttachment">
                                <i class="ri-download-line"></i> 下载查看
                            </button>
                        </div>
                    </div>
                </div>
            </div>
            
            <div class="modal-overlay" v-if="showAttachmentsList" @click.self="showAttachmentsList = false">
                <div class="modal">
                    <div class="modal-header">
                        <h3>合同附件 - {{ currentContract?.contract_no }}</h3>
                        <button class="close-btn" @click="showAttachmentsList = false">
                            <i class="ri-close-line"></i>
                        </button>
                    </div>
                    <div class="modal-body">
                        <div class="attachments-list-view">
                            <div class="attachment-item" v-for="att in currentContractAttachments" :key="att.id">
                                <div class="attachment-icon" :class="getFileTypeClass(att.filename)">
                                    <i :class="getFileIcon(att.filename)"></i>
                                </div>
                                <div class="attachment-info">
                                    <p class="attachment-name">{{ att.original_name || att.filename }}</p>
                                    <p class="attachment-type">{{ att.file_type || getFileType(att.filename) }}</p>
                                </div>
                                <div class="attachment-actions">
                                    <button class="btn btn-sm btn-primary" 
                                            @click="previewAttachment(att)" :disabled="!isPreviewable(att.filename)">
                                        <i class="ri-eye-line"></i> 预览
                                    </button>
                                    <a :href="getAttachmentUrl(att.filename)" target="_blank" class="btn btn-sm btn-success">
                                        <i class="ri-download-line"></i> 下载
                                    </a>
                                </div>
                            </div>
                            <div class="empty-state" v-if="!currentContractAttachments || currentContractAttachments.length === 0">
                                <i class="ri-attachment-line"></i>
                                <p>暂无附件</p>
                            </div>
                        </div>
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
        const showPreview = ref(false);
        const showAttachmentsList = ref(false);
        const previewUrl = ref('');
        const previewFileName = ref('');
        const currentContract = ref(null);
        const currentContractAttachments = ref([]);
        const currentPreviewFile = ref(null);
        const editing = ref(null);
        const form = ref({});
        const attachments = ref([]);
        const uploading = ref(false);
        const fileInput = ref(null);
        
        const formatMoney = (val) => Number(val || 0).toLocaleString('zh-CN');
        const statusText = (s) => ({ active: '进行中', ended: '已结束', renewed: '已续签' }[s] || s);
        
        const getAttachmentUrl = (filename) => {
            return `${API_BASE}/uploads/${filename}`;
        };
        
        const getFileExt = (filename) => {
            if (!filename) return '';
            const parts = filename.split('.');
            return parts.length > 1 ? parts[parts.length - 1].toLowerCase() : '';
        };
        
        const getFileType = (filename) => {
            const ext = getFileExt(filename);
            const types = {
                'pdf': 'PDF文档',
                'jpg': '图片', 'jpeg': '图片', 'png': '图片', 'gif': '图片',
                'doc': 'Word文档', 'docx': 'Word文档'
            };
            return types[ext] || '未知类型';
        };
        
        const getFileTypeClass = (filename) => {
            const ext = getFileExt(filename);
            if (['pdf'].includes(ext)) return 'pdf';
            if (['jpg', 'jpeg', 'png', 'gif'].includes(ext)) return 'image';
            if (['doc', 'docx'].includes(ext)) return 'word';
            return 'other';
        };
        
        const getFileIcon = (filename) => {
            const ext = getFileExt(filename);
            if (['pdf'].includes(ext)) return 'ri-file-pdf-line';
            if (['jpg', 'jpeg', 'png', 'gif'].includes(ext)) return 'ri-file-image-line';
            if (['doc', 'docx'].includes(ext)) return 'ri-file-word-line';
            return 'ri-file-line';
        };
        
        const getFileName = (filename) => {
            if (!filename) return '';
            const name = filename.replace(/^\d+_/, '');
            return name.length > 30 ? name.substring(0, 30) + '...' : name;
        };
        
        const isPreviewable = (filename) => {
            const ext = getFileExt(filename);
            return ['pdf', 'jpg', 'jpeg', 'png', 'gif'].includes(ext);
        };
        
        const isImagePreview = computed(() => {
            if (!currentPreviewFile.value) return false;
            const ext = getFileExt(currentPreviewFile.value.filename);
            return ['jpg', 'jpeg', 'png', 'gif'].includes(ext);
        });
        
        const isPdfPreview = computed(() => {
            if (!currentPreviewFile.value) return false;
            const ext = getFileExt(currentPreviewFile.value.filename);
            return ext === 'pdf';
        });
        
        const handleFileUpload = async (event) => {
            const files = event.target.files;
            if (!files || files.length === 0) return;
            
            uploading.value = true;
            
            try {
                for (const file of files) {
                    const formData = new FormData();
                    formData.append('file', file);
                    
                    const response = await fetch(`${API_BASE}/uploads/`, {
                        method: 'POST',
                        body: formData
                    });
                    
                    const result = await response.json();
                    
                    if (response.ok) {
                        attachments.value.push({
                            id: result.id || Date.now(),
                            filename: result.filename,
                            original_name: result.original_name || file.name,
                            file_type: getFileType(result.filename),
                            is_new: true
                        });
                    }
                }
                showToast(`成功上传 ${files.length} 个附件`);
            } catch (e) {
                showToast('上传失败', 'error');
            } finally {
                uploading.value = false;
                if (fileInput.value) {
                    fileInput.value.value = '';
                }
            }
        };
        
        const removeAttachment = (index) => {
            attachments.value.splice(index, 1);
        };
        
        const previewAttachment = (att) => {
            if (!att || !att.filename) return;
            currentPreviewFile.value = att;
            previewUrl.value = getAttachmentUrl(att.filename);
            previewFileName.value = getFileName(att.original_name || att.filename);
            showPreview.value = true;
        };
        
        const downloadAttachment = () => {
            if (!currentPreviewFile.value) return;
            window.open(getAttachmentUrl(currentPreviewFile.value.filename), '_blank');
        };
        
        const viewContractAttachments = async (contract) => {
            currentContract.value = contract;
            currentContractAttachments.value = [];
            
            const data = await api(`/contract-attachments/contract/${contract.id}`);
            if (data) {
                currentContractAttachments.value = data;
            }
            
            showAttachmentsList.value = true;
        };
        
        const saveAttachments = async (contractId) => {
            for (const att of attachments.value) {
                if (att.is_new) {
                    const formData = new FormData();
                    formData.append('contract_id', contractId);
                    formData.append('filename', att.filename);
                    formData.append('original_name', att.original_name || att.filename);
                    formData.append('file_type', att.file_type || '');
                    
                    await fetch(`${API_BASE}/contract-attachments/contract/${contractId}/upload-direct`, {
                        method: 'POST',
                        body: formData
                    }).catch(e => console.error(e));
                }
            }
        };
        
        const loadContractAttachments = async (contractId) => {
            const data = await api(`/contract-attachments/contract/${contractId}`);
            if (data) {
                attachments.value = data.map(att => ({ ...att, is_new: false }));
            }
        };
        
        const loadData = async () => {
            contracts.value = await api('/contracts/') || [];
            
            for (const contract of contracts.value) {
                const atts = await api(`/contract-attachments/contract/${contract.id}`);
                contract.attachments = atts || [];
            }
            
            properties.value = await api('/properties/') || [];
            tenants.value = await api('/tenants/') || [];
        };
        
        const openModal = async (item = null) => {
            editing.value = item;
            attachments.value = [];
            
            form.value = item ? { ...item } : {
                contract_no: '', property_id: '', tenant_id: '', start_date: '',
                end_date: '', monthly_rent: '', deposit: '', payment_method: '',
                payment_day: 5, status: 'active'
            };
            
            if (item && item.id) {
                await loadContractAttachments(item.id);
            }
            
            showModal.value = true;
        };
        
        const save = async () => {
            if (!form.value.property_id || !form.value.tenant_id || 
                !form.value.start_date || !form.value.end_date || !form.value.monthly_rent) {
                showToast('请填写必填项', 'error');
                return;
            }
            
            let contractId = editing.value?.id;
            
            if (editing.value) {
                await api(`/contracts/${editing.value.id}`, {
                    method: 'PUT',
                    body: JSON.stringify(form.value)
                });
                showToast('更新成功');
            } else {
                const result = await api('/contracts/', {
                    method: 'POST',
                    body: JSON.stringify(form.value)
                });
                contractId = result?.id;
                showToast('创建成功');
            }
            
            if (contractId && attachments.value.length > 0) {
                await saveAttachments(contractId);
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
        
        return { contracts, properties, tenants, showModal, showPreview, showAttachmentsList,
                 previewUrl, previewFileName, currentContract, currentContractAttachments,
                 currentPreviewFile, editing, form, attachments, uploading,
                 fileInput, openModal, save, deleteItem, formatMoney, statusText,
                 handleFileUpload, removeAttachment, getAttachmentUrl,
                 getFileExt, getFileType, getFileTypeClass, getFileIcon,
                 getFileName, isPreviewable, isImagePreview, isPdfPreview,
                 previewAttachment, downloadAttachment, viewContractAttachments };
    }
};

const Rents = {
    template: `
        <div class="page-content">
            <div class="card">
                <div class="card-header">
                    <h3>租金管理</h3>
                    <div style="display: flex; gap: 10px; align-items: center;">
                        <select v-model="filterContract" style="padding: 8px 12px; border-radius: 8px; border: 1px solid #ddd;">
                            <option value="">全部合同</option>
                            <option v-for="c in contracts" :key="c.id" :value="c.id">
                                {{ c.contract_no }} - {{ c.property_name }}
                            </option>
                        </select>
                        <select v-model="filterYear" style="padding: 8px 12px; border-radius: 8px; border: 1px solid #ddd;">
                            <option value="">全部年份</option>
                            <option v-for="y in availableYears" :key="y" :value="y">{{ y }}年</option>
                        </select>
                        <button class="btn btn-success" @click="openGenerateModal">
                            <i class="ri-calendar-event-line"></i> 生成/查看年账单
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
            
            <div class="modal-overlay" v-if="showBillModal" @click.self="showBillModal = false">
                <div class="modal" style="max-width: 800px;">
                    <div class="modal-header">
                        <h3>年度账单管理</h3>
                        <button class="close-btn" @click="showBillModal = false">
                            <i class="ri-close-line"></i>
                        </button>
                    </div>
                    <div class="modal-body">
                        <div class="form-row">
                            <div class="form-group">
                                <label>选择合同 *</label>
                                <select v-model="billForm.contract_id">
                                    <option value="">请选择合同</option>
                                    <option v-for="c in contracts" :key="c.id" :value="c.id">
                                        {{ c.contract_no }} - {{ c.property_name }} ({{ c.tenant_name }})
                                    </option>
                                </select>
                            </div>
                            <div class="form-group">
                                <label>选择年份 *</label>
                                <select v-model="billForm.year">
                                    <option value="">请选择年份</option>
                                    <option v-for="y in yearOptions" :key="y" :value="y">{{ y }}年</option>
                                </select>
                            </div>
                        </div>
                        
                        <div style="display: flex; gap: 10px; margin-bottom: 20px; flex-wrap: wrap;">
                            <button class="btn btn-success" @click="generateAnnualBill" :disabled="generating">
                                <i class="ri-calendar-event-line"></i> 
                                {{ generating ? '生成中...' : '生成年度账单' }}
                            </button>
                            <button class="btn btn-primary" @click="viewAnnualBill" :disabled="!billForm.contract_id || !billForm.year">
                                <i class="ri-eye-line"></i> 查看账单
                            </button>
                            <button class="btn btn-success" @click="exportAnnualBill" :disabled="!billForm.contract_id || !billForm.year">
                                <i class="ri-download-line"></i> 导出Excel
                            </button>
                        </div>
                        
                        <div v-if="annualBillData" class="annual-bill-detail">
                            <div style="background: #f8f9fa; padding: 16px; border-radius: 8px; margin-bottom: 16px;">
                                <h4 style="margin-bottom: 12px;">
                                    <i class="ri-file-list-line"></i> 
                                    {{ annualBillData.contract.property_name }} - {{ annualBillData.contract.tenant_name }} 
                                    {{ annualBillData.year }}年度账单
                                </h4>
                                <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px;">
                                    <div>
                                        <p style="font-size: 12px; color: #666;">合同编号</p>
                                        <p style="font-weight: 600;">{{ annualBillData.contract.contract_no }}</p>
                                    </div>
                                    <div>
                                        <p style="font-size: 12px; color: #666;">应收总额</p>
                                        <p style="font-weight: 600; color: #ff9800;">¥{{ formatMoney(annualBillData.summary.total_due) }}</p>
                                    </div>
                                    <div>
                                        <p style="font-size: 12px; color: #666;">实收总额</p>
                                        <p style="font-weight: 600; color: #4caf50;">¥{{ formatMoney(annualBillData.summary.total_paid) }}</p>
                                    </div>
                                    <div>
                                        <p style="font-size: 12px; color: #666;">欠缴金额</p>
                                        <p style="font-weight: 600; color: #ff5757;">¥{{ formatMoney(annualBillData.summary.total_owed) }}</p>
                                    </div>
                                </div>
                            </div>
                            
                            <table style="font-size: 13px;">
                                <thead>
                                    <tr>
                                        <th>月份</th>
                                        <th>应收</th>
                                        <th>实收</th>
                                        <th>差额</th>
                                        <th>收款日期</th>
                                        <th>付款方式</th>
                                        <th>状态</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <tr v-for="rent in annualBillData.rents" :key="rent.id" 
                                        :style="{ background: (rent.amount_due - rent.amount_paid) > 0 ? '#fff3f3' : '' }">
                                        <td>{{ rent.month }}</td>
                                        <td>¥{{ formatMoney(rent.amount_due) }}</td>
                                        <td>¥{{ formatMoney(rent.amount_paid) }}</td>
                                        <td :style="{ color: (rent.amount_due - rent.amount_paid) > 0 ? '#ff5757' : '#4caf50' }">
                                            ¥{{ formatMoney(rent.amount_due - rent.amount_paid) }}
                                        </td>
                                        <td>{{ rent.payment_date || '-' }}</td>
                                        <td>{{ rent.payment_method || '-' }}</td>
                                        <td>
                                            <span class="status-tag" :class="rent.is_overdue || (rent.amount_due > rent.amount_paid) ? 'overdue' : 'paid'">
                                                {{ rent.amount_due > rent.amount_paid ? (rent.is_overdue ? '已逾期' : '待缴') : '已缴' }}
                                            </span>
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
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
        const showBillModal = ref(false);
        const editing = ref(null);
        const form = ref({});
        const payForm = ref({});
        const filterContract = ref('');
        const filterYear = ref('');
        const generating = ref(false);
        const annualBillData = ref(null);
        const billForm = ref({
            contract_id: '',
            year: new Date().getFullYear()
        });
        
        const currentYear = new Date().getFullYear();
        const yearOptions = computed(() => {
            const years = [];
            for (let y = currentYear + 1; y >= currentYear - 5; y--) {
                years.push(y);
            }
            return years;
        });
        
        const availableYears = computed(() => {
            const years = new Set();
            rents.value.forEach(r => {
                if (r.month) {
                    years.add(r.month.substring(0, 4));
                }
            });
            return Array.from(years).sort().reverse();
        });
        
        const formatMoney = (val) => Number(val || 0).toLocaleString('zh-CN');
        
        const filteredRents = computed(() => {
            let result = rents.value;
            if (filterContract.value) {
                result = result.filter(r => r.contract_id == filterContract.value);
            }
            if (filterYear.value) {
                result = result.filter(r => r.month && r.month.startsWith(filterYear.value));
            }
            return result;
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
        
        const openGenerateModal = () => {
            billForm.value = {
                contract_id: filterContract.value || (contracts.value.length > 0 ? contracts.value[0].id : ''),
                year: filterYear.value || currentYear
            };
            annualBillData.value = null;
            showBillModal.value = true;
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
        
        const generateAnnualBill = async () => {
            if (!billForm.value.contract_id || !billForm.value.year) {
                showToast('请选择合同和年份', 'error');
                return;
            }
            
            generating.value = true;
            try {
                await api('/rents/generate-year', {
                    method: 'POST',
                    body: JSON.stringify({ 
                        contract_id: Number(billForm.value.contract_id), 
                        year: Number(billForm.value.year) 
                    })
                });
                showToast('年度账单生成成功');
                loadData();
                await viewAnnualBill();
            } catch (e) {
                showToast('生成失败', 'error');
            } finally {
                generating.value = false;
            }
        };
        
        const viewAnnualBill = async () => {
            if (!billForm.value.contract_id || !billForm.value.year) {
                showToast('请选择合同和年份', 'error');
                return;
            }
            
            const data = await api(`/bills/annual/${billForm.value.contract_id}/${billForm.value.year}`);
            if (data) {
                annualBillData.value = data;
            }
        };
        
        const exportAnnualBill = () => {
            if (!billForm.value.contract_id || !billForm.value.year) {
                showToast('请选择合同和年份', 'error');
                return;
            }
            window.open(`${API_BASE}/bills/annual/export/${billForm.value.contract_id}/${billForm.value.year}`, '_blank');
        };
        
        const deleteItem = async (id) => {
            if (confirm('确定删除此记录？')) {
                await api(`/rents/${id}`, { method: 'DELETE' });
                showToast('删除成功');
                loadData();
            }
        };
        
        onMounted(loadData);
        
        return { rents, contracts, showModal, showPayModal, showBillModal, 
                 editing, form, payForm, filterContract, filterYear, generating,
                 annualBillData, billForm, yearOptions, availableYears,
                 filteredRents, openModal, openPayModal, openGenerateModal, confirmPay,
                 save, generateAnnualBill, viewAnnualBill, exportAnnualBill, 
                 deleteItem, formatMoney };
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
                    <div class="chart-wrapper">
                        <canvas ref="incomeChart"></canvas>
                    </div>
                </div>
                <div class="chart-container">
                    <h3>支出类型占比</h3>
                    <div class="chart-wrapper">
                        <canvas ref="expenseChart"></canvas>
                    </div>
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
        let incomeChartInstance = null;
        let expenseChartInstance = null;
        let monthlyCache = [];
        let expenseCache = [];
        
        const formatMoney = (val) => Number(val || 0).toLocaleString('zh-CN');
        
        const maxIncome = computed(() => {
            if (!propertyIncome.value.length) return 1;
            return Math.max(...propertyIncome.value.map(p => p.total_income));
        });
        
        const isDark = () => document.body.classList.contains('dark');
        
        const getChartOptions = () => {
            const dark = isDark();
            const textColor = dark ? '#e4e4e7' : '#333';
            const gridColor = dark ? '#2d3748' : '#e0e0e0';
            return { textColor, gridColor, dark };
        };
        
        const destroyCharts = () => {
            if (incomeChartInstance) {
                incomeChartInstance.destroy();
                incomeChartInstance = null;
            }
            if (expenseChartInstance) {
                expenseChartInstance.destroy();
                expenseChartInstance = null;
            }
        };
        
        const renderCharts = () => {
            destroyCharts();
            const { textColor, gridColor } = getChartOptions();
            
            if (incomeChart.value && monthlyCache.length > 0) {
                incomeChartInstance = new Chart(incomeChart.value, {
                    type: 'bar',
                    data: {
                        labels: monthlyCache.map(d => d.month.slice(5) + '月'),
                        datasets: [{
                            label: '租金收入 (元)',
                            data: monthlyCache.map(d => d.income),
                            backgroundColor: 'rgba(79, 195, 247, 0.8)',
                            borderRadius: 6
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: {
                            legend: {
                                display: true,
                                position: 'top',
                                labels: { color: textColor }
                            }
                        },
                        scales: {
                            x: {
                                ticks: { color: textColor },
                                grid: { color: gridColor }
                            },
                            y: {
                                beginAtZero: true,
                                ticks: { color: textColor },
                                grid: { color: gridColor }
                            }
                        }
                    }
                });
            }
            
            if (expenseChart.value) {
                const colors = ['#4fc3f7', '#ff9800', '#4caf50', '#ff5757', '#9c27b0', '#00bcd4'];
                const data = expenseCache.length > 0 ? expenseCache : [{ expense_type: '暂无数据', total: 1 }];
                expenseChartInstance = new Chart(expenseChart.value, {
                    type: 'pie',
                    data: {
                        labels: data.map(d => d.expense_type || '其他'),
                        datasets: [{
                            data: data.map(d => d.total),
                            backgroundColor: colors.slice(0, data.length)
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: {
                            legend: {
                                position: 'bottom',
                                labels: { color: textColor }
                            }
                        }
                    }
                });
            }
        };
        
        const loadData = async () => {
            overview.value = await api('/statistics/overview') || {};
            roi.value = await api('/statistics/annual-roi') || {};
            propertyIncome.value = await api('/statistics/property-income') || [];
            monthlyCache = await api('/statistics/monthly-income') || [];
            expenseCache = await api('/statistics/expense-types') || [];
            setTimeout(renderCharts, 100);
        };
        
        const handleThemeChange = () => {
            setTimeout(renderCharts, 50);
        };
        
        const exportData = (type) => {
            window.open(`${API_BASE}/exports/${type}`, '_blank');
        };
        
        onMounted(() => {
            loadData();
            window.addEventListener('theme-changed', handleThemeChange);
        });
        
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
        const isDarkMode = ref(false);
        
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
        
        const initTheme = () => {
            const saved = localStorage.getItem('theme');
            if (saved === 'dark' || (!saved && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
                isDarkMode.value = true;
                document.body.classList.add('dark');
            }
        };
        
        const toggleTheme = () => {
            isDarkMode.value = !isDarkMode.value;
            if (isDarkMode.value) {
                document.body.classList.add('dark');
                localStorage.setItem('theme', 'dark');
            } else {
                document.body.classList.remove('dark');
                localStorage.setItem('theme', 'light');
            }
            updateChartTheme();
        };
        
        const updateChartTheme = () => {
            window.dispatchEvent(new CustomEvent('theme-changed', { detail: { dark: isDarkMode.value } }));
        };
        
        onMounted(() => {
            initTheme();
            loadReminders();
            setInterval(loadReminders, 60000);
        });
        
        return { showReminders, reminders, reminderCount, currentPageTitle, isDarkMode, toggleTheme };
    }
};

const app = createApp(App);
app.use(router);
app.mount('#app');
