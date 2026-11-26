/**
 * =========================================================================
 * Experiment 3: ALTER TABLE Schema Manager & SQL Query Engine (alter.js)
 * Supports both:
 *  1. Client-side browser execution (<script src="alter.js"></script>)
 *  2. Node.js backend module and CLI execution (node alter.js --help)
 * =========================================================================
 */

(function (global) {
    'use strict';

    // -------------------------------------------------------------
    // NODE.JS ENVIRONMENT (CLI & Module)
    // -------------------------------------------------------------
    const isNode = typeof process !== 'undefined' && process.versions && process.versions.node;

    if (isNode && typeof window === 'undefined') {
        const fs = require('fs');
        const path = require('path');

        const DB_FILE = path.resolve(__dirname, '../data/registrations.json');
        const SCHEMA_FILE = path.resolve(__dirname, '../data/schema.json');

        function loadJson(file, fallback = []) {
            try {
                if (!fs.existsSync(file)) return fallback;
                return JSON.parse(fs.readFileSync(file, 'utf8'));
            } catch (_) {
                return fallback;
            }
        }

        function saveJson(file, data) {
            fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf8');
        }

        function getSchema() {
            return loadJson(SCHEMA_FILE, { columns: [], alteredColumns: [] });
        }

        function getBookings() {
            return loadJson(DB_FILE, []);
        }

        function addColumn(colName, colType = 'VARCHAR(100)', defaultValue = '', colLabel = null) {
            const schema = getSchema();
            const bookings = getBookings();
            const safeName = String(colName).trim().replace(/[^a-zA-Z0-9_]/g, '');

            if (!safeName) throw new Error('Column name must contain alphanumeric characters.');
            if (schema.columns.some(c => c.name.toLowerCase() === safeName.toLowerCase())) {
                throw new Error(`Column '${safeName}' already exists in schema.`);
            }

            const colDef = {
                name: safeName,
                label: colLabel || safeName.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
                type: colType,
                defaultValue: defaultValue !== undefined ? defaultValue : '',
                required: false,
                unique: false,
                isSystem: false
            };

            schema.columns.push(colDef);
            if (!Array.isArray(schema.alteredColumns)) schema.alteredColumns = [];
            schema.alteredColumns.push(colDef);

            // Backfill all records in exp-2/bookings.json with default value
            bookings.forEach(rec => {
                if (rec[safeName] === undefined) {
                    rec[safeName] = colDef.defaultValue;
                }
            });

            saveJson(SCHEMA_FILE, schema);
            saveJson(DB_FILE, bookings);

            return {
                success: true,
                message: `ALTER TABLE ADD COLUMN '${safeName}' executed successfully.`,
                sql: `ALTER TABLE registrations ADD COLUMN ${safeName} ${colDef.type} DEFAULT '${colDef.defaultValue}';`,
                column: colDef
            };
        }

        function dropColumn(colName) {
            const schema = getSchema();
            const bookings = getBookings();
            const target = schema.columns.find(c => c.name.toLowerCase() === String(colName).trim().toLowerCase());

            if (!target) throw new Error(`Column '${colName}' not found in schema.`);
            if (target.isSystem) throw new Error(`Cannot drop system column '${target.name}'. Only user-altered columns can be dropped.`);

            schema.columns = schema.columns.filter(c => c.name.toLowerCase() !== target.name.toLowerCase());
            if (Array.isArray(schema.alteredColumns)) {
                schema.alteredColumns = schema.alteredColumns.filter(c => c.name.toLowerCase() !== target.name.toLowerCase());
            }

            // Remove column from all records in exp-2/bookings.json
            bookings.forEach(rec => {
                delete rec[target.name];
            });

            saveJson(SCHEMA_FILE, schema);
            saveJson(DB_FILE, bookings);

            return {
                success: true,
                message: `ALTER TABLE DROP COLUMN '${target.name}' executed successfully.`,
                sql: `ALTER TABLE registrations DROP COLUMN ${target.name};`
            };
        }

        module.exports = {
            addColumn,
            dropColumn,
            getSchema,
            getBookings
        };
        return;
    }

    // -------------------------------------------------------------
    // CLIENT-SIDE BROWSER LOGIC (ALTER TABLE & SQL CONSOLE)
    // -------------------------------------------------------------
    
    // Quick helper to determine API_BASE
    const API_BASE = (window.location.protocol === 'http:' || window.location.protocol === 'https:') && window.location.port === '3001'
        ? window.location.origin
        : 'http://localhost:3001';

    /**
     * Renders the list of custom altered columns in Tab 3
     */
    function renderAlteredColumnsList() {
        const list = document.getElementById('altered-columns-list');
        if (!list) return;

        const currentSchema = (window.state && window.state.schema) ? window.state.schema : { alteredColumns: [] };
        const cols = currentSchema.alteredColumns || [];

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

    /**
     * Autofills the Add Column form with suggested preset configurations
     */
    function fillPresetColumn(name, label, type, defVal) {
        const nameEl = document.getElementById('alter-col-name');
        const labelEl = document.getElementById('alter-col-label');
        const typeEl = document.getElementById('alter-col-type');
        const defEl = document.getElementById('alter-col-default');

        if (nameEl) nameEl.value = name;
        if (labelEl) labelEl.value = label;
        if (typeEl) typeEl.value = type;
        if (defEl) defEl.value = defVal;
    }

    /**
     * Handles Visual ALTER TABLE ADD COLUMN submission
     */
    async function handleAlterAddColumn(event) {
        if (event) event.preventDefault();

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

            const form = document.getElementById('alter-add-form');
            if (form) form.reset();

            if (typeof window.loadAllData === 'function') {
                await window.loadAllData();
            } else {
                renderAlteredColumnsList();
            }
        } catch (e) {
            showToast('Network error during ALTER TABLE operation.', 'error');
        }
    }

    /**
     * Handles dropping a user-created column
     */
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

            if (typeof window.loadAllData === 'function') {
                await window.loadAllData();
            } else {
                renderAlteredColumnsList();
            }
        } catch (e) {
            showToast('Network error during DROP COLUMN.', 'error');
        }
    }

    /**
     * SQL Terminal Output Helpers
     */
    function setSqlQuery(sql) {
        const input = document.getElementById('sql-query-input');
        if (input) {
            input.value = sql;
            input.focus();
        }
    }

    function clearTerminal() {
        const term = document.getElementById('terminal-output');
        if (term) {
            term.textContent = 'Ready to execute SQL commands (UPDATE, DELETE, ALTER TABLE, SELECT)...';
        }
    }

    function appendTerminalOutput(text) {
        const term = document.getElementById('terminal-output');
        if (!term) return;
        term.textContent += `\n${text}`;
        term.scrollTop = term.scrollHeight;
    }

    /**
     * Handles execution of queries typed in the SQL runner
     */
    async function handleSqlExecute(event) {
        if (event) event.preventDefault();
        const input = document.getElementById('sql-query-input');
        if (!input) return;

        const query = input.value.trim();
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
            if (typeof window.loadAllData === 'function') {
                await window.loadAllData();
            }
        } catch (e) {
            appendTerminalOutput(`[NETWORK ERROR] Failed to send query to backend.`);
        }
    }

    function showToast(message, type = 'info') {
        if (typeof window.showToast === 'function') {
            window.showToast(message, type);
            return;
        }
        alert(`${type.toUpperCase()}: ${message}`);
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

    // Attach to global window object
    global.renderAlteredColumnsList = renderAlteredColumnsList;
    global.fillPresetColumn = fillPresetColumn;
    global.handleAlterAddColumn = handleAlterAddColumn;
    global.dropAlteredColumn = dropAlteredColumn;
    global.setSqlQuery = setSqlQuery;
    global.clearTerminal = clearTerminal;
    global.appendTerminalOutput = appendTerminalOutput;
    global.handleSqlExecute = handleSqlExecute;

})(typeof window !== 'undefined' ? window : this);
