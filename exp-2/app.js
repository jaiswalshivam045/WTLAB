// API routes mapping - dynamically target port 3000 if opened on a different port/Live Server
const API_URL = (window.location.protocol === 'http:' || window.location.protocol === 'https:') && window.location.port === '3000'
    ? '/api/bookings'
    : 'http://localhost:3000/api/bookings';

// Preset Layout Samples
const SAMPLE_PRESETS = {
    banquet: {
        key: 'banquet',
        name: '🍽️ Standard Banquet',
        dim: '15x10',
        tables: 4,
        chairs: 5,
        desc: 'Balanced 2×2 grid with 3.5m aisles for wedding & family dinner celebrations.'
    },
    bistro: {
        key: 'bistro',
        name: '☕ Compact Bistro',
        dim: '10x8',
        tables: 2,
        chairs: 4,
        desc: 'Spacious 2-table setting with 4m central aisle for private dining & meetings.'
    },
    party: {
        key: 'party',
        name: '🎉 Celebration Party',
        dim: '20x12',
        tables: 6,
        chairs: 6,
        desc: '3×2 arrangement with open corridor to entrance for birthday & festival parties.'
    },
    gala: {
        key: 'gala',
        name: '👑 Grand Gala',
        dim: '25x15',
        tables: 8,
        chairs: 8,
        desc: '4×2 expansive banquet distribution with perimeter buffet & stage walkways.'
    }
};

// Apply a preset layout sample directly
function applySampleLayout(presetKey) {
    const preset = SAMPLE_PRESETS[presetKey];
    if (!preset) return;

    // 1. Select the dimension radio
    const radio = document.querySelector(`input[name="hall-dim"][value="${preset.dim}"]`);
    if (radio) radio.checked = true;

    // 2. Set table and chair counts
    const tableInput = document.getElementById('table-count');
    const chairInput = document.getElementById('chair-count');
    if (tableInput) tableInput.value = preset.tables;
    if (chairInput) chairInput.value = preset.chairs;

    // 3. Trigger recalculation and redraw
    onInputsChanged();
}

// Redraw floor plan layout dynamically on input change
function onInputsChanged() {
    // 1. Get current values from form inputs
    const tableInput = document.getElementById('table-count');
    const chairInput = document.getElementById('chair-count');
    const tableCount = tableInput ? (parseInt(tableInput.value) || 0) : 0;
    const chairCount = chairInput ? (parseInt(chairInput.value) || 0) : 0;
    
    // Get selected dimension from radio group
    const selectedRadio = document.querySelector('input[name="hall-dim"]:checked');
    const dimVal = selectedRadio ? selectedRadio.value : '15x10';
    const parts = dimVal.split('x');
    const length = parseInt(parts[0]) || 15;
    const width = parseInt(parts[1]) || 10;

    // 2. Validate Layout Capacity Limits (Overlap Solver)
    // Table group uses 200px x 130px container (Scale: 1m = 45px)
    // Table group physical space requirement including chair spacing:
    // Width = 4.2m, Height = 2.8m + 1.2m entrance bar spacing
    const cols = Math.ceil(Math.sqrt(tableCount)) || 1;
    const rows = Math.ceil(tableCount / cols) || 1;

    const reqWidth = cols * 4.2; // meters horizontally per column
    const reqHeight = rows * 2.8 + 1.2; // meters vertically per row + 1.2m entrance bar spacing

    const isExceeded = (reqWidth > length) || (reqHeight > width) || (tableCount > 15) || (chairCount > 10);

    const warningBox = document.getElementById('warning-box');
    const btnSubmit = document.getElementById('btn-submit-booking');

    if (warningBox) {
        warningBox.style.display = isExceeded ? 'block' : 'none';
    }
    if (btnSubmit) {
        if (isExceeded) {
            btnSubmit.disabled = true;
            btnSubmit.style.opacity = 0.5;
            btnSubmit.style.cursor = 'not-allowed';
            btnSubmit.innerText = 'Cannot Book: Dimensions Exceeded';
        } else {
            btnSubmit.disabled = false;
            btnSubmit.style.opacity = 1.0;
            btnSubmit.style.cursor = 'pointer';
            btnSubmit.innerText = 'Submit Booking Request';
        }
    }

    // 3. Update dashboard stats text safely
    const statArea = document.getElementById('stat-total-area');
    if (statArea) statArea.innerText = (length * width) + ' m²';

    const statCap = document.getElementById('stat-total-capacity');
    if (statCap) statCap.innerText = (tableCount * chairCount) + ' Seats';

    // 4. Update stats bar sizes safely
    const statHallSize = document.getElementById('stat-hall-size');
    if (statHallSize) statHallSize.innerText = length + 'm × ' + width + 'm';

    const statTotalTables = document.getElementById('stat-total-tables');
    if (statTotalTables) statTotalTables.innerText = tableCount + ' Tables';

    // 5. Update layout badge and highlight matching presets
    let matchedKey = null;
    for (const [key, p] of Object.entries(SAMPLE_PRESETS)) {
        if (p.dim === dimVal && p.tables === tableCount && p.chairs === chairCount) {
            matchedKey = key;
            break;
        }
    }

    const badge = document.getElementById('active-layout-badge');
    if (badge) {
        badge.innerText = matchedKey ? SAMPLE_PRESETS[matchedKey].name : '✨ Custom Layout';
    }

    ['banquet', 'bistro', 'party', 'gala'].forEach(k => {
        const formBtn = document.getElementById(`form-sample-${k}`);
        if (formBtn) formBtn.classList.toggle('active', k === matchedKey);

        const simBtn = document.getElementById(`sample-btn-${k}`);
        if (simBtn) simBtn.classList.toggle('active', k === matchedKey);

        const card = document.getElementById(`card-sample-${k}`);
        if (card) card.classList.toggle('active', k === matchedKey);
    });

    // 6. Resize canvas drawing area (Scale: 1m = 45px)
    const scale = 45;
    const canvas = document.getElementById('hall-canvas');
    if (!canvas) return;

    const canvasWidth = length * scale;
    const canvasHeight = width * scale;
    canvas.style.width = canvasWidth + 'px';
    canvas.style.height = canvasHeight + 'px';

    // 7. Clear existing table-group canvas elements
    const existing = canvas.querySelectorAll('.table-group');
    existing.forEach(el => el.remove());

    // If layout capacity is exceeded, don't draw overlapping tables
    if (isExceeded || tableCount <= 0) return;

    // 8. Render tables dynamically in the grid
    const cellWidth = canvasWidth / cols;
    const cellHeight = (canvasHeight - 50) / rows; // leave 50px bottom space for entrance bar

    let count = 0;
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            if (count >= tableCount) break;
            count++;

            // Center of cell
            const centerX = c * cellWidth + cellWidth / 2;
            const centerY = r * cellHeight + cellHeight / 2;

            const group = document.createElement('div');
            group.className = 'table-group';
            group.style.left = (centerX - 100) + 'px';
            group.style.top = (centerY - 65) + 'px';

            // Circular table body
            const tableObj = document.createElement('div');
            tableObj.className = 'table';
            tableObj.title = `Table T${count} (${chairCount} Seats) • Dia: 120cm`;
            tableObj.innerHTML = `
                <div class="table-title">T${count}</div>
                <div class="table-dim">Dia: 120cm</div>
                <div class="table-seats">${chairCount} Seats</div>
            `;
            group.appendChild(tableObj);

            // Draw radial chairs around table
            for (let ch = 0; ch < chairCount; ch++) {
                const chairObj = document.createElement('div');
                chairObj.className = 'chair';
                chairObj.title = `Chair ${ch + 1}`;

                // Distribute chairs evenly in a circle (start from top center)
                const angle = (ch * 2 * Math.PI / chairCount) - Math.PI / 2;
                const radius = 52; // distance from table center
                const chairX = 100 + radius * Math.cos(angle) - 9; // center offset minus half size (18/2)
                const chairY = 65 + radius * Math.sin(angle) - 9;

                chairObj.style.left = chairX + 'px';
                chairObj.style.top = chairY + 'px';
                group.appendChild(chairObj);
            }

            canvas.appendChild(group);
        }
    }
}

// Real-time Date Helper: Get current local date in YYYY-MM-DD
function getTodayDateString() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

// Initialize real-time date constraints
function initDatePicker() {
    const dateInput = document.getElementById('event-date');
    if (!dateInput) return;
    const todayStr = getTodayDateString();
    dateInput.min = todayStr;

    dateInput.addEventListener('change', () => {
        if (dateInput.value && dateInput.value < todayStr) {
            alert(`⚠️ Past date not allowed!\n\nToday is ${todayStr}. Real-time booking allows selecting only today or a future date.`);
            dateInput.value = todayStr;
        }
    });
}

// Initialize phone input restriction (digits only, max 10)
function initPhoneValidation() {
    const phoneInput = document.getElementById('cust-phone');
    if (!phoneInput) return;
    phoneInput.addEventListener('input', () => {
        phoneInput.value = phoneInput.value.replace(/\D/g, '').slice(0, 10);
    });
}

// Admin Authentication & Access Management
const ADMIN_PASSCODE = 'admin123';
let isAdmin = localStorage.getItem('isAdminSession') === 'true';

function updateAdminUI() {
    const badge = document.getElementById('admin-session-badge');
    const btnAuth = document.getElementById('btn-admin-auth');
    const userIndicator = document.getElementById('user-approval-indicator');
    const adminControl = document.getElementById('admin-approval-control');
    const thActions = document.getElementById('th-admin-actions');

    if (isAdmin) {
        if (badge) {
            badge.className = 'session-badge admin';
            badge.innerHTML = '👑 Admin Mode (Full Access)';
        }
        if (btnAuth) {
            btnAuth.innerText = '🚪 Logout Admin';
            btnAuth.classList.add('active');
        }
        if (userIndicator) userIndicator.style.display = 'none';
        if (adminControl) adminControl.style.display = 'flex';
        if (thActions) thActions.style.display = 'table-cell';
    } else {
        if (badge) {
            badge.className = 'session-badge guest';
            badge.innerHTML = '👤 Guest View (Read-Only)';
        }
        if (btnAuth) {
            btnAuth.innerText = '🔐 Admin Login';
            btnAuth.classList.remove('active');
        }
        if (userIndicator) userIndicator.style.display = 'flex';
        if (adminControl) adminControl.style.display = 'none';
        if (thActions) thActions.style.display = 'none';
    }
}

function toggleAdminAuthModal() {
    if (isAdmin) {
        if (confirm('Are you sure you want to exit Admin Mode?')) {
            isAdmin = false;
            localStorage.removeItem('isAdminSession');
            updateAdminUI();
            loadBookings();
        }
        return;
    }
    const modal = document.getElementById('admin-modal');
    if (!modal) return;
    const isHidden = modal.style.display === 'none' || !modal.style.display;
    modal.style.display = isHidden ? 'flex' : 'none';
    if (isHidden) {
        const input = document.getElementById('admin-passcode');
        if (input) {
            input.value = '';
            setTimeout(() => input.focus(), 100);
        }
        const errorEl = document.getElementById('admin-login-error');
        if (errorEl) errorEl.style.display = 'none';
    }
}

function handleAdminLogin(event) {
    event.preventDefault();
    const input = document.getElementById('admin-passcode');
    const errorEl = document.getElementById('admin-login-error');
    const passcode = input ? input.value.trim() : '';

    if (passcode === ADMIN_PASSCODE) {
        isAdmin = true;
        localStorage.setItem('isAdminSession', 'true');
        document.getElementById('admin-modal').style.display = 'none';
        updateAdminUI();
        loadBookings();
        alert('✅ Admin verification successful! You can now approve or reject booking requests in the table.');
    } else {
        if (errorEl) {
            errorEl.innerText = '❌ Incorrect passcode. Please check and try again.';
            errorEl.style.display = 'block';
        }
        if (input) {
            input.select();
        }
    }
}

// Admin Action: Update Booking Status (Approve / Reject)
async function updateBookingStatus(reqId, newStatus) {
    if (!isAdmin) {
        alert('⚠️ Admin privileges required to update booking status.');
        toggleAdminAuthModal();
        return;
    }

    const actionText = newStatus === 'Yes' ? 'Approve' : 'Reject';
    const confirmAction = confirm(`Are you sure you want to ${actionText} booking ${reqId}?`);
    if (!confirmAction) return;

    let updatedOnServer = false;
    const baseApi = API_URL.replace(/\/api\/bookings\/?$/, '');
    const statusEndpoint = baseApi + '/api/bookings/status';

    try {
        const res = await fetch(statusEndpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ reqId, remarks: newStatus })
        });

        if (res.ok) {
            updatedOnServer = true;
        } else {
            throw new Error('Non-200');
        }
    } catch (err) {
        console.warn('Failed to update booking status on server:', err);
    }

    // Synchronize to localStorage backup
    try {
        const localBookings = JSON.parse(localStorage.getItem('bookings') || '[]');
        const target = localBookings.find(b => b.reqId === reqId);
        if (target) {
            target.remarks = newStatus;
            localStorage.setItem('bookings', JSON.stringify(localBookings));
        }
    } catch (_) {}

    await loadBookings();
    alert(`Booking ${reqId} has been successfully marked as ${newStatus === 'Yes' ? 'Approved (Yes)' : 'Rejected (No)'}!`);
}

// Detect if browser is viewing local file directly (file://)
const isFileProtocol = window.location.protocol === 'file:';

// Fetch all bookings and render them
async function loadBookings() {
    let bookings = null;

    if (!isFileProtocol) {
        // 1. Try Primary API_URL with cache-busting
        try {
            const res = await fetch(API_URL, { cache: 'no-store' });
            if (res.ok) {
                const data = await res.json();
                if (Array.isArray(data)) bookings = data;
            }
        } catch (err) {
            // Ignore primary fetch failure
        }

        // 2. Try port 3000 explicitly
        if (!bookings) {
            try {
                const res = await fetch('http://localhost:3000/api/bookings', { cache: 'no-store' });
                if (res.ok) {
                    const data = await res.json();
                    if (Array.isArray(data)) bookings = data;
                }
            } catch (_) {}
        }
    }

    if (bookings !== null) {
        // Successfully loaded from server!
        renderBookingsTable(bookings);
        // Also sync to localStorage as offline backup
        try { localStorage.setItem('bookings', JSON.stringify(bookings)); } catch (_) {}
    } else {
        // Fallback to localStorage if backend is unreachable
        const localData = JSON.parse(localStorage.getItem('bookings') || '[]');
        if (localData.length > 0) {
            renderBookingsTable(localData);
        } else {
            const tbody = document.getElementById('bookings-tbody');
            if (tbody) {
                const colspan = isAdmin ? 9 : 8;
                tbody.innerHTML = `<tr><td colspan="${colspan}" style="text-align: center; color: #b91c1c; padding: 16px;">` +
                    'Backend server not detected at <b>' + API_URL + '</b>.<br>' +
                    '<span style="color: #4a3b32; font-size: 11px;">To connect to the database, run <code>node server.js</code> in the <code>exp-2</code> directory.</span>' +
                    '</td></tr>';
            }
            const autoReqEl = document.getElementById('auto-req-id');
            if (autoReqEl) autoReqEl.value = 'REQ-001';
        }
    }
}

// Render the bookings table
function renderBookingsTable(bookings) {
    const tbody = document.getElementById('bookings-tbody');
    if (!tbody) return;
    tbody.innerHTML = '';
    
    if (!Array.isArray(bookings)) {
        bookings = [];
    }

    // Update the next expected auto Request ID in the form
    const autoReqEl = document.getElementById('auto-req-id');
    if (autoReqEl) {
        autoReqEl.value = 'REQ-' + String(bookings.length + 1).padStart(3, '0');
    }

    const colspan = isAdmin ? 9 : 8;
    if (bookings.length === 0) {
        tbody.innerHTML = `<tr><td colspan="${colspan}" style="text-align: center; color: #8c7662; padding: 14px;">No bookings requested yet.</td></tr>`;
        return;
    }

    bookings.forEach(b => {
        const tr = document.createElement('tr');
        
        let statusBadge = '';
        const rLower = String(b.remarks || '').trim().toLowerCase();
        if (rLower === 'yes' || rLower === 'approved' || rLower === 'confirmed') {
            statusBadge = '<span class="status-badge yes">' + (rLower === 'confirmed' ? 'Confirmed' : 'Approved') + '</span>';
        } else if (rLower === 'no' || rLower === 'rejected') {
            statusBadge = '<span class="status-badge no">Rejected</span>';
        } else {
            statusBadge = '<span class="status-badge pending">Pending</span>';
        }

        const dimFormatted = (b.hallDimension || '').replace('x', 'm × ') + 'm';

        let adminActionsCell = '';
        if (isAdmin) {
            adminActionsCell = `
                <td style="text-align: center; white-space: nowrap;">
                    <button type="button" class="btn-table-action approve" title="Approve Booking" onclick="updateBookingStatus('${escapeHTML(b.reqId || b.customerId || '')}', 'Yes')">✓ Approve</button>
                    <button type="button" class="btn-table-action reject" title="Reject Booking" onclick="updateBookingStatus('${escapeHTML(b.reqId || b.customerId || '')}', 'No')">✗ Reject</button>
                </td>
            `;
        }

        tr.innerHTML = `
            <td><b>${escapeHTML(b.reqId || b.customerId || '')}</b></td>
            <td>${escapeHTML(b.customerName || '')}</td>
            <td>${escapeHTML(b.phoneNumber || '')}</td>
            <td>${escapeHTML(dimFormatted)}</td>
            <td>${escapeHTML(b.tablesCount || '')}</td>
            <td>${escapeHTML(b.chairsCount || '')}</td>
            <td>${escapeHTML(b.eventDate || '-')}</td>
            <td>${statusBadge}</td>
            ${adminActionsCell}
        `;
        tbody.appendChild(tr);
    });
}

// Handle booking request submission
async function submitBooking(event) {
    event.preventDefault();

    const nameInput = document.getElementById('cust-name');
    const phoneInput = document.getElementById('cust-phone');
    const tableInput = document.getElementById('table-count');
    const chairInput = document.getElementById('chair-count');
    const dateInput = document.getElementById('event-date');
    const remarksInput = document.getElementById('admin-remarks');
    
    // Phone Number Validation: Must be exactly 10 digits
    const cleanPhone = phoneInput.value.trim().replace(/\D/g, '');
    if (!/^[0-9]{10}$/.test(cleanPhone)) {
        alert('⚠️ Invalid Phone Number!\n\nPhone number must be exactly 10 digits (e.g. 9876543210).');
        phoneInput.focus();
        return;
    }

    // Real-time Date Validation
    const todayStr = getTodayDateString();
    if (!dateInput.value) {
        alert('Please select an event date.');
        dateInput.focus();
        return;
    }

    if (dateInput.value < todayStr) {
        alert(`⚠️ Booking Error: Past dates cannot be booked.\n\nToday is ${todayStr}. Real-time booking requires selecting today or a future date.`);
        dateInput.value = todayStr;
        dateInput.focus();
        return;
    }

    const selectedRadio = document.querySelector('input[name="hall-dim"]:checked');
    const dimVal = selectedRadio ? selectedRadio.value : '15x10';

    // Remarks is only approvable by Admin; default is 'Pending'
    let remarksVal = 'Pending';
    if (isAdmin && remarksInput && remarksInput.checked) {
        remarksVal = 'Yes';
    }

    const payload = {
        customerName: nameInput.value.trim(),
        phoneNumber: cleanPhone,
        hallDimension: dimVal,
        tablesCount: parseInt(tableInput.value) || 1,
        chairsCount: parseInt(chairInput.value) || 1,
        eventDate: dateInput.value,
        remarks: remarksVal
    };

    if (isFileProtocol) {
        saveToLocalStorage(payload);
        resetForm();
        return;
    }

    let savedOnServer = false;

    // Try posting to API_URL
    try {
        const res = await fetch(API_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        });

        if (res.ok) {
            savedOnServer = true;
        } else {
            const data = await res.json();
            throw new Error(data.error || 'Failed to submit booking');
        }
    } catch (e) {
        // Try fallback to localhost:3000 then localhost:3001
        if (!savedOnServer) {
            try {
                const res2 = await fetch('http://localhost:3000/api/bookings', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                if (res2.ok) savedOnServer = true;
            } catch (_) {}
        }
        if (!savedOnServer) {
            try {
                const res3 = await fetch('http://localhost:3001/api/bookings', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                if (res3.ok) savedOnServer = true;
            } catch (_) {}
        }
    }

    if (savedOnServer) {
        resetForm();
        await loadBookings();
        onInputsChanged();
        alert('Booking request submitted successfully!\n\nStatus: Pending (Admin Approval Required).');
    } else {
        saveToLocalStorage(payload);
        resetForm();
        alert('Notice: Backend server at ' + API_URL + ' is not responding.\nBooking saved in local storage fallback!\n\nTo save directly to bookings.json, run: node server.js');
    }

    function resetForm() {
        nameInput.value = '';
        phoneInput.value = '';
        dateInput.value = '';
        if (remarksInput) remarksInput.checked = false;
    }

    function saveToLocalStorage(data) {
        const bookings = JSON.parse(localStorage.getItem('bookings') || '[]');
        const nextNum = bookings.length + 1;
        data.reqId = 'REQ-' + String(nextNum).padStart(3, '0');
        bookings.push(data);
        localStorage.setItem('bookings', JSON.stringify(bookings));
        renderBookingsTable(bookings);
        onInputsChanged();
    }
}

// HTML escaping helper (safely handles strings, numbers, null, undefined)
function escapeHTML(str) {
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

// Initial draw, date picker setup, phone validation, and load on script startup
initDatePicker();
initPhoneValidation();
updateAdminUI();
onInputsChanged();
loadBookings();

// Auto-refresh when tab gains focus or periodically to keep bookings live
window.addEventListener('focus', () => {
    loadBookings();
});
setInterval(() => {
    loadBookings();
}, 4000);
