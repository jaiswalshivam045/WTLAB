const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3001;

const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_FILE = path.join(DATA_DIR, 'registrations.json');
const EXP2_DB_FILE = path.resolve(__dirname, '../exp-2/bookings.json');
const SCHEMA_FILE = path.join(DATA_DIR, 'schema.json');
const PUBLIC_DIR = path.join(__dirname, 'public');

// --- DATABASE & SCHEMA FILE INITIALIZATION ---
if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify([], null, 2), 'utf8');
}

if (!fs.existsSync(SCHEMA_FILE)) {
    const defaultSchema = {
        tableName: 'registrations',
        primaryKey: 'customerId',
        columns: [
            { name: 'customerId', label: 'Customer ID', type: 'VARCHAR(20)', required: true, unique: true, isSystem: true },
            { name: 'customerName', label: 'Customer Name', type: 'VARCHAR(100)', required: true, unique: false, isSystem: true },
            { name: 'phoneNumber', label: 'Phone Number', type: 'VARCHAR(10)', required: true, unique: false, isSystem: true },
            { name: 'age', label: 'Age', type: 'INT', required: false, unique: false, isSystem: true },
            { name: 'email', label: 'Email Address', type: 'VARCHAR(100)', required: false, unique: false, isSystem: true },
            { name: 'hallDimension', label: 'Hall Dimension', type: 'VARCHAR(20)', required: true, unique: false, isSystem: true },
            { name: 'tablesCount', label: 'Tables', type: 'INT', required: true, unique: false, isSystem: true },
            { name: 'chairsCount', label: 'Chairs', type: 'INT', required: true, unique: false, isSystem: true },
            { name: 'eventDate', label: 'Event Date', type: 'DATE', required: true, unique: false, isSystem: true },
            { name: 'remarks', label: 'Status / Remarks', type: 'VARCHAR(50)', required: false, unique: false, isSystem: true }
        ],
        alteredColumns: []
    };
    fs.writeFileSync(SCHEMA_FILE, JSON.stringify(defaultSchema, null, 2), 'utf8');
}

// Helpers for Reading & Writing JSON (Unified with Experiment 2's bookings.json)
function readJson(file, fallback = []) {
    try {
        if (!fs.existsSync(file)) return fallback;
        const raw = fs.readFileSync(file, 'utf8');
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
            return parsed.map((item, idx) => {
                const id = item.customerId || item.reqId || `REQ-${String(idx + 1).padStart(3, '0')}`;
                return {
                    ...item,
                    customerId: id,
                    reqId: item.reqId || id
                };
            });
        }
        return parsed;
    } catch (_) {
        return fallback;
    }
}

function writeJson(file, data) {
    if (Array.isArray(data)) {
        data = data.map(item => ({
            ...item,
            reqId: item.reqId || item.customerId || '',
            customerId: item.customerId || item.reqId || ''
        }));
    }
    // Strictly write to Experiment 3's own registrations database
    fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf8');

    // Automatically update react.jsx whenever registrations database is written
    if (file === DB_FILE && typeof syncUpdateToReactJsx === 'function') {
        try { syncUpdateToReactJsx(); } catch (_) {}
    }
}

// Clean customer record for Experiment 2 (bookings.json):
// Only standard Exp-2 booking columns are preserved.
// Any dynamic altered table columns and age are EXCLUDED so altered attributes only show in Exp-3!
function sanitizeForExp2(record) {
    if (!record) return null;
    const cid = String(record.customerId || record.reqId || '').trim();
    const rid = String(record.reqId || record.customerId || cid).trim();
    const obj = {
        customerId: cid,
        reqId: rid,
        customerName: String(record.customerName || '').trim(),
        phoneNumber: String(record.phoneNumber || '').trim(),
        hallDimension: String(record.hallDimension || '15x10').trim(),
        tablesCount: parseInt(record.tablesCount, 10) || 4,
        chairsCount: parseInt(record.chairsCount, 10) || 5,
        eventDate: String(record.eventDate || '').trim(),
        remarks: String(record.remarks || 'Pending').trim()
    };
    if (record.email) obj.email = String(record.email).trim();
    if (record.registeredAt) obj.registeredAt = record.registeredAt;
    if (record.updatedAt) obj.updatedAt = record.updatedAt;
    return obj;
}

// Synchronize an update or creation into Experiment 2 (bookings.json)
function syncUpdateToExp2(originalId, updatedRecord, newCustomerId = null) {
    try {
        if (!fs.existsSync(EXP2_DB_FILE)) return;
        const raw = fs.readFileSync(EXP2_DB_FILE, 'utf8');
        let bookings = [];
        try {
            bookings = JSON.parse(raw);
            if (!Array.isArray(bookings)) bookings = [];
        } catch (_) {
            bookings = [];
        }

        const target = String(originalId || '').trim().toLowerCase();
        const index = bookings.findIndex(
            b => String(b.customerId || b.reqId || '').trim().toLowerCase() === target
        );

        const sanitized = sanitizeForExp2(updatedRecord);
        if (newCustomerId) {
            sanitized.customerId = String(newCustomerId).trim();
            sanitized.reqId = String(newCustomerId).trim();
        }

        if (index !== -1) {
            bookings[index] = {
                ...bookings[index],
                ...sanitized
            };
        } else {
            bookings.push(sanitized);
        }

        fs.writeFileSync(EXP2_DB_FILE, JSON.stringify(bookings, null, 2), 'utf8');
        console.log(`[SYNC SUCCESS] Synchronized '${sanitized.customerId}' update to Exp-2 bookings.json`);
    } catch (err) {
        console.error('[SYNC ERROR] Failed to sync update to Exp-2 bookings.json:', err);
    }
}

// Synchronize deletion into Experiment 2 (bookings.json)
function syncDeleteFromExp2(targetId) {
    try {
        if (!fs.existsSync(EXP2_DB_FILE)) return;
        const raw = fs.readFileSync(EXP2_DB_FILE, 'utf8');
        let bookings = JSON.parse(raw || '[]');
        if (!Array.isArray(bookings)) return;

        const cleanTarget = String(targetId || '').trim().toLowerCase();
        const prevLen = bookings.length;
        bookings = bookings.filter(
            b => String(b.customerId || b.reqId || '').trim().toLowerCase() !== cleanTarget
        );
        if (bookings.length !== prevLen) {
            fs.writeFileSync(EXP2_DB_FILE, JSON.stringify(bookings, null, 2), 'utf8');
            console.log(`[SYNC SUCCESS] Synchronized deletion of '${targetId}' from Exp-2 bookings.json`);
        }
    } catch (err) {
        console.error('[SYNC ERROR] Failed deleting from Exp-2 bookings.json:', err);
    }
}

// =========================================================================
// AUTOMATIC SYNC TO REACT.JSX
// Automatically updates react.jsx whenever ANY customer is updated in Exp-3!
// =========================================================================
let syncReactModule = null;
try {
    syncReactModule = require('./sync-react.js');
} catch (e) {
    console.warn('Could not load sync-react.js:', e.message);
}

function syncUpdateToReactJsx(latestCustomer) {
    if (syncReactModule && typeof syncReactModule.syncUpdateToReactJsx === 'function') {
        try {
            syncReactModule.syncUpdateToReactJsx(latestCustomer);
        } catch (_) {}
    }
}

// Watch registrations.json for any changes: if modified, auto-sync react.jsx!
try {
    let watchDebounce = null;
    fs.watch(DB_FILE, (eventType) => {
        if (eventType === 'change') {
            clearTimeout(watchDebounce);
            watchDebounce = setTimeout(() => {
                syncUpdateToReactJsx();
            }, 300);
        }
    });
} catch (_) {}

// --- EXPRESS MIDDLEWARE ---
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Cache control headers
app.use((req, res, next) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    next();
});

// Static files serving from exp-3 root and public directory (if present)
app.use(express.static(__dirname));
app.use(express.static(PUBLIC_DIR));

// Root API information endpoint (Experiment 3 is a backend REST API)
app.get('/', (req, res) => {
    res.json({
        experiment: 'Experiment 3',
        title: 'Dining Customer Management System - Express.js REST API',
        status: 'online',
        port: PORT,
        message: 'Experiment 3 backend is running successfully (Pure REST API mode - no index file required).',
        features: [
            'Customer ID Uniqueness (Primary Key check)',
            'In-place customer details update (phone, dimension, etc.)',
            'DELETE records by customerId',
            'Dynamic ALTER TABLE schema management (ADD/DROP columns)'
        ],
        endpoints: {
            getAllRegistrations: 'GET /api/registrations',
            getSingleRegistration: 'GET /api/registrations/:customerId',
            createRegistration: 'POST /api/registrations',
            updateRegistration: 'PUT /api/registrations/:customerId',
            patchRegistration: 'PATCH /api/registrations/:customerId',
            deleteRegistration: 'DELETE /api/registrations/:customerId',
            getSchema: 'GET /api/schema',
            alterSchema: 'POST /api/schema/alter',
            sqlConsole: 'POST /api/query',
            bookingsSync: 'POST /api/bookings/status'
        }
    });
});

// =========================================================================
// 1. ADD / CREATE: POST /api/registrations (Enforces UNIQUE Customer ID)
// =========================================================================
app.post('/api/registrations', (req, res) => {
    const {
        customerId,
        customerName,
        phoneNumber,
        email,
        age,
        hallDimension,
        tablesCount,
        chairsCount,
        eventDate,
        remarks
    } = req.body;

    // Validation
    if (!customerId || !String(customerId).trim()) {
        return res.status(400).json({ error: 'Customer ID is required.' });
    }
    if (!customerName || !String(customerName).trim()) {
        return res.status(400).json({ error: 'Customer Name is required.' });
    }
    if (!phoneNumber) {
        return res.status(400).json({ error: 'Phone number is required.' });
    }
    if (!hallDimension) {
        return res.status(400).json({ error: 'Hall Dimension is required.' });
    }
    if (!eventDate) {
        return res.status(400).json({ error: 'Event Date is required.' });
    }

    // Phone validation: exactly 10 digits
    const cleanPhone = String(phoneNumber).trim().replace(/\D/g, '');
    if (!/^[0-9]{10}$/.test(cleanPhone)) {
        return res.status(400).json({ error: 'Phone number must be exactly 10 digits.' });
    }

    const cleanCustomerId = String(customerId).trim();
    const registrations = readJson(DB_FILE, []);

    // STRICT UNIQUE CONSTRAINT / PRIMARY KEY CHECK (Checks both customerId and reqId)
    const duplicate = registrations.find(
        r => String(r.customerId || r.reqId || '').trim().toLowerCase() === cleanCustomerId.toLowerCase()
    );

    if (duplicate) {
        return res.status(409).json({
            error: `Duplicate Customer ID: '${cleanCustomerId}' already exists! Customer ID must be unique.`,
            duplicateCustomerId: cleanCustomerId
        });
    }

    // Read schema to populate any dynamic altered columns with defaults if not provided
    const schema = readJson(SCHEMA_FILE, { alteredColumns: [] });
    const dynamicFields = {};
    if (Array.isArray(schema.alteredColumns)) {
        schema.alteredColumns.forEach(col => {
            dynamicFields[col.name] = (req.body[col.name] !== undefined) ? req.body[col.name] : (col.defaultValue || '');
        });
    }

    const now = new Date().toISOString();
    const newRecord = {
        customerId: cleanCustomerId,
        reqId: cleanCustomerId, // Synchronized with Experiment 2
        customerName: String(customerName).trim(),
        phoneNumber: cleanPhone,
        email: email ? String(email).trim() : '',
        ...(age !== undefined && age !== '' && age !== null && !isNaN(parseInt(age, 10)) ? { age: parseInt(age, 10) } : {}),
        hallDimension: String(hallDimension).trim(),
        tablesCount: parseInt(tablesCount, 10) || 4,
        chairsCount: parseInt(chairsCount, 10) || 5,
        eventDate: String(eventDate).trim(),
        remarks: remarks ? String(remarks).trim() : 'Pending',
        ...dynamicFields,
        registeredAt: now,
        updatedAt: now
    };

    registrations.push(newRecord);
    writeJson(DB_FILE, registrations);

    // Synchronize newly added registration to Exp-2 bookings.json (standard columns only)
    syncUpdateToExp2(cleanCustomerId, newRecord);

    // Automatically update react.jsx with the new customer!
    syncUpdateToReactJsx(newRecord);

    return res.status(201).json({
        success: true,
        message: `Customer ${cleanCustomerId} registered successfully with unique ID constraint.`,
        registration: newRecord
    });
});

// =========================================================================
// 2. READ / GET: All Registrations & Single Registration
// =========================================================================
app.get('/api/registrations', (req, res) => {
    const query = (req.query.search || '').trim().toLowerCase();
    let registrations = readJson(DB_FILE, []);

    // Ensure all booked customers are shown: merge any bookings from Experiment 2 not yet in Exp-3
    if (fs.existsSync(EXP2_DB_FILE)) {
        const exp2Bookings = readJson(EXP2_DB_FILE, []);
        const existingIds = new Set(registrations.map(r => String(r.customerId || r.reqId || '').toLowerCase()));
        exp2Bookings.forEach(b => {
            const bId = String(b.customerId || b.reqId || '').toLowerCase();
            if (!existingIds.has(bId)) {
                registrations.push({
                    ...b,
                    age: b.age !== undefined ? b.age : null
                });
                existingIds.add(bId);
            }
        });
    }

    // Ensure any altered columns from schema.json exist on each record in Exp-3 (with default values if missing)
    // Altered columns show ONLY in Exp-3!
    const schema = readJson(SCHEMA_FILE, { alteredColumns: [] });
    const alteredCols = Array.isArray(schema.alteredColumns) ? schema.alteredColumns : [];
    if (alteredCols.length > 0) {
        registrations.forEach(r => {
            alteredCols.forEach(col => {
                if (r[col.name] === undefined) {
                    r[col.name] = col.defaultValue !== undefined ? col.defaultValue : '';
                }
            });
        });
    }

    if (query) {
        registrations = registrations.filter(r =>
            String(r.customerId || r.reqId || '').toLowerCase().includes(query) ||
            String(r.customerName || '').toLowerCase().includes(query) ||
            String(r.phoneNumber || '').includes(query) ||
            String(r.email || '').toLowerCase().includes(query) ||
            String(r.remarks || '').toLowerCase().includes(query)
        );
    }

    res.json(registrations);
});

app.get('/api/registrations/:customerId', (req, res) => {
    const targetId = req.params.customerId.trim().toLowerCase();
    const registrations = readJson(DB_FILE, []);
    const item = registrations.find(r => String(r.customerId || r.reqId || '').trim().toLowerCase() === targetId);

    if (!item) {
        // Check if available from Experiment 2 to load for updating in Experiment 3
        if (fs.existsSync(EXP2_DB_FILE)) {
            const exp2Bookings = readJson(EXP2_DB_FILE, []);
            const exp2Item = exp2Bookings.find(r => String(r.customerId || r.reqId || '').trim().toLowerCase() === targetId);
            if (exp2Item) {
                return res.json({
                    ...exp2Item,
                    isFromExp2: true
                });
            }
        }
        return res.status(404).json({ error: `Registration with Customer ID '${req.params.customerId}' not found.` });
    }
    res.json(item);
});

// Endpoint to list updated Exp-3 registrations and available Exp-2 bookings to update
app.get('/api/available-to-update', (req, res) => {
    const exp3Registrations = readJson(DB_FILE, []);
    const exp3Ids = new Set(exp3Registrations.map(r => String(r.customerId || r.reqId || '').trim().toLowerCase()));

    let exp2Available = [];
    if (fs.existsSync(EXP2_DB_FILE)) {
        const exp2Bookings = readJson(EXP2_DB_FILE, []);
        exp2Available = exp2Bookings.filter(b => !exp3Ids.has(String(b.customerId || b.reqId || '').trim().toLowerCase()));
    }

    res.json({
        updatedInExp3: exp3Registrations,
        availableFromExp2: exp2Available
    });
});

// Real-time uniqueness check endpoint for Customer ID input
app.get('/api/check-id/:customerId', (req, res) => {
    const idToCheck = req.params.customerId.trim();
    const excludeId = req.query.exclude ? req.query.exclude.trim().toLowerCase() : null;
    const registrations = readJson(DB_FILE, []);

    const exists = registrations.some(r => {
        const currentId = String(r.customerId || r.reqId || '').trim().toLowerCase();
        if (excludeId && currentId === excludeId) return false;
        return currentId === idToCheck.toLowerCase();
    });

    res.json({
        customerId: idToCheck,
        exists,
        isUnique: !exists,
        message: exists ? `Customer ID '${idToCheck}' is already registered.` : `Customer ID '${idToCheck}' is available.`
    });
});

// =========================================================================
// 3. UPDATE / MODIFY: PUT or PATCH /api/registrations/:customerId
//    (Modifies customer details, phone number, seating, or alters Customer ID)
// =========================================================================
const handleUpdate = (req, res) => {
    const targetId = req.params.customerId.trim().toLowerCase();
    const updates = req.body;
    const registrations = readJson(DB_FILE, []);
    let index = registrations.findIndex(r => String(r.customerId || r.reqId || '').trim().toLowerCase() === targetId);

    let existing;
    if (index === -1) {
        // If not in Exp-3 yet, check if it can be loaded from Exp-2 to be updated into Exp-3
        if (fs.existsSync(EXP2_DB_FILE)) {
            const exp2Bookings = readJson(EXP2_DB_FILE, []);
            const exp2Match = exp2Bookings.find(r => String(r.customerId || r.reqId || '').trim().toLowerCase() === targetId);
            if (exp2Match) {
                existing = { ...exp2Match };
                index = registrations.length;
            }
        }
    } else {
        existing = registrations[index];
    }

    if (!existing) {
        return res.status(404).json({ error: `Cannot update. Registration with Customer ID '${req.params.customerId}' not found.` });
    }

    // Support Altering the Customer ID itself
    let newIdApplied = null;
    if (updates.newCustomerId && String(updates.newCustomerId).trim().toLowerCase() !== targetId) {
        const proposedId = String(updates.newCustomerId).trim();
        const conflict = registrations.find(
            r => String(r.customerId || r.reqId || '').trim().toLowerCase() === proposedId.toLowerCase()
        );
        if (conflict) {
            return res.status(409).json({ error: `Cannot rename Customer ID to '${proposedId}' because it already belongs to another customer!` });
        }
        existing.customerId = proposedId;
        existing.reqId = proposedId;
        newIdApplied = proposedId;
    }
    if (!existing.reqId) {
        existing.reqId = existing.customerId;
    }

    // Update Phone Number if provided
    if (updates.phoneNumber !== undefined) {
        const cleanPhone = String(updates.phoneNumber).trim().replace(/\D/g, '');
        if (!/^[0-9]{10}$/.test(cleanPhone)) {
            return res.status(400).json({ error: 'Updated phone number must be exactly 10 digits.' });
        }
        existing.phoneNumber = cleanPhone;
    }

    // Update other registration fields
    if (updates.customerName !== undefined) existing.customerName = String(updates.customerName).trim();
    if (updates.email !== undefined) existing.email = String(updates.email).trim();
    
    // Update Age (Experiment 3 exclusive field)
    if (updates.age !== undefined) {
        if (updates.age === '' || updates.age === null) {
            delete existing.age;
        } else {
            const parsedAge = parseInt(updates.age, 10);
            if (!isNaN(parsedAge)) {
                existing.age = parsedAge;
            }
        }
    }

    if (updates.hallDimension !== undefined) existing.hallDimension = String(updates.hallDimension).trim();
    if (updates.tablesCount !== undefined) existing.tablesCount = parseInt(updates.tablesCount, 10);
    if (updates.chairsCount !== undefined) existing.chairsCount = parseInt(updates.chairsCount, 10);
    if (updates.eventDate !== undefined) existing.eventDate = String(updates.eventDate).trim();
    if (updates.remarks !== undefined) existing.remarks = String(updates.remarks).trim();

    // Update any dynamic altered fields (Stored strictly in Exp-3)
    const schema = readJson(SCHEMA_FILE, { alteredColumns: [] });
    if (Array.isArray(schema.alteredColumns)) {
        schema.alteredColumns.forEach(col => {
            if (updates[col.name] !== undefined) {
                existing[col.name] = updates[col.name];
            }
        });
    }

    existing.updatedAt = new Date().toISOString();
    registrations[index] = existing;
    writeJson(DB_FILE, registrations);

    // Synchronize to Exp-2 (bookings.json) - Standard columns only, NO altered columns!
    syncUpdateToExp2(targetId, existing, newIdApplied);

    // Automatically update react.jsx with the updated customer!
    syncUpdateToReactJsx(existing);

    res.json({
        success: true,
        message: `Customer ${existing.customerId} updated successfully in both Experiment 2 & 3 databases.`,
        registration: existing
    });
};

app.put('/api/registrations/:customerId', handleUpdate);
app.patch('/api/registrations/:customerId', handleUpdate);

// =========================================================================
// 4. DELETE / REMOVE: DELETE /api/registrations/:customerId
// =========================================================================
app.delete('/api/registrations/:customerId', (req, res) => {
    const targetId = req.params.customerId.trim().toLowerCase();
    const registrations = readJson(DB_FILE, []);
    const index = registrations.findIndex(r => String(r.customerId || r.reqId || '').trim().toLowerCase() === targetId);

    if (index === -1) {
        return res.status(404).json({ error: `Cannot delete. Customer ID '${req.params.customerId}' not found.` });
    }

    const deleted = registrations.splice(index, 1)[0];
    writeJson(DB_FILE, registrations);

    // Synchronize deletion to Exp-2 bookings.json
    syncDeleteFromExp2(targetId);

    res.json({
        success: true,
        message: `Registration for Customer ID '${deleted.customerId || deleted.reqId}' (${deleted.customerName}) has been deleted successfully from both databases.`,
        deletedCustomer: deleted
    });
});

// =========================================================================
// 5. ALTER TABLE & SCHEMA OPERATIONS: GET/POST /api/schema
// =========================================================================
app.get('/api/schema', (req, res) => {
    const schema = readJson(SCHEMA_FILE, {});
    res.json(schema);
});

app.post('/api/schema/alter', (req, res) => {
    const { action, columnName, columnLabel, columnType, defaultValue } = req.body;
    const schema = readJson(SCHEMA_FILE, { columns: [], alteredColumns: [] });
    const registrations = readJson(DB_FILE, []);

    if (action === 'ADD_COLUMN') {
        if (!columnName || !String(columnName).trim()) {
            return res.status(400).json({ error: 'Column name is required for ALTER TABLE ADD.' });
        }

        const safeName = String(columnName).trim().replace(/[^a-zA-Z0-9_]/g, '');
        if (!safeName) {
            return res.status(400).json({ error: 'Column name must contain alphanumeric characters.' });
        }

        const existsInCols = schema.columns.some(c => c.name.toLowerCase() === safeName.toLowerCase());
        if (existsInCols) {
            return res.status(409).json({ error: `Column '${safeName}' already exists in table schema.` });
        }

        const colDef = {
            name: safeName,
            label: columnLabel && String(columnLabel).trim() ? String(columnLabel).trim() : safeName,
            type: columnType || 'VARCHAR(100)',
            defaultValue: defaultValue !== undefined ? defaultValue : '',
            required: false,
            unique: false,
            isSystem: false
        };

        schema.columns.push(colDef);
        if (!Array.isArray(schema.alteredColumns)) schema.alteredColumns = [];
        schema.alteredColumns.push(colDef);

        // Backfill all existing customer records with default value
        registrations.forEach(r => {
            if (r[safeName] === undefined) {
                r[safeName] = colDef.defaultValue;
            }
        });

        writeJson(SCHEMA_FILE, schema);
        writeJson(DB_FILE, registrations);

        const generatedSql = `ALTER TABLE registrations ADD COLUMN ${safeName} ${colDef.type} DEFAULT '${colDef.defaultValue}';`;
        return res.json({
            success: true,
            message: `Successfully executed ALTER TABLE ADD COLUMN '${safeName}'`,
            sql: generatedSql,
            schema,
            registrations
        });
    }

    if (action === 'DROP_COLUMN') {
        if (!columnName) {
            return res.status(400).json({ error: 'Column name is required for ALTER TABLE DROP.' });
        }

        const targetCol = schema.columns.find(c => c.name.toLowerCase() === columnName.toLowerCase());
        if (!targetCol) {
            return res.status(404).json({ error: `Column '${columnName}' not found in table schema.` });
        }

        if (targetCol.isSystem) {
            return res.status(400).json({ error: `Cannot drop system column '${targetCol.name}'. Only user-altered columns can be dropped.` });
        }

        schema.columns = schema.columns.filter(c => c.name.toLowerCase() !== columnName.toLowerCase());
        if (Array.isArray(schema.alteredColumns)) {
            schema.alteredColumns = schema.alteredColumns.filter(c => c.name.toLowerCase() !== columnName.toLowerCase());
        }

        registrations.forEach(r => {
            delete r[targetCol.name];
        });

        writeJson(SCHEMA_FILE, schema);
        writeJson(DB_FILE, registrations);

        const generatedSql = `ALTER TABLE registrations DROP COLUMN ${targetCol.name};`;
        return res.json({
            success: true,
            message: `Successfully executed ALTER TABLE DROP COLUMN '${targetCol.name}'`,
            sql: generatedSql,
            schema,
            registrations
        });
    }

    return res.status(400).json({ error: `Unsupported alter action: '${action}'. Supported: ADD_COLUMN, DROP_COLUMN.` });
});

// =========================================================================
// 6. INTERACTIVE SQL CONSOLE RUNNER (UPDATE, DELETE, ALTER TABLE, SELECT)
// =========================================================================
app.post('/api/sql-runner', (req, res) => {
    if (!req.body || !req.body.query) {
        return res.status(400).json({ error: 'SQL query string is required.' });
    }

    const rawQuery = String(req.body.query).trim();
    const upper = rawQuery.toUpperCase();
    const registrations = readJson(DB_FILE, []);
    const schema = readJson(SCHEMA_FILE, { columns: [], alteredColumns: [] });

    // 1. UPDATE statement
    if (upper.startsWith('UPDATE')) {
        const match = rawQuery.match(/UPDATE\s+registrations\s+SET\s+(.+?)\s+WHERE\s+(.+?)(?:;|$)/i);
        if (!match) {
            return res.status(400).json({ error: 'Syntax Error in UPDATE. Example: UPDATE registrations SET phoneNumber = "9876543210" WHERE customerId = "CUST-1001";' });
        }

        const setClause = match[1];
        const whereClause = match[2];

        const whereMatch = whereClause.match(/(?:customerId|customer_id|reqId|req_id)\s*=\s*['"]?([^'";\s]+)['"]?/i);
        if (!whereMatch) {
            return res.status(400).json({ error: 'WHERE clause must specify customerId, e.g. WHERE customerId = "CUST-1001"' });
        }

        const targetId = whereMatch[1].trim().toLowerCase();
        const record = registrations.find(r => String(r.customerId || r.reqId || '').trim().toLowerCase() === targetId);

        if (!record) {
            return res.status(404).json({ error: `No customer record matches Customer ID '${whereMatch[1]}'` });
        }

        const pairs = setClause.split(',');
        let updatedFields = [];
        for (const pair of pairs) {
            const eqIdx = pair.indexOf('=');
            if (eqIdx === -1) continue;
            let k = pair.substring(0, eqIdx).trim();
            let v = pair.substring(eqIdx + 1).trim().replace(/^['"]|['"]$/g, '');

            if (k.toLowerCase() === 'phone' || k.toLowerCase() === 'phonenumber' || k.toLowerCase() === 'phone_number') {
                k = 'phoneNumber';
                v = v.replace(/\D/g, '');
                if (!/^[0-9]{10}$/.test(v)) {
                    return res.status(400).json({ error: `Phone number '${v}' must be 10 digits.` });
                }
            } else if (k.toLowerCase() === 'name' || k.toLowerCase() === 'customername' || k.toLowerCase() === 'customer_name') {
                k = 'customerName';
            } else if (k.toLowerCase() === 'dimension' || k.toLowerCase() === 'halldimension' || k.toLowerCase() === 'hall_dimension') {
                k = 'hallDimension';
            } else if (k.toLowerCase() === 'tables' || k.toLowerCase() === 'tablescount' || k.toLowerCase() === 'tables_count') {
                k = 'tablesCount';
                v = parseInt(v, 10);
            } else if (k.toLowerCase() === 'chairs' || k.toLowerCase() === 'chairscount' || k.toLowerCase() === 'chairs_count') {
                k = 'chairsCount';
                v = parseInt(v, 10);
            } else if (k.toLowerCase() === 'date' || k.toLowerCase() === 'eventdate' || k.toLowerCase() === 'event_date') {
                k = 'eventDate';
            } else if (k.toLowerCase() === 'age') {
                k = 'age';
                v = (v !== '' && v !== null && !isNaN(parseInt(v, 10))) ? parseInt(v, 10) : null;
            }

            record[k] = v;
            updatedFields.push(k);
        }

        record.updatedAt = new Date().toISOString();
        writeJson(DB_FILE, registrations);

        // Synchronize to Exp-2 (bookings.json) - standard fields only!
        syncUpdateToExp2(targetId, record);

        // Automatically update react.jsx with the updated customer!
        syncUpdateToReactJsx(record);

        return res.json({
            success: true,
            query: rawQuery,
            message: `UPDATE executed: 1 row affected. Fields updated in both databases: ${updatedFields.join(', ')}`,
            rowsAffected: 1,
            data: record
        });
    }

    // 2. DELETE statement
    if (upper.startsWith('DELETE')) {
        const match = rawQuery.match(/DELETE\s+FROM\s+registrations\s+WHERE\s+(.+?)(?:;|$)/i);
        if (!match) {
            return res.status(400).json({ error: 'Syntax Error in DELETE. Example: DELETE FROM registrations WHERE customerId = "CUST-1001";' });
        }

        const whereClause = match[1];
        const whereMatch = whereClause.match(/(?:customerId|customer_id|reqId|req_id)\s*=\s*['"]?([^'";\s]+)['"]?/i);
        if (!whereMatch) {
            return res.status(400).json({ error: 'DELETE WHERE clause must specify customerId, e.g. WHERE customerId = "CUST-1001"' });
        }

        const targetId = whereMatch[1].trim().toLowerCase();
        const index = registrations.findIndex(r => String(r.customerId || r.reqId || '').trim().toLowerCase() === targetId);

        if (index === -1) {
            return res.status(404).json({ error: `Customer ID '${whereMatch[1]}' not found. 0 rows deleted.` });
        }

        const deleted = registrations.splice(index, 1)[0];
        writeJson(DB_FILE, registrations);

        // Synchronize deletion to Exp-2 bookings.json
        syncDeleteFromExp2(targetId);

        return res.json({
            success: true,
            query: rawQuery,
            message: `DELETE executed: 1 row affected. Customer '${deleted.customerId}' deleted from both databases.`,
            rowsAffected: 1,
            deleted
        });
    }

    // 3. ALTER TABLE statement
    if (upper.startsWith('ALTER TABLE')) {
        const addMatch = rawQuery.match(/ALTER\s+TABLE\s+registrations\s+ADD\s+(?:COLUMN\s+)?([a-zA-Z0-9_]+)\s+([a-zA-Z0-9_()]+)(?:\s+DEFAULT\s+['"]?([^'";]+)['"]?)?/i);
        if (addMatch) {
            const colName = addMatch[1];
            const colType = addMatch[2];
            const defaultVal = addMatch[3] !== undefined ? addMatch[3] : '';

            if (schema.columns.some(c => c.name.toLowerCase() === colName.toLowerCase())) {
                return res.status(409).json({ error: `Column '${colName}' already exists in table.` });
            }

            const colDef = {
                name: colName,
                label: colName.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
                type: colType,
                defaultValue: defaultVal,
                required: false,
                unique: false,
                isSystem: false
            };

            schema.columns.push(colDef);
            if (!Array.isArray(schema.alteredColumns)) schema.alteredColumns = [];
            schema.alteredColumns.push(colDef);

            registrations.forEach(r => {
                if (r[colName] === undefined) r[colName] = defaultVal;
            });

            writeJson(SCHEMA_FILE, schema);
            writeJson(DB_FILE, registrations);

            return res.json({
                success: true,
                query: rawQuery,
                message: `ALTER TABLE ADD executed: Column '${colName}' added to schema.`,
                rowsAffected: registrations.length
            });
        }

        const dropMatch = rawQuery.match(/ALTER\s+TABLE\s+registrations\s+DROP\s+(?:COLUMN\s+)?([a-zA-Z0-9_]+)/i);
        if (dropMatch) {
            const colName = dropMatch[1];
            const col = schema.columns.find(c => c.name.toLowerCase() === colName.toLowerCase());
            if (!col) {
                return res.status(404).json({ error: `Column '${colName}' not found in table schema.` });
            }
            if (col.isSystem) {
                return res.status(400).json({ error: `Cannot drop system column '${col.name}'.` });
            }

            schema.columns = schema.columns.filter(c => c.name.toLowerCase() !== colName.toLowerCase());
            schema.alteredColumns = schema.alteredColumns.filter(c => c.name.toLowerCase() !== colName.toLowerCase());
            registrations.forEach(r => { delete r[col.name]; });

            writeJson(SCHEMA_FILE, schema);
            writeJson(DB_FILE, registrations);

            return res.json({
                success: true,
                query: rawQuery,
                message: `ALTER TABLE DROP executed: Column '${col.name}' removed from schema.`,
                rowsAffected: registrations.length
            });
        }

        return res.status(400).json({ error: 'Syntax Error in ALTER TABLE. Supported: ADD COLUMN <col> <type> [DEFAULT <val>], DROP COLUMN <col>' });
    }

    // 4. SELECT statement
    if (upper.startsWith('SELECT')) {
        return res.json({
            success: true,
            query: rawQuery,
            message: `SELECT executed: Returned ${registrations.length} record(s).`,
            rowsAffected: registrations.length,
            data: registrations
        });
    }

    return res.status(400).json({ error: 'Query not recognized. Supported operations: UPDATE, DELETE, ALTER TABLE, and SELECT.' });
});

// =========================================================================
// Experiment 2 Compatibility Endpoints (GET / POST / PATCH /api/bookings)
// All operate on DB_FILE (d:/Backend/exp-2/bookings.json)
// =========================================================================
app.get('/api/bookings', (req, res) => {
    const bookings = readJson(DB_FILE, []);
    res.json(bookings);
});

app.post('/api/bookings', (req, res) => {
    try {
        const newBooking = req.body || {};
        if (!newBooking.customerName || !newBooking.phoneNumber || !newBooking.hallDimension || !newBooking.eventDate) {
            return res.status(400).json({ error: 'Missing required parameters' });
        }
        const phoneStr = String(newBooking.phoneNumber || '').trim().replace(/\D/g, '');
        if (!/^[0-9]{10}$/.test(phoneStr)) {
            return res.status(400).json({ error: 'Phone number must be exactly 10 digits.' });
        }
        newBooking.phoneNumber = phoneStr;
        if (!newBooking.remarks) newBooking.remarks = 'Pending';

        const bookings = readJson(DB_FILE, []);
        const nextNum = bookings.length + 1;
        newBooking.reqId = newBooking.reqId || ('REQ-' + String(nextNum).padStart(3, '0'));
        newBooking.customerId = newBooking.customerId || newBooking.reqId;

        bookings.push(newBooking);
        writeJson(DB_FILE, bookings);

        return res.status(201).json(newBooking);
    } catch (e) {
        return res.status(400).json({ error: 'Invalid payload or server error' });
    }
});

const handleExp2StatusUpdate = (req, res) => {
    try {
        const { reqId, remarks } = req.body || {};
        if (!reqId || !remarks) {
            return res.status(400).json({ error: 'Both reqId and remarks are required.' });
        }

        const registrations = readJson(DB_FILE, []);
        const reg = registrations.find(b => (b.reqId && b.reqId === reqId) || (b.customerId && b.customerId === reqId));
        if (reg) {
            reg.remarks = remarks;
            reg.updatedAt = new Date().toISOString();
            writeJson(DB_FILE, registrations);
        }

        // Also synchronize status to Exp-2 bookings.json
        syncUpdateToExp2(reqId, { reqId, customerId: reqId, remarks, updatedAt: new Date().toISOString() });

        // Automatically update react.jsx with the updated status!
        syncUpdateToReactJsx(reg);

        return res.json({ success: true, booking: reg || { reqId, remarks } });
    } catch (e) {
        return res.status(500).json({ error: 'Failed to update booking status' });
    }
};

app.post('/api/bookings/status', handleExp2StatusUpdate);
app.patch('/api/bookings/status', handleExp2StatusUpdate);
app.post('/api/bookings/approve', handleExp2StatusUpdate);
app.patch('/api/bookings/approve', handleExp2StatusUpdate);

// Default 404 handler for unknown routes (no index file required)
app.use((req, res) => {
    res.status(404).json({
        error: 'Route not found',
        path: req.originalUrl,
        message: 'Endpoint does not exist. Visit GET / to view available API routes.'
    });
});

// Start Express Server
app.listen(PORT, () => {
    console.log(`=======================================================`);
    console.log(`🚀 Experiment 3 Express.js Backend Server running at: http://localhost:${PORT}`);
    console.log(`📌 Primary Key: Customer ID (Strictly Unique)`);
    console.log(`✨ Features: Express.js REST API with Update, Add, Delete & ALTER`);
    console.log(`=======================================================`);
});
