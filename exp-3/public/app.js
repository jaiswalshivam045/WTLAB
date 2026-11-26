// Mirror for public/ directory serving
const API_BASE = (window.location.protocol === 'http:' || window.location.protocol === 'https:') && window.location.port === '3001'
    ? window.location.origin
    : 'http://localhost:3001';

// Global application state
let state = {
    registrations: [],
    schema: { columns: [], alteredColumns: [] },
    activeTab: 'registrations',
    selectedCustomerId: null,
    deleteTargetCustomer: null,
    idCheckTimeout: null,
    isCurrentIdUnique: false,
    newIdCheckTimeout: null,
    modalNewIdCheckTimeout: null,
    tableViewMode: 'ALL'
};

// Document Ready Initialization
document.addEventListener('DOMContentLoaded', () => {
    initMinEventDates();
    checkServerHealth();
    loadAllData();
    onLayoutInputsChanged();
});

// Prevent past dates in event date pickers
function initMinEventDates() {
    const today = new Date().toISOString().split('T')[0];
    const eventDateInput = document.getElementById('event-date');
    const modDateInput = document.getElementById('mod-event-date');
    const modalDateInput = document.getElementById('modal-event-date');
    if (eventDateInput) {
        eventDateInput.min = today;
        eventDateInput.value = today;
    }
    if (modDateInput) modDateInput.min = today;
    if (modalDateInput) modalDateInput.min = today;
}

// Check Backend Server Health
async function checkServerHealth() {
    const badge = document.getElementById('server-status-badge');
    try {
        const res = await fetch(`${API_BASE}/api/registrations`, { method: 'GET' });
        if (res.ok) {
            badge.textContent = `🟢 Connected: Backend (${API_BASE.replace('http://', '')})`;
            badge.style.background = '#ecfdf5';
            badge.style.color = '#065f46';
            badge.style.borderColor = '#a7f3d0';
        } else {
            throw new Error('Non-200');
        }
    } catch (_) {
        badge.textContent = '🔴 Backend Offline (Run: node server.js)';
        badge.style.background = '#fef2f2';
        badge.style.color = '#991b1b';
        badge.style.borderColor = '#fecaca';
    }
}

// TAB NAVIGATION
function switchTab(tabName) {
    state.activeTab = tabName;
    document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
    const activeBtn = document.getElementById(`tab-btn-${tabName}`);
    if (activeBtn) activeBtn.classList.add('active');

    document.querySelectorAll('.tab-view').forEach(view => view.classList.remove('active'));
    const activeView = document.getElementById(`tab-view-${tabName}`);
    if (activeView) activeView.classList.add('active');

    if (tabName === 'modify') {
        populateModifyDropdown();
    } else if (tabName === 'alter') {
        renderAlteredColumnsList();
    }
}

// DATA FETCHING & SYNCHRONIZATION
async function loadAllData() {
    try {
        const schemaRes = await fetch(`${API_BASE}/api/schema`);
        if (schemaRes.ok) {
            state.schema = await schemaRes.json();
        }

        const regRes = await fetch(`${API_BASE}/api/registrations`);
        if (regRes.ok) {
            state.registrations = await regRes.json();
            renderRegistrationsTable(state.registrations);
            updateSummaryStats();
            populateModifyDropdown();
            renderDynamicFormFields();
            renderAlteredColumnsList();
            renderModalSchemaAlteredList();
            renderUpdatedRegistrationsTable();
        }
    } catch (err) {
        console.error('Failed to load data from backend:', err);
        showToast('Cannot connect to backend server. Make sure node server.js is running.', 'error');
    }
}

function updateSummaryStats() {
    const total = state.registrations.length;
    const approved = state.registrations.filter(r => r.remarks === 'Approved').length;
    const pending = state.registrations.filter(r => r.remarks === 'Pending').length;
    const altered = (state.schema.alteredColumns || []).length;
    const updated = state.registrations.filter(r => Boolean(r.updatedAt)).length;

    document.getElementById('chip-total').textContent = total;
    document.getElementById('chip-approved').textContent = approved;
    document.getElementById('chip-pending').textContent = pending;
    document.getElementById('chip-altered').textContent = altered;
    
    const chipUp = document.getElementById('chip-updated-count');
    if (chipUp) chipUp.textContent = updated;
    const pillAll = document.getElementById('count-pill-all');
    if (pillAll) pillAll.textContent = total;
    const pillUp = document.getElementById('count-pill-updated');
    if (pillUp) pillUp.textContent = updated;
}

// REAL-TIME UNIQUE CUSTOMER ID VALIDATION
function onCustomerIdInput(val) {
    const badge = document.getElementById('id-status-badge');
    const feedback = document.getElementById('id-feedback');
    const submitBtn = document.getElementById('btn-submit-registration');
    const cleanVal = (val || '').trim();

    if (!cleanVal) {
        badge.className = 'id-status-badge neutral';
        badge.textContent = 'Enter ID';
        feedback.className = 'id-feedback';
        feedback.textContent = 'Each customer must have an exclusive, unique identifier.';
        state.isCurrentIdUnique = false;
        return;
    }

    badge.className = 'id-status-badge checking';
    badge.textContent = '⏳ Checking...';
    feedback.className = 'id-feedback';
    feedback.textContent = 'Verifying uniqueness against customer records...';

    clearTimeout(state.idCheckTimeout);
    state.idCheckTimeout = setTimeout(async () => {
        try {
            const res = await fetch(`${API_BASE}/api/check-id/${encodeURIComponent(cleanVal)}`);
            const data = await res.json();

            if (data.isUnique) {
                badge.className = 'id-status-badge unique';
                badge.textContent = '✅ Unique & Available';
                feedback.className = 'id-feedback success';
                feedback.textContent = `✓ Customer ID '${cleanVal}' is unique and ready for registration.`;
                state.isCurrentIdUnique = true;
                if (submitBtn) submitBtn.disabled = false;
            } else {
                badge.className = 'id-status-badge duplicate';
                badge.textContent = '❌ Already Taken';
                feedback.className = 'id-feedback error';
                feedback.textContent = `⚠️ Customer ID '${cleanVal}' already belongs to an existing customer! Customer ID must be strictly unique.`;
                state.isCurrentIdUnique = false;
                if (submitBtn) submitBtn.disabled = true;
            }
        } catch (e) {
            badge.className = 'id-status-badge neutral';
            badge.textContent = 'Check Failed';
        }
    }, 200);
}

function generateNextCustomerId() {
    let maxNum = 1000;
    state.registrations.forEach(r => {
        const match = String(r.customerId || '').match(/(\d+)/);
        if (match) {
            const num = parseInt(match[1], 10);
            if (num > maxNum) maxNum = num;
        }
    });

    const nextId = `CUST-${maxNum + 1}`;
    const idInput = document.getElementById('cust-id');
    if (idInput) {
        idInput.value = nextId;
        onCustomerIdInput(nextId);
        showToast(`Auto-generated Unique ID: ${nextId}`, 'info');
    }
}

// REGISTER CUSTOMER (POST)
async function handleRegistrationSubmit(event) {
    event.preventDefault();

    const customerId = document.getElementById('cust-id').value.trim();
    const customerName = document.getElementById('cust-name').value.trim();
    const phoneNumber = document.getElementById('cust-phone').value.trim();
    const email = document.getElementById('cust-email').value.trim();
    const eventDate = document.getElementById('event-date').value;
    const hallDimension = document.querySelector('input[name="hall-dim"]:checked').value;
    const tablesCount = parseInt(document.getElementById('table-count').value, 10);
    const chairsCount = parseInt(document.getElementById('chair-count').value, 10);
    const remarks = document.getElementById('cust-remarks').value;

    if (!/^[0-9]{10}$/.test(phoneNumber)) {
        showToast('Phone number must be exactly 10 digits.', 'error');
        return;
    }

    const dynamicData = {};
    if (Array.isArray(state.schema.alteredColumns)) {
        state.schema.alteredColumns.forEach(col => {
            const field = document.getElementById(`dyn-field-${col.name}`);
            if (field) {
                dynamicData[col.name] = field.value;
            }
        });
    }

    const custAge = document.getElementById('cust-age') ? document.getElementById('cust-age').value.trim() : '';

    const payload = {
        customerId,
        customerName,
        phoneNumber,
        email,
        ...(custAge ? { age: parseInt(custAge, 10) } : {}),
        hallDimension,
        tablesCount,
        chairsCount,
        eventDate,
        remarks,
        ...dynamicData
    };

    const submitBtn = document.getElementById('btn-submit-registration');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Registering...';

    try {
        const res = await fetch(`${API_BASE}/api/registrations`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const data = await res.json();

        if (res.status === 409) {
            showToast(data.error || 'Duplicate Customer ID! Customer ID must be unique.', 'error');
            const badge = document.getElementById('id-status-badge');
            badge.className = 'id-status-badge duplicate';
            badge.textContent = '❌ Already Taken';
            return;
        }

        if (!res.ok) {
            showToast(data.error || 'Failed to register customer.', 'error');
            return;
        }

        showToast(`Customer ${customerId} (${customerName}) registered successfully!`, 'success');
        
        document.getElementById('registration-form').reset();
        initMinEventDates();
        const badge = document.getElementById('id-status-badge');
        badge.className = 'id-status-badge neutral';
        badge.textContent = 'Enter ID';
        document.getElementById('id-feedback').textContent = 'Each customer must have an exclusive, unique identifier.';

        await loadAllData();
        onLayoutInputsChanged();
    } catch (err) {
        showToast('Network error during registration.', 'error');
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = '➕ Add Customer (Unique ID Constraint)';
    }
}

// RENDER REGISTRATIONS TABLE
function renderRegistrationsTable(records) {
    const tableHeaderRow = document.getElementById('table-header-row');
    const tbody = document.getElementById('registrations-tbody');
    if (!tbody || !tableHeaderRow) return;

    let headerHtml = `
        <th>Customer ID</th>
        <th>Customer Name</th>
        <th>Phone Number</th>
        <th>Age</th>
        <th>Email</th>
        <th>Dimension</th>
        <th>Setup</th>
        <th>Event Date</th>
        <th>Status</th>
    `;

    const alteredCols = state.schema.alteredColumns || [];
    alteredCols.forEach(col => {
        headerHtml += `<th class="altered-col-header">🛠️ ${escapeHtml(col.label || col.name)}</th>`;
    });

    headerHtml += `<th style="text-align: center; min-width: 170px;">Actions (Update / Alter / Delete)</th>`;
    tableHeaderRow.innerHTML = headerHtml;

    if (!records || records.length === 0) {
        const totalCols = 10 + alteredCols.length;
        tbody.innerHTML = `
            <tr>
                <td colspan="${totalCols}" style="text-align: center; padding: 30px; color: #8c7662;">
                    No customer registrations found. Fill the form above to add a new registration!
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = records.map(r => {
        const statusClass = (r.remarks || 'pending').toLowerCase();
        
        let dynamicCells = '';
        alteredCols.forEach(col => {
            const val = r[col.name] !== undefined ? r[col.name] : (col.defaultValue || '—');
            dynamicCells += `<td class="altered-col-cell">${escapeHtml(String(val))}</td>`;
        });

        const ageBadge = (r.age !== undefined && r.age !== null && r.age !== '')
            ? `<span class="age-badge">🎂 ${escapeHtml(String(r.age))} yrs</span>`
            : `<span class="age-badge none">—</span>`;

        return `
            <tr id="row-${escapeHtml(r.customerId)}">
                <td><span class="id-badge">${escapeHtml(r.customerId)}</span></td>
                <td><b>${escapeHtml(r.customerName)}</b></td>
                <td><span class="phone-badge">📱 ${escapeHtml(r.phoneNumber)}</span></td>
                <td>${ageBadge}</td>
                <td>${escapeHtml(r.email || '—')}</td>
                <td><span style="font-weight: 600;">${escapeHtml(r.hallDimension)}</span></td>
                <td>${r.tablesCount}T × ${r.chairsCount}C (${r.tablesCount * r.chairsCount} seats)</td>
                <td>${escapeHtml(r.eventDate)}</td>
                <td><span class="status-tag ${statusClass}">${escapeHtml(r.remarks || 'Pending')}</span></td>
                ${dynamicCells}
                <td style="text-align: center;">
                    <div class="action-buttons-group">
                        <button type="button" class="btn-action edit" onclick="openEditModal('${escapeHtml(r.customerId)}')">
                            ✏️ Update
                        </button>
                        <button type="button" class="btn-action alter" onclick="openAlterModal('${escapeHtml(r.customerId)}')">
                            🛠️ Alter
                        </button>
                        <button type="button" class="btn-action delete" onclick="promptDeleteCustomer('${escapeHtml(r.customerId)}')">
                            🗑️ Delete
                        </button>
                        <button type="button" class="btn-action view" onclick="previewCustomerLayout('${escapeHtml(r.customerId)}')">
                            👁️ View
                        </button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

function setTableViewMode(mode) {
    state.tableViewMode = mode;
    const pillAll = document.getElementById('pill-view-all');
    const pillUp = document.getElementById('pill-view-updated');
    if (pillAll && pillUp) {
        pillAll.classList.toggle('active', mode === 'ALL');
        pillUp.classList.toggle('active', mode === 'UPDATED');
    }
    filterRegistrations(document.getElementById('search-input')?.value || '');
    
    // Smooth scroll to update section if clicking updated mode
    if (mode === 'UPDATED') {
        const upSection = document.getElementById('updated-list-section');
        if (upSection) upSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
}

function filterRegistrations(query) {
    const q = (query || '').trim().toLowerCase();
    const statusFilter = document.getElementById('status-filter').value;

    const filtered = state.registrations.filter(r => {
        const matchesQuery = !q || 
            String(r.customerId || '').toLowerCase().includes(q) ||
            String(r.customerName || '').toLowerCase().includes(q) ||
            String(r.phoneNumber || '').includes(q) ||
            String(r.email || '').toLowerCase().includes(q);

        const matchesMode = state.tableViewMode === 'ALL' || Boolean(r.updatedAt);
        const matchesStatus = statusFilter === 'ALL' || 
            (statusFilter === 'UPDATED' ? Boolean(r.updatedAt) : r.remarks === statusFilter);

        return matchesQuery && matchesMode && matchesStatus;
    });

    renderRegistrationsTable(filtered);
}

// FORMAT TIMESTAMP HELPER
function formatTimestamp(isoString) {
    if (!isoString) return '—';
    try {
        const d = new Date(isoString);
        if (isNaN(d.getTime())) return isoString;
        return d.toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    } catch (_) {
        return isoString;
    }
}

// RENDER UPDATED REGISTRATIONS TABLE (WHOSE I UPDATE)
function renderUpdatedRegistrationsTable(records) {
    const tbody1 = document.getElementById('updated-registrations-tbody');
    const tbody2 = document.getElementById('tab2-updated-tbody');
    if (!tbody1 && !tbody2) return;

    const source = records || state.registrations;
    const updatedList = source.filter(r => Boolean(r.updatedAt));

    if (updatedList.length === 0) {
        const emptyHtml = `
            <tr>
                <td colspan="11" style="text-align: center; padding: 28px; color: #8c7662;">
                    No customer records have been updated yet. Click <b>✏️ Update</b> or <b>🛠️ Alter</b> on any customer above to modify their details!
                </td>
            </tr>
        `;
        if (tbody1) tbody1.innerHTML = emptyHtml;
        if (tbody2) tbody2.innerHTML = emptyHtml;
        return;
    }

    const rowsHtml = updatedList.map(r => {
        const statusClass = (r.remarks || 'pending').toLowerCase();
        const ageBadge = (r.age !== undefined && r.age !== null && r.age !== '')
            ? `<span class="age-badge">🎂 ${escapeHtml(String(r.age))} yrs</span>`
            : `<span class="age-badge none">—</span>`;

        const timeBadge = `<span class="updated-time-badge">🕒 ${escapeHtml(formatTimestamp(r.updatedAt))}</span>`;

        return `
            <tr id="up-row-${escapeHtml(r.customerId)}">
                <td><span class="id-badge">${escapeHtml(r.customerId)}</span></td>
                <td><b>${escapeHtml(r.customerName)}</b></td>
                <td><span class="phone-badge">📱 ${escapeHtml(r.phoneNumber)}</span></td>
                <td>${ageBadge}</td>
                <td>${escapeHtml(r.email || '—')}</td>
                <td><span style="font-weight: 600;">${escapeHtml(r.hallDimension)}</span></td>
                <td>${r.tablesCount}T × ${r.chairsCount}C (${r.tablesCount * r.chairsCount} seats)</td>
                <td>${escapeHtml(r.eventDate)}</td>
                <td><span class="status-tag ${statusClass}">${escapeHtml(r.remarks || 'Pending')}</span></td>
                <td>${timeBadge}</td>
                <td style="text-align: center;">
                    <div class="action-buttons-group">
                        <button type="button" class="btn-action edit" onclick="openEditModal('${escapeHtml(r.customerId)}')">
                            ✏️ Update
                        </button>
                        <button type="button" class="btn-action alter" onclick="openAlterModal('${escapeHtml(r.customerId)}')">
                            🛠️ Alter
                        </button>
                        <button type="button" class="btn-action delete" onclick="promptDeleteCustomer('${escapeHtml(r.customerId)}')">
                            🗑️ Delete
                        </button>
                        <button type="button" class="btn-action view" onclick="previewCustomerLayout('${escapeHtml(r.customerId)}')">
                            👁️ View
                        </button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');

    if (tbody1) tbody1.innerHTML = rowsHtml;
    if (tbody2) tbody2.innerHTML = rowsHtml;
}

function filterUpdatedTable(query) {
    const q = (query || '').trim().toLowerCase();
    const filtered = state.registrations.filter(r => {
        if (!r.updatedAt) return false;
        return !q || 
            String(r.customerId || '').toLowerCase().includes(q) ||
            String(r.customerName || '').toLowerCase().includes(q) ||
            String(r.phoneNumber || '').includes(q) ||
            String(r.email || '').toLowerCase().includes(q);
    });
    renderUpdatedRegistrationsTable(filtered);
}

function previewCustomerLayout(customerId) {
    const customer = state.registrations.find(r => r.customerId === customerId);
    if (!customer) return;

    const radio = document.querySelector(`input[name="hall-dim"][value="${customer.hallDimension}"]`);
    if (radio) radio.checked = true;

    document.getElementById('table-count').value = customer.tablesCount;
    document.getElementById('chair-count').value = customer.chairsCount;

    document.getElementById('active-layout-badge').textContent = `👤 ${customer.customerId} (${customer.customerName})`;

    onLayoutInputsChanged();
    showToast(`Loaded layout for Customer ${customer.customerId}`, 'info');

    const simCard = document.querySelector('.simulator-card');
    if (simCard) simCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

// INTERACTIVE DINING LAYOUT SIMULATOR
function onLayoutInputsChanged() {
    const dimRadio = document.querySelector('input[name="hall-dim"]:checked');
    if (!dimRadio) return;
    const dim = dimRadio.value;
    const [dimW, dimH] = dim.split('x').map(Number);
    const tablesCount = parseInt(document.getElementById('table-count').value, 10) || 4;
    const chairsCount = parseInt(document.getElementById('chair-count').value, 10) || 5;

    document.getElementById('stat-hall-size').textContent = `${dimW}m × ${dimH}m`;
    document.getElementById('stat-total-area').textContent = `${dimW * dimH} m²`;
    document.getElementById('stat-total-tables').textContent = `${tablesCount} Tables`;
    document.getElementById('stat-total-capacity').textContent = `${tablesCount * chairsCount} Guests`;

    const canvas = document.getElementById('hall-canvas');
    if (!canvas) return;

    const baseWidth = 320;
    const canvasWidth = baseWidth;
    const canvasHeight = Math.round((dimH / dimW) * baseWidth);
    canvas.style.width = `${canvasWidth}px`;
    canvas.style.height = `${canvasHeight}px`;

    const area = dimW * dimH;
    const maxSafeTables = Math.floor(area / 14);
    const warningBox = document.getElementById('warning-box');
    if (tablesCount > maxSafeTables) {
        warningBox.classList.add('visible');
        warningBox.textContent = `⚠️ Density Warning: ${tablesCount} tables in ${area}m² exceeds comfortable circulation limits (Recommended max: ${maxSafeTables} tables).`;
    } else {
        warningBox.classList.remove('visible');
    }

    canvas.querySelectorAll('.sim-table-wrapper').forEach(el => el.remove());

    const cols = tablesCount <= 2 ? tablesCount : (tablesCount <= 6 ? 3 : 4);
    const rows = Math.ceil(tablesCount / cols);

    const cellW = canvasWidth / (cols + 1);
    const cellH = (canvasHeight - 30) / (rows + 1);

    for (let i = 0; i < tablesCount; i++) {
        const row = Math.floor(i / cols) + 1;
        const col = (i % cols) + 1;

        const posX = col * cellW;
        const posY = row * cellH;

        const wrapper = document.createElement('div');
        wrapper.className = 'sim-table-wrapper';
        wrapper.style.left = `${posX}px`;
        wrapper.style.top = `${posY}px`;
        wrapper.style.transform = 'translate(-50%, -50%)';

        const table = document.createElement('div');
        table.className = 'sim-table';
        table.textContent = `T${i + 1}`;
        wrapper.appendChild(table);

        const radius = 28;
        for (let c = 0; c < chairsCount; c++) {
            const angle = (c * (360 / chairsCount)) * (Math.PI / 180);
            const chairX = Math.round(Math.cos(angle) * radius);
            const chairY = Math.round(Math.sin(angle) * radius);

            const chair = document.createElement('div');
            chair.className = 'sim-chair';
            chair.style.transform = `translate(${chairX}px, ${chairY}px)`;
            wrapper.appendChild(chair);
        }

        canvas.appendChild(wrapper);
    }
}

// TAB 2: MODIFY & UPDATE HUB LOGIC
function populateModifyDropdown() {
    const select = document.getElementById('modify-select-id');
    if (!select) return;

    select.innerHTML = '<option value="">-- Choose a Registered Customer --</option>';
    state.registrations.forEach(r => {
        const opt = document.createElement('option');
        opt.value = r.customerId;
        opt.textContent = `${r.customerId} - ${r.customerName} (${r.eventDate})`;
        select.appendChild(opt);
    });

    if (state.selectedCustomerId) {
        select.value = state.selectedCustomerId;
    }
}

async function loadCustomerDirect(id) {
    if (!id || !id.trim()) {
        showToast('Please enter a Customer ID to look up.', 'warning');
        return;
    }
    await loadCustomerIntoModifyForm(id.trim());
}

async function loadCustomerIntoModifyForm(customerId) {
    if (!customerId) {
        resetModifyForm();
        return;
    }

    let record = state.registrations.find(
        r => r.customerId.toLowerCase() === customerId.toLowerCase()
    );

    if (!record) {
        try {
            const res = await fetch(`${API_BASE}/api/registrations/${encodeURIComponent(customerId)}`);
            if (res.ok) {
                record = await res.json();
            }
        } catch (_) {}
    }

    if (!record) {
        showToast(`Customer ID '${customerId}' not found.`, 'error');
        resetModifyForm();
        return;
    }

    state.selectedCustomerId = record.customerId;

    document.getElementById('mod-cust-id').value = record.customerId;
    const isFromExp2 = record.isFromExp2 || !state.registrations.some(r => r.customerId === record.customerId);
    document.getElementById('mod-id-badge').textContent = isFromExp2
        ? `From Exp-2: ${record.customerId} (Ready to Update in Exp-3)`
        : `Selected: ${record.customerId} (Updated in Exp-3)`;
    document.getElementById('mod-id-badge').style.background = isFromExp2 ? '#eff6ff' : '#dcfce7';
    document.getElementById('mod-id-badge').style.color = isFromExp2 ? '#1e40af' : '#166534';

    document.getElementById('mod-new-id').value = '';
    document.getElementById('mod-cust-name').value = record.customerName || '';
    document.getElementById('mod-cust-phone').value = record.phoneNumber || '';
    if (document.getElementById('mod-cust-age')) {
        document.getElementById('mod-cust-age').value = (record.age !== undefined && record.age !== null) ? record.age : '';
    }
    document.getElementById('mod-cust-email').value = record.email || '';
    document.getElementById('mod-hall-dim').value = record.hallDimension || '15x10';
    document.getElementById('mod-event-date').value = record.eventDate || '';
    document.getElementById('mod-tables-count').value = record.tablesCount || 4;
    document.getElementById('mod-chairs-count').value = record.chairsCount || 5;
    document.getElementById('mod-remarks').value = record.remarks || 'Pending';

    renderModifyDynamicFields(record);
    updateSqlUpdatePreview();

    document.getElementById('btn-save-modify').disabled = false;
    showToast(`Loaded details for Customer ${record.customerId}`, 'info');
}

function resetModifyForm() {
    state.selectedCustomerId = null;
    const form = document.getElementById('modify-form');
    if (form) form.reset();
    document.getElementById('mod-cust-id').value = '';
    if (document.getElementById('mod-cust-age')) {
        document.getElementById('mod-cust-age').value = '';
    }
    document.getElementById('mod-id-badge').textContent = 'No Record Selected';
    document.getElementById('mod-id-badge').style.background = '#e2e8f0';
    document.getElementById('mod-id-badge').style.color = '#475569';
    document.getElementById('btn-save-modify').disabled = true;
    document.getElementById('sql-update-preview').textContent = `UPDATE registrations SET ... WHERE customer_id = '...';`;
    document.getElementById('modify-dynamic-fields').style.display = 'none';
}

function updateSqlUpdatePreview() {
    const id = document.getElementById('mod-cust-id').value;
    const phone = document.getElementById('mod-cust-phone').value;
    const name = document.getElementById('mod-cust-name').value;
    const remarks = document.getElementById('mod-remarks').value;
    const ageEl = document.getElementById('mod-cust-age');
    const age = (ageEl && ageEl.value.trim() !== '') ? ageEl.value.trim() : '';

    if (!id) {
        document.getElementById('sql-update-preview').textContent = `UPDATE registrations SET ... WHERE customer_id = '...';`;
        return;
    }

    const ageSql = age ? `, age = ${age}` : '';
    const sql = `UPDATE registrations SET phoneNumber = '${phone}', customerName = '${name}'${ageSql}, remarks = '${remarks}' WHERE customerId = '${id}';`;
    document.getElementById('sql-update-preview').textContent = sql;
}

function checkNewIdUniqueness(newId) {
    const feedback = document.getElementById('new-id-feedback');
    const clean = (newId || '').trim();
    if (!clean) {
        feedback.textContent = 'Checks uniqueness against all other records before renaming.';
        feedback.style.color = 'var(--text-muted)';
        return;
    }

    clearTimeout(state.newIdCheckTimeout);
    state.newIdCheckTimeout = setTimeout(async () => {
        try {
            const currentId = document.getElementById('mod-cust-id').value;
            const res = await fetch(`${API_BASE}/api/check-id/${encodeURIComponent(clean)}?exclude=${encodeURIComponent(currentId)}`);
            const data = await res.json();
            if (data.isUnique) {
                feedback.textContent = `✓ New ID '${clean}' is available. Customer ID will be safely altered.`;
                feedback.style.color = '#15803d';
            } else {
                feedback.textContent = `⚠️ Cannot rename: Customer ID '${clean}' is already in use by another customer!`;
                feedback.style.color = '#dc2626';
            }
        } catch (_) {}
    }, 200);
}

async function handleModifySubmit(event) {
    event.preventDefault();

    const currentId = document.getElementById('mod-cust-id').value;
    if (!currentId) {
        showToast('Please select a customer first.', 'warning');
        return;
    }

    const newCustomerId = document.getElementById('mod-new-id').value.trim();
    const customerName = document.getElementById('mod-cust-name').value.trim();
    const phoneNumber = document.getElementById('mod-cust-phone').value.trim();
    const email = document.getElementById('mod-cust-email').value.trim();
    const hallDimension = document.getElementById('mod-hall-dim').value;
    const eventDate = document.getElementById('mod-event-date').value;
    const tablesCount = parseInt(document.getElementById('mod-tables-count').value, 10);
    const chairsCount = parseInt(document.getElementById('mod-chairs-count').value, 10);
    const remarks = document.getElementById('mod-remarks').value;

    if (!/^[0-9]{10}$/.test(phoneNumber)) {
        showToast('Updated phone number must be exactly 10 digits.', 'error');
        return;
    }

    const dynamicUpdates = {};
    (state.schema.alteredColumns || []).forEach(col => {
        const input = document.getElementById(`mod-dyn-${col.name}`);
        if (input) dynamicUpdates[col.name] = input.value;
    });

    const customerAge = document.getElementById('mod-cust-age') ? document.getElementById('mod-cust-age').value.trim() : '';

    const payload = {
        customerName,
        phoneNumber,
        email,
        hallDimension,
        eventDate,
        tablesCount,
        chairsCount,
        remarks,
        age: customerAge ? parseInt(customerAge, 10) : null,
        ...dynamicUpdates
    };

    if (newCustomerId) {
        payload.newCustomerId = newCustomerId;
    }

    const saveBtn = document.getElementById('btn-save-modify');
    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving Changes...';

    try {
        const res = await fetch(`${API_BASE}/api/registrations/${encodeURIComponent(currentId)}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const data = await res.json();

        if (!res.ok) {
            showToast(data.error || 'Failed to update registration.', 'error');
            return;
        }

        const effectiveId = newCustomerId || currentId;
        showToast(`Registration for ${effectiveId} updated successfully!`, 'success');

        const modNameInput = document.getElementById('mod-cust-name');
        const updatedCustomerData = {
            customerId: effectiveId,
            customerName: (modNameInput ? modNameInput.value : '') || effectiveId,
            tablesCount: parseInt(document.getElementById('mod-tables') ? document.getElementById('mod-tables').value : 0, 10),
            chairsCount: parseInt(document.getElementById('mod-chairs') ? document.getElementById('mod-chairs').value : 0, 10),
            eventDate: document.getElementById('mod-event-date') ? document.getElementById('mod-event-date').value : '',
            remarks: document.getElementById('mod-remarks') ? document.getElementById('mod-remarks').value : 'Confirmed',
            updatedAt: new Date().toISOString()
        };

        try {
            localStorage.setItem('exp3_last_updated_customer', JSON.stringify(updatedCustomerData));
            localStorage.setItem('exp3_update_signal', String(Date.now()));
            const bc = new BroadcastChannel('exp3_channel');
            bc.postMessage({ type: 'CUSTOMER_UPDATED', customer: updatedCustomerData });
            bc.close();
        } catch (e) {}

        if (typeof window.recordSuccessfulCustomerUpdate === 'function') {
            window.recordSuccessfulCustomerUpdate(updatedCustomerData);
        }

        await loadAllData();
        loadCustomerIntoModifyForm(effectiveId);
    } catch (err) {
        showToast('Network error while saving modifications.', 'error');
    } finally {
        saveBtn.disabled = false;
        saveBtn.textContent = '💾 Save Updated Details';
    }
}

function renderModifyDynamicFields(record) {
    const container = document.getElementById('modify-dynamic-fields');
    const content = document.getElementById('modify-dynamic-content');
    const cols = state.schema.alteredColumns || [];

    if (cols.length === 0) {
        container.style.display = 'none';
        content.innerHTML = '';
        return;
    }

    container.style.display = 'block';
    content.innerHTML = cols.map(col => {
        const currentVal = record[col.name] !== undefined ? record[col.name] : (col.defaultValue || '');
        return `
            <div class="form-group">
                <label for="mod-dyn-${col.name}">${escapeHtml(col.label || col.name)} (${escapeHtml(col.type)}):</label>
                <input type="text" id="mod-dyn-${col.name}" value="${escapeHtml(String(currentVal))}">
            </div>
        `;
    }).join('');
}

function renderDynamicFormFields() {
    const container = document.getElementById('dynamic-form-fields');
    const content = document.getElementById('dynamic-fields-content');
    const cols = state.schema.alteredColumns || [];

    if (cols.length === 0) {
        container.style.display = 'none';
        content.innerHTML = '';
        return;
    }

    container.style.display = 'block';
    content.innerHTML = cols.map(col => {
        return `
            <div class="form-group">
                <label for="dyn-field-${col.name}">${escapeHtml(col.label || col.name)}: <small style="color: #a76a3d;">(${escapeHtml(col.type)})</small></label>
                <input type="text" id="dyn-field-${col.name}" value="${escapeHtml(col.defaultValue || '')}" placeholder="Default: ${escapeHtml(col.defaultValue || 'None')}">
            </div>
        `;
    }).join('');
}

// MODAL 1: EDIT
function openEditModal(customerId) {
    const record = state.registrations.find(r => r.customerId === customerId);
    if (!record) return;

    document.getElementById('modal-edit-id').textContent = record.customerId;
    document.getElementById('modal-cust-id').value = record.customerId;
    document.getElementById('modal-cust-phone').value = record.phoneNumber || '';
    if (document.getElementById('modal-cust-age')) {
        document.getElementById('modal-cust-age').value = (record.age !== undefined && record.age !== null) ? record.age : '';
    }
    document.getElementById('modal-cust-name').value = record.customerName || '';
    document.getElementById('modal-cust-email').value = record.email || '';
    document.getElementById('modal-event-date').value = record.eventDate || '';
    document.getElementById('modal-hall-dim').value = record.hallDimension || '15x10';
    document.getElementById('modal-remarks').value = record.remarks || 'Pending';
    document.getElementById('modal-tables-count').value = record.tablesCount || 4;
    document.getElementById('modal-chairs-count').value = record.chairsCount || 5;

    const dynContainer = document.getElementById('modal-dynamic-fields-container');
    const cols = state.schema.alteredColumns || [];
    if (cols.length > 0) {
        dynContainer.innerHTML = `
            <div style="margin-top: 10px; padding-top: 10px; border-top: 1px dashed #e2d6c6;">
                <label style="color: #a76a3d; margin-bottom: 8px;">Altered Table Attributes:</label>
                ${cols.map(c => `
                    <div class="form-group" style="margin-bottom: 8px;">
                        <label>${escapeHtml(c.label || c.name)}:</label>
                        <input type="text" id="modal-dyn-${c.name}" value="${escapeHtml(String(record[c.name] !== undefined ? record[c.name] : (c.defaultValue || '')))}">
                    </div>
                `).join('')}
            </div>
        `;
    } else {
        dynContainer.innerHTML = '';
    }

    document.getElementById('edit-modal').style.display = 'flex';
}

function closeEditModal() {
    document.getElementById('edit-modal').style.display = 'none';
}

async function handleModalEditSubmit(event) {
    event.preventDefault();

    const customerId = document.getElementById('modal-cust-id').value;
    const phoneNumber = document.getElementById('modal-cust-phone').value.trim();
    const customerName = document.getElementById('modal-cust-name').value.trim();
    const email = document.getElementById('modal-cust-email').value.trim();
    const eventDate = document.getElementById('modal-event-date').value;
    const hallDimension = document.getElementById('modal-hall-dim').value;
    const remarks = document.getElementById('modal-remarks').value;
    const tablesCount = parseInt(document.getElementById('modal-tables-count').value, 10);
    const chairsCount = parseInt(document.getElementById('modal-chairs-count').value, 10);

    if (!/^[0-9]{10}$/.test(phoneNumber)) {
        showToast('Phone number must be exactly 10 digits.', 'error');
        return;
    }

    const dynamicUpdates = {};
    (state.schema.alteredColumns || []).forEach(c => {
        const input = document.getElementById(`modal-dyn-${c.name}`);
        if (input) dynamicUpdates[c.name] = input.value;
    });

    const modalAge = document.getElementById('modal-cust-age') ? document.getElementById('modal-cust-age').value.trim() : '';

    const payload = {
        phoneNumber,
        customerName,
        email,
        age: modalAge ? parseInt(modalAge, 10) : null,
        eventDate,
        hallDimension,
        remarks,
        tablesCount,
        chairsCount,
        ...dynamicUpdates
    };

    try {
        const res = await fetch(`${API_BASE}/api/registrations/${encodeURIComponent(customerId)}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const data = await res.json();
        if (!res.ok) {
            showToast(data.error || 'Failed to update record.', 'error');
            return;
        }

        showToast(`Customer ${customerId} modified successfully.`, 'success');

        const modalNameInput = document.getElementById('modal-cust-name');
        const modalUpdatedCustomer = {
            customerId: customerId,
            customerName: (modalNameInput ? modalNameInput.value : '') || customerId,
            tablesCount,
            chairsCount,
            remarks,
            eventDate,
            hallDimension,
            updatedAt: new Date().toISOString()
        };

        try {
            localStorage.setItem('exp3_last_updated_customer', JSON.stringify(modalUpdatedCustomer));
            localStorage.setItem('exp3_update_signal', String(Date.now()));
            const bc = new BroadcastChannel('exp3_channel');
            bc.postMessage({ type: 'CUSTOMER_UPDATED', customer: modalUpdatedCustomer });
            bc.close();
        } catch (e) {}

        if (typeof window.recordSuccessfulCustomerUpdate === 'function') {
            window.recordSuccessfulCustomerUpdate(modalUpdatedCustomer);
        }
        closeEditModal();
        await loadAllData();
    } catch (e) {
        showToast('Network error while updating customer.', 'error');
    }
}

// MODAL 2: DELETE
function promptDeleteCustomer(customerId) {
    const record = state.registrations.find(r => r.customerId === customerId);
    if (!record) return;

    state.deleteTargetCustomer = record;
    document.getElementById('delete-modal-id').textContent = record.customerId;
    document.getElementById('delete-modal-name').textContent = record.customerName;
    document.getElementById('delete-modal').style.display = 'flex';
}

function closeDeleteModal() {
    state.deleteTargetCustomer = null;
    document.getElementById('delete-modal').style.display = 'none';
}

async function confirmDeleteCustomer() {
    if (!state.deleteTargetCustomer) return;
    const targetId = state.deleteTargetCustomer.customerId;

    const btn = document.getElementById('btn-confirm-delete');
    btn.disabled = true;
    btn.textContent = 'Deleting...';

    try {
        const res = await fetch(`${API_BASE}/api/registrations/${encodeURIComponent(targetId)}`, {
            method: 'DELETE'
        });

        const data = await res.json();

        if (!res.ok) {
            showToast(data.error || 'Failed to delete record.', 'error');
            return;
        }

        showToast(`Registration for ${targetId} permanently deleted.`, 'success');
        closeDeleteModal();
        await loadAllData();
    } catch (e) {
        showToast('Network error during deletion.', 'error');
    } finally {
        btn.disabled = false;
        btn.textContent = '🗑️ Permanently Delete Record';
    }
}

// ==========================================
// MODAL 3: ALTER REGISTRATION & ATTRIBUTES
// ==========================================
function openAlterModal(customerId) {
    const record = state.registrations.find(r => r.customerId === customerId);
    if (!record) return;

    document.getElementById('modal-alter-id').textContent = record.customerId;
    document.getElementById('modal-alter-current-id').value = record.customerId;
    document.getElementById('modal-alter-new-id').value = '';
    const feedback = document.getElementById('modal-alter-new-id-feedback');
    if (feedback) {
        feedback.textContent = 'Checks uniqueness against all database records before renaming.';
        feedback.style.color = 'var(--text-muted)';
    }

    document.getElementById('modal-alter-name').value = record.customerName || '';
    document.getElementById('modal-alter-phone').value = record.phoneNumber || '';
    document.getElementById('modal-alter-status').value = record.remarks || 'Pending';
    document.getElementById('modal-alter-dim').value = record.hallDimension || '15x10';
    if (document.getElementById('modal-alter-age')) {
        document.getElementById('modal-alter-age').value = (record.age !== undefined && record.age !== null) ? record.age : '';
    }

    // Dynamic Altered Fields
    const dynContainer = document.getElementById('modal-alter-dynamic-fields-container');
    const cols = state.schema.alteredColumns || [];
    if (cols.length > 0) {
        dynContainer.innerHTML = `
            <div style="margin-top: 10px; padding-top: 10px; border-top: 1px dashed #e2d6c6;">
                <label style="color: #7e22ce; font-weight: 700; margin-bottom: 8px; display: block; font-size: 12px;">🛠️ Custom Altered Attributes:</label>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
                    ${cols.map(c => `
                        <div class="form-group" style="margin-bottom: 4px;">
                            <label style="font-size: 11px;">${escapeHtml(c.label || c.name)}:</label>
                            <input type="text" id="modal-alter-dyn-${c.name}" oninput="updateModalAlterSqlPreview()" value="${escapeHtml(String(record[c.name] !== undefined ? record[c.name] : (c.defaultValue || '')))}">
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    } else {
        dynContainer.innerHTML = `
            <div style="margin-top: 6px; font-size: 11px; color: #8c7662; font-style: italic;">
                No custom schema columns added yet. Add one below using Quick ALTER TABLE!
            </div>
        `;
    }

    // Quick add inputs reset
    document.getElementById('quick-alter-col-name').value = '';
    document.getElementById('quick-alter-col-label').value = '';
    document.getElementById('quick-alter-col-default').value = '';

    updateModalAlterSqlPreview();
    document.getElementById('alter-modal').style.display = 'flex';
}

function closeAlterModal() {
    document.getElementById('alter-modal').style.display = 'none';
}

function checkModalNewIdUniqueness(newId) {
    const feedback = document.getElementById('modal-alter-new-id-feedback');
    const clean = (newId || '').trim();
    const currentId = document.getElementById('modal-alter-current-id').value;

    updateModalAlterSqlPreview();

    if (!clean) {
        feedback.textContent = 'Checks uniqueness against all database records before renaming.';
        feedback.style.color = 'var(--text-muted)';
        return;
    }

    if (clean.toLowerCase() === currentId.toLowerCase()) {
        feedback.textContent = 'Same as current Customer ID. No rename will occur.';
        feedback.style.color = 'var(--text-muted)';
        return;
    }

    clearTimeout(state.modalNewIdCheckTimeout);
    state.modalNewIdCheckTimeout = setTimeout(async () => {
        try {
            const res = await fetch(`${API_BASE}/api/check-id/${encodeURIComponent(clean)}?exclude=${encodeURIComponent(currentId)}`);
            const data = await res.json();
            if (data.isUnique) {
                feedback.textContent = `✓ New ID '${clean}' is available. Customer ID will be safely altered.`;
                feedback.style.color = '#15803d';
            } else {
                feedback.textContent = `⚠️ Cannot rename: Customer ID '${clean}' is already assigned to another customer!`;
                feedback.style.color = '#b91c1c';
            }
        } catch (_) {}
    }, 200);
}

function adjustAlterModalAge(delta) {
    const ageInput = document.getElementById('modal-alter-age');
    if (!ageInput) return;
    let curr = parseInt(ageInput.value, 10);
    if (isNaN(curr)) {
        curr = delta > 0 ? 18 : 25;
    } else {
        curr = Math.max(1, Math.min(120, curr + delta));
    }
    ageInput.value = curr;
    updateModalAlterSqlPreview();
}

function fillQuickAlter(name, label, defVal) {
    document.getElementById('quick-alter-col-name').value = name;
    document.getElementById('quick-alter-col-label').value = label;
    document.getElementById('quick-alter-col-default').value = defVal;
}

async function executeQuickAddColumnFromModal() {
    const name = document.getElementById('quick-alter-col-name').value.trim();
    const label = document.getElementById('quick-alter-col-label').value.trim();
    const defVal = document.getElementById('quick-alter-col-default').value.trim() || 'Standard';

    if (!name) {
        showToast('Please provide a column identifier.', 'error');
        return;
    }

    const payload = {
        action: 'ADD_COLUMN',
        columnName: name,
        columnLabel: label || name,
        columnType: 'VARCHAR(100)',
        defaultValue: defVal
    };

    try {
        const res = await fetch(`${API_BASE}/api/schema/alter`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!res.ok) {
            showToast(data.error || 'Failed to alter schema.', 'error');
            return;
        }

        showToast(`Schema Altered: Added column '${name}'!`, 'success');
        appendTerminalOutput(`\n[ALTER TABLE ADD COLUMN]`);
        appendTerminalOutput(`SQL: ${data.sql}`);
        appendTerminalOutput(`STATUS: Success.\n`);

        const currentId = document.getElementById('modal-alter-current-id').value;
        await loadAllData();
        if (currentId) {
            openAlterModal(currentId);
        }
    } catch (e) {
        showToast('Network error during quick ALTER TABLE ADD.', 'error');
    }
}

function updateModalAlterSqlPreview() {
    const currentId = document.getElementById('modal-alter-current-id')?.value;
    const newId = document.getElementById('modal-alter-new-id')?.value.trim();
    const name = document.getElementById('modal-alter-name')?.value.trim();
    const phone = document.getElementById('modal-alter-phone')?.value.trim();
    const status = document.getElementById('modal-alter-status')?.value;
    const dim = document.getElementById('modal-alter-dim')?.value;
    const ageEl = document.getElementById('modal-alter-age');
    const age = (ageEl && ageEl.value.trim() !== '') ? ageEl.value.trim() : null;
    const previewEl = document.getElementById('modal-alter-sql-preview');
    if (!previewEl || !currentId) return;

    let parts = [];
    if (newId && newId.toLowerCase() !== currentId.toLowerCase()) {
        parts.push(`customerId = '${newId}'`);
    }
    if (name) parts.push(`customerName = '${name}'`);
    if (phone) parts.push(`phoneNumber = '${phone}'`);
    if (status) parts.push(`remarks = '${status}'`);
    if (dim) parts.push(`hallDimension = '${dim}'`);
    if (age) parts.push(`age = ${age}`);

    (state.schema.alteredColumns || []).forEach(c => {
        const dynVal = document.getElementById(`modal-alter-dyn-${c.name}`)?.value;
        if (dynVal !== undefined) {
            parts.push(`${c.name} = '${dynVal}'`);
        }
    });

    if (parts.length === 0) {
        previewEl.textContent = `-- No alterations pending for customer '${currentId}'`;
    } else {
        previewEl.textContent = `UPDATE registrations SET ${parts.join(', ')} WHERE customerId = '${currentId}';`;
    }
}

async function handleModalAlterSubmit(event) {
    event.preventDefault();

    const currentId = document.getElementById('modal-alter-current-id').value;
    const newId = document.getElementById('modal-alter-new-id').value.trim();
    const customerName = document.getElementById('modal-alter-name').value.trim();
    const phoneNumber = document.getElementById('modal-alter-phone').value.trim();
    const remarks = document.getElementById('modal-alter-status').value;
    const hallDimension = document.getElementById('modal-alter-dim').value;
    const ageVal = document.getElementById('modal-alter-age')?.value.trim();

    if (!/^[0-9]{10}$/.test(phoneNumber)) {
        showToast('Phone number must be exactly 10 digits.', 'error');
        return;
    }

    const dynamicUpdates = {};
    (state.schema.alteredColumns || []).forEach(c => {
        const input = document.getElementById(`modal-alter-dyn-${c.name}`);
        if (input) dynamicUpdates[c.name] = input.value;
    });

    const payload = {
        customerName,
        phoneNumber,
        remarks,
        hallDimension,
        age: ageVal ? parseInt(ageVal, 10) : null,
        ...dynamicUpdates
    };

    if (newId && newId.toLowerCase() !== currentId.toLowerCase()) {
        payload.newCustomerId = newId;
    }

    try {
        const res = await fetch(`${API_BASE}/api/registrations/${encodeURIComponent(currentId)}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const data = await res.json();
        if (!res.ok) {
            showToast(data.error || 'Failed to apply alterations.', 'error');
            return;
        }

        const effectiveId = data.registration?.customerId || newId || currentId;
        showToast(`✓ Alterations applied for Customer '${effectiveId}'!`, 'success');
        
        appendTerminalOutput(`\n[ALTER RECORD / PRIMARY KEY]`);
        appendTerminalOutput(`SQL: ${document.getElementById('modal-alter-sql-preview')?.textContent || 'UPDATE registrations'}`);
        appendTerminalOutput(`STATUS: Success. Customer ${currentId} altered.\n`);

        closeAlterModal();
        await loadAllData();
    } catch (e) {
        showToast('Network error while saving alterations.', 'error');
    }
}

// ==========================================
// MODAL 4: QUICK ALTER TABLE SCHEMA MANAGER
// ==========================================
function openAlterTableModal() {
    renderModalSchemaAlteredList();
    document.getElementById('alter-table-modal').style.display = 'flex';
}

function closeAlterTableModal() {
    document.getElementById('alter-table-modal').style.display = 'none';
}

function renderModalSchemaAlteredList() {
    const list = document.getElementById('modal-schema-altered-list');
    if (!list) return;

    const cols = (state.schema && state.schema.alteredColumns) ? state.schema.alteredColumns : [];
    if (cols.length === 0) {
        list.innerHTML = `<div class="no-altered-cols">No custom columns added yet. Add one using the form above!</div>`;
        return;
    }

    list.innerHTML = cols.map(c => `
        <div class="altered-column-card" style="padding: 10px 12px; margin-bottom: 8px;">
            <div class="altered-col-meta">
                <strong style="font-size: 12px;">${escapeHtml(c.label || c.name)}</strong>
                <span style="font-size: 11px;"><code>${escapeHtml(c.name)}</code> (${escapeHtml(c.type)}) | default: <code>'${escapeHtml(c.defaultValue)}'</code></span>
            </div>
            <button type="button" class="btn-drop-col" onclick="dropAlteredColumn('${escapeHtml(c.name)}')">
                ✕ Drop
            </button>
        </div>
    `).join('');
}

function fillSchemaModalCol(name, label, type, defVal) {
    document.getElementById('modal-schema-col-name').value = name;
    document.getElementById('modal-schema-col-label').value = label;
    document.getElementById('modal-schema-col-type').value = type;
    document.getElementById('modal-schema-col-default').value = defVal;
}

async function handleSchemaModalAddColumn(event) {
    event.preventDefault();

    const columnName = document.getElementById('modal-schema-col-name').value.trim();
    const columnLabel = document.getElementById('modal-schema-col-label').value.trim();
    const columnType = document.getElementById('modal-schema-col-type').value;
    const defaultValue = document.getElementById('modal-schema-col-default').value;

    const payload = {
        action: 'ADD_COLUMN',
        columnName,
        columnLabel,
        columnType,
        defaultValue
    };

    try {
        const res = await fetch(`${API_BASE}/api/schema/alter`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const data = await res.json();
        if (!res.ok) {
            showToast(data.error || 'Failed to alter schema.', 'error');
            return;
        }

        showToast(`Schema Altered: Added column '${columnName}'`, 'success');
        appendTerminalOutput(`\n[ALTER TABLE ADD COLUMN]`);
        appendTerminalOutput(`SQL: ${data.sql}`);
        appendTerminalOutput(`STATUS: Success.\n`);

        document.getElementById('modal-schema-add-form').reset();
        await loadAllData();
        renderModalSchemaAlteredList();
    } catch (e) {
        showToast('Network error during ALTER TABLE operation.', 'error');
    }
}

// TAB 3: ALTER TABLE
function renderAlteredColumnsList() {
    const list = document.getElementById('altered-columns-list');
    if (!list) return;

    const cols = state.schema.alteredColumns || [];
    if (cols.length === 0) {
        list.innerHTML = `<div class="no-altered-cols">No custom columns added yet. Use the form on the left to add one!</div>`;
        return;
    }

    list.innerHTML = cols.map(c => `
        <div class="altered-column-card">
            <div class="altered-col-meta">
                <strong>${escapeHtml(c.label || c.name)}</strong>
                <span>column: <code>${escapeHtml(c.name)}</code> | type: <code>${escapeHtml(c.type)}</code> | default: <code>'${escapeHtml(c.defaultValue)}'</code></span>
            </div>
            <button type="button" class="btn-drop-col" onclick="dropAlteredColumn('${escapeHtml(c.name)}')">
                ✕ Drop Column
            </button>
        </div>
    `).join('');
}

function fillPresetColumn(name, label, type, defVal) {
    document.getElementById('alter-col-name').value = name;
    document.getElementById('alter-col-label').value = label;
    document.getElementById('alter-col-type').value = type;
    document.getElementById('alter-col-default').value = defVal;
}

async function handleAlterAddColumn(event) {
    event.preventDefault();

    const columnName = document.getElementById('alter-col-name').value.trim();
    const columnLabel = document.getElementById('alter-col-label').value.trim();
    const columnType = document.getElementById('alter-col-type').value;
    const defaultValue = document.getElementById('alter-col-default').value;

    const payload = {
        action: 'ADD_COLUMN',
        columnName,
        columnLabel,
        columnType,
        defaultValue
    };

    try {
        const res = await fetch(`${API_BASE}/api/schema/alter`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const data = await res.json();

        if (!res.ok) {
            showToast(data.error || 'Failed to alter schema.', 'error');
            return;
        }

        showToast(`Schema Altered: Added column '${columnName}'`, 'success');
        
        appendTerminalOutput(`\n[ALTER TABLE EXECUTION]`);
        appendTerminalOutput(`SQL: ${data.sql}`);
        appendTerminalOutput(`STATUS: Success. All existing records backfilled with default value '${defaultValue}'.\n`);

        document.getElementById('alter-add-form').reset();
        await loadAllData();
    } catch (e) {
        showToast('Network error during ALTER TABLE operation.', 'error');
    }
}

async function dropAlteredColumn(colName) {
    if (!confirm(`Are you sure you want to drop column '${colName}'? This will remove this attribute from all registrations.`)) {
        return;
    }

    try {
        const res = await fetch(`${API_BASE}/api/schema/alter`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'DROP_COLUMN', columnName: colName })
        });

        const data = await res.json();

        if (!res.ok) {
            showToast(data.error || 'Failed to drop column.', 'error');
            return;
        }

        showToast(`Column '${colName}' dropped from table schema.`, 'success');
        appendTerminalOutput(`\n[ALTER TABLE DROP]`);
        appendTerminalOutput(`SQL: ${data.sql}`);
        appendTerminalOutput(`STATUS: Success. Column '${colName}' removed from table.\n`);

        await loadAllData();
    } catch (e) {
        showToast('Network error during DROP COLUMN.', 'error');
    }
}

// SQL RUNNER
function setSqlQuery(sql) {
    const input = document.getElementById('sql-query-input');
    if (input) {
        input.value = sql;
        input.focus();
    }
}

function clearTerminal() {
    document.getElementById('terminal-output').textContent = 'Ready to execute SQL commands (UPDATE, DELETE, ALTER TABLE, SELECT)...';
}

function appendTerminalOutput(text) {
    const term = document.getElementById('terminal-output');
    term.textContent += `\n${text}`;
    term.scrollTop = term.scrollHeight;
}

async function handleSqlExecute(event) {
    event.preventDefault();
    const query = document.getElementById('sql-query-input').value.trim();
    if (!query) {
        showToast('Please type an SQL query to execute.', 'warning');
        return;
    }

    appendTerminalOutput(`\n> ${query}`);
    appendTerminalOutput(`Executing query...`);

    try {
        const res = await fetch(`${API_BASE}/api/sql-runner`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ query })
        });

        const data = await res.json();

        if (!res.ok) {
            appendTerminalOutput(`[ERROR ${res.status}] ${data.error}`);
            showToast(data.error, 'error');
            return;
        }

        appendTerminalOutput(`[SUCCESS] ${data.message}`);
        if (data.data) {
            appendTerminalOutput(JSON.stringify(data.data, null, 2));
        }

        showToast('SQL Query executed successfully!', 'success');
        await loadAllData();
    } catch (e) {
        appendTerminalOutput(`[NETWORK ERROR] Failed to send query to backend.`);
    }
}

// TOAST NOTIFICATIONS
function showToast(message, type = 'info', duration = 3800) {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;

    let icon = 'ℹ️';
    if (type === 'success') icon = '✅';
    if (type === 'error') icon = '❌';
    if (type === 'warning') icon = '⚠️';

    toast.innerHTML = `<span>${icon}</span> <span>${escapeHtml(message)}</span>`;
    container.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(10px)';
        toast.style.transition = 'all 0.25s ease';
        setTimeout(() => toast.remove(), 250);
    }, duration);
}

function escapeHtml(str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

// =========================================================
// EXPERIMENT 3: AGE BUTTON & AGE CONTROLS LOGIC
// =========================================================
function setModifyAge(val) {
    const input = document.getElementById('mod-cust-age');
    if (input) {
        input.value = val;
        updateSqlUpdatePreview();
    }
}

function adjustModifyAge(delta) {
    const input = document.getElementById('mod-cust-age');
    if (input) {
        const current = parseInt(input.value, 10) || 25;
        const next = Math.max(1, Math.min(120, current + delta));
        input.value = next;
        updateSqlUpdatePreview();
    }
}

function setModalAge(val) {
    const input = document.getElementById('modal-cust-age');
    if (input) input.value = val;
}

function adjustModalAge(delta) {
    const input = document.getElementById('modal-cust-age');
    if (input) {
        const current = parseInt(input.value, 10) || 25;
        input.value = Math.max(1, Math.min(120, current + delta));
    }
}

function adjustRegAge(delta) {
    const input = document.getElementById('cust-age');
    if (input) {
        const current = parseInt(input.value, 10) || 25;
        input.value = Math.max(1, Math.min(120, current + delta));
    }
}

/**
 * Quick Update Age Button:
 * Directly updates only the 'age' key for the selected customer in Experiment 3.
 */
async function quickUpdateAgeOnly() {
    const currentId = document.getElementById('mod-cust-id').value;
    if (!currentId) {
        showToast('Please select a customer first to update age.', 'warning');
        return;
    }
    const ageVal = document.getElementById('mod-cust-age') ? document.getElementById('mod-cust-age').value.trim() : '';
    if (!ageVal) {
        showToast('Please enter an age value or select an age preset.', 'warning');
        return;
    }
    const age = parseInt(ageVal, 10);
    const btn = document.getElementById('btn-quick-update-age');
    if (btn) {
        btn.disabled = true;
        btn.textContent = 'Updating...';
    }

    try {
        const res = await fetch(`${API_BASE}/api/registrations/${encodeURIComponent(currentId)}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ age })
        });
        const data = await res.json();
        if (!res.ok) {
            showToast(data.error || 'Failed to update age.', 'error');
            return;
        }
        showToast(`Age for customer ${currentId} updated to ${age} yrs (Exp-3 only)!`, 'success');
        await loadAllData();
        loadCustomerIntoModifyForm(currentId);
    } catch (err) {
        showToast('Error updating age key.', 'error');
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.textContent = '🎂 Update Age';
        }
    }
}

