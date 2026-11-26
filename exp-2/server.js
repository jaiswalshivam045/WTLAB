const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
const DB_FILE = path.join(__dirname, 'bookings.json');
const PUBLIC_DIR = path.join(__dirname, 'public');

// --- DATABASE INITIALIZATION ---
if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify([], null, 2), 'utf8');
}

// Helpers for Reading & Writing Bookings
function readBookings() {
    try {
        if (!fs.existsSync(DB_FILE)) return [];
        const data = fs.readFileSync(DB_FILE, 'utf8');
        const parsed = JSON.parse(data || '[]');
        return Array.isArray(parsed) ? parsed.map(b => ({
            ...b,
            reqId: b.reqId || b.customerId || '',
            customerId: b.customerId || b.reqId || ''
        })) : [];
    } catch (err) {
        console.error('Error reading bookings:', err);
        return [];
    }
}

function writeBookings(bookings, updatedBooking) {
    // Strictly write to Experiment 2's own bookings database
    fs.writeFileSync(DB_FILE, JSON.stringify(bookings, null, 2), 'utf8');

    // Automatically update react.jsx whenever ANY change is saved in bookings!
    try {
        const syncScript = path.resolve(__dirname, '../exp-3/sync-react.js');
        if (fs.existsSync(syncScript)) {
            require(syncScript).syncUpdateToReactJsx(updatedBooking);
        }
    } catch (_) {}
}

// --- EXPRESS MIDDLEWARE ---
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Disable caching headers for all API requests
app.use((req, res, next) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    next();
});

// Serve static frontend files
app.use(express.static(__dirname));
if (fs.existsSync(PUBLIC_DIR)) {
    app.use(express.static(PUBLIC_DIR));
}

// =========================================================================
// 1. GET /api/bookings - Fetch all bookings
// =========================================================================
app.get('/api/bookings', (req, res) => {
    const bookings = readBookings();
    res.json(bookings);
});

// =========================================================================
// 2. POST /api/bookings - Create a new booking
// =========================================================================
app.post('/api/bookings', (req, res) => {
    try {
        const newBooking = req.body || {};

        // Validation: Required fields
        if (!newBooking.customerName || !newBooking.phoneNumber || !newBooking.hallDimension || !newBooking.eventDate) {
            return res.status(400).json({ error: 'Missing required parameters' });
        }

        // Validation: Exactly 10 digits phone number
        const phoneStr = String(newBooking.phoneNumber || '').trim().replace(/\D/g, '');
        if (!/^[0-9]{10}$/.test(phoneStr)) {
            return res.status(400).json({ error: 'Phone number must be exactly 10 digits.' });
        }
        newBooking.phoneNumber = phoneStr;

        // Validation: Prevent past dates
        const now = new Date();
        const localYear = now.getFullYear();
        const localMonth = String(now.getMonth() + 1).padStart(2, '0');
        const localDay = String(now.getDate()).padStart(2, '0');
        const todayStr = `${localYear}-${localMonth}-${localDay}`;

        if (newBooking.eventDate < todayStr) {
            return res.status(400).json({
                error: `Cannot book past dates. Selected date (${newBooking.eventDate}) is earlier than today (${todayStr}). Please select today or a future date.`
            });
        }

        // Default status
        if (!newBooking.remarks) {
            newBooking.remarks = 'Pending';
        }

        const bookings = readBookings();

        // Generate next Request ID (e.g., REQ-001)
        const nextNum = bookings.length + 1;
        newBooking.reqId = 'REQ-' + String(nextNum).padStart(3, '0');
        if (!newBooking.customerId) {
            newBooking.customerId = newBooking.reqId;
        }

        newBooking.updatedAt = new Date().toISOString();
        bookings.push(newBooking);
        writeBookings(bookings, newBooking);

        return res.status(201).json(newBooking);
    } catch (e) {
        return res.status(400).json({ error: 'Invalid payload or server error' });
    }
});

// =========================================================================
// 3. POST / PATCH /api/bookings/status & /api/bookings/approve - Status update
// =========================================================================
const handleStatusUpdate = (req, res) => {
    try {
        const { reqId, remarks } = req.body || {};
        if (!reqId || !remarks) {
            return res.status(400).json({ error: 'Both reqId and remarks are required.' });
        }

        const bookings = readBookings();
        const booking = bookings.find(b => (b.reqId && b.reqId === reqId) || (b.customerId && b.customerId === reqId));
        if (!booking) {
            return res.status(404).json({ error: `Booking ${reqId} not found.` });
        }

        booking.remarks = remarks;
        booking.updatedAt = new Date().toISOString();
        writeBookings(bookings, booking);

        return res.json({ success: true, booking });
    } catch (e) {
        return res.status(500).json({ error: 'Failed to update booking status' });
    }
};

app.post('/api/bookings/status', handleStatusUpdate);
app.patch('/api/bookings/status', handleStatusUpdate);
app.post('/api/bookings/approve', handleStatusUpdate);
app.patch('/api/bookings/approve', handleStatusUpdate);

// =========================================================================
// Experiment 3 Compatibility Endpoints (/api/registrations)
// Operates on the exact same DB_FILE (bookings.json)
// =========================================================================
app.get('/api/registrations', (req, res) => {
    const query = (req.query.search || '').trim().toLowerCase();
    let bookings = readBookings();
    if (query) {
        bookings = bookings.filter(r =>
            String(r.customerId || r.reqId || '').toLowerCase().includes(query) ||
            String(r.customerName || '').toLowerCase().includes(query) ||
            String(r.phoneNumber || '').includes(query) ||
            String(r.email || '').toLowerCase().includes(query) ||
            String(r.remarks || '').toLowerCase().includes(query)
        );
    }
    res.json(bookings);
});

app.get('/api/registrations/:customerId', (req, res) => {
    const targetId = req.params.customerId.trim().toLowerCase();
    const bookings = readBookings();
    const item = bookings.find(r => String(r.customerId || r.reqId || '').trim().toLowerCase() === targetId);
    if (!item) {
        return res.status(404).json({ error: `Registration with Customer ID '${req.params.customerId}' not found.` });
    }
    res.json(item);
});

app.get('/api/check-id/:customerId', (req, res) => {
    const idToCheck = req.params.customerId.trim();
    const excludeId = req.query.exclude ? req.query.exclude.trim().toLowerCase() : null;
    const bookings = readBookings();
    const exists = bookings.some(r => {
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

app.post('/api/registrations', (req, res) => {
    try {
        const { customerId, customerName, phoneNumber, email, hallDimension, tablesCount, chairsCount, eventDate, remarks } = req.body;
        if (!customerId || !String(customerId).trim()) return res.status(400).json({ error: 'Customer ID is required.' });
        if (!customerName || !String(customerName).trim()) return res.status(400).json({ error: 'Customer Name is required.' });
        if (!phoneNumber) return res.status(400).json({ error: 'Phone number is required.' });
        if (!hallDimension) return res.status(400).json({ error: 'Hall Dimension is required.' });
        if (!eventDate) return res.status(400).json({ error: 'Event Date is required.' });

        const cleanPhone = String(phoneNumber).trim().replace(/\D/g, '');
        if (!/^[0-9]{10}$/.test(cleanPhone)) return res.status(400).json({ error: 'Phone number must be exactly 10 digits.' });

        const cleanCustomerId = String(customerId).trim();
        const bookings = readBookings();
        const duplicate = bookings.find(r => String(r.customerId || r.reqId || '').trim().toLowerCase() === cleanCustomerId.toLowerCase());
        if (duplicate) {
            return res.status(409).json({ error: `Duplicate Customer ID: '${cleanCustomerId}' already exists! Customer ID must be unique.` });
        }

        const now = new Date().toISOString();
        const newRecord = {
            customerId: cleanCustomerId,
            reqId: cleanCustomerId,
            customerName: String(customerName).trim(),
            phoneNumber: cleanPhone,
            email: email ? String(email).trim() : '',
            hallDimension: String(hallDimension).trim(),
            tablesCount: parseInt(tablesCount, 10) || 4,
            chairsCount: parseInt(chairsCount, 10) || 5,
            eventDate: String(eventDate).trim(),
            remarks: remarks ? String(remarks).trim() : 'Pending',
            registeredAt: now,
            updatedAt: now
        };

        bookings.push(newRecord);
        writeBookings(bookings);
        return res.status(201).json({ success: true, message: `Customer ${cleanCustomerId} registered successfully.`, registration: newRecord });
    } catch (e) {
        return res.status(500).json({ error: 'Internal server error' });
    }
});

const handleExp2UpdateReg = (req, res) => {
    const targetId = req.params.customerId.trim().toLowerCase();
    const updates = req.body;
    const bookings = readBookings();
    const index = bookings.findIndex(r => String(r.customerId || r.reqId || '').trim().toLowerCase() === targetId);

    if (index === -1) {
        return res.status(404).json({ error: `Cannot update. Registration with Customer ID '${req.params.customerId}' not found.` });
    }

    const existing = bookings[index];

    if (updates.newCustomerId && String(updates.newCustomerId).trim().toLowerCase() !== targetId) {
        const proposedId = String(updates.newCustomerId).trim();
        const conflict = bookings.find(r => String(r.customerId || r.reqId || '').trim().toLowerCase() === proposedId.toLowerCase());
        if (conflict) {
            return res.status(409).json({ error: `Cannot rename Customer ID to '${proposedId}' because it already belongs to another customer!` });
        }
        existing.customerId = proposedId;
        existing.reqId = proposedId;
    }
    if (!existing.reqId) existing.reqId = existing.customerId;

    if (updates.phoneNumber !== undefined) {
        const cleanPhone = String(updates.phoneNumber).trim().replace(/\D/g, '');
        if (!/^[0-9]{10}$/.test(cleanPhone)) return res.status(400).json({ error: 'Updated phone number must be exactly 10 digits.' });
        existing.phoneNumber = cleanPhone;
    }

    if (updates.customerName !== undefined) existing.customerName = String(updates.customerName).trim();
    if (updates.email !== undefined) existing.email = String(updates.email).trim();
    if (updates.hallDimension !== undefined) existing.hallDimension = String(updates.hallDimension).trim();
    if (updates.tablesCount !== undefined) existing.tablesCount = parseInt(updates.tablesCount, 10);
    if (updates.chairsCount !== undefined) existing.chairsCount = parseInt(updates.chairsCount, 10);
    if (updates.eventDate !== undefined) existing.eventDate = String(updates.eventDate).trim();
    if (updates.remarks !== undefined) existing.remarks = String(updates.remarks).trim();

    existing.updatedAt = new Date().toISOString();
    bookings[index] = existing;
    writeBookings(bookings);

    // Synchronize update to Experiment 3 (preserving any Exp-3 exclusive fields & altered columns)
    try {
        const EXP3_DB = path.resolve(__dirname, '../exp-3/data/registrations.json');
        if (fs.existsSync(EXP3_DB)) {
            const raw = fs.readFileSync(EXP3_DB, 'utf8');
            let registrations = [];
            try { registrations = JSON.parse(raw); } catch (_) {}
            if (Array.isArray(registrations)) {
                const target = String(targetId).trim().toLowerCase();
                const exp3Idx = registrations.findIndex(
                    r => String(r.customerId || r.reqId || '').trim().toLowerCase() === target
                );
                if (exp3Idx !== -1) {
                    const prev = registrations[exp3Idx];
                    registrations[exp3Idx] = {
                        ...prev,
                        customerName: existing.customerName,
                        phoneNumber: existing.phoneNumber,
                        hallDimension: existing.hallDimension,
                        tablesCount: existing.tablesCount,
                        chairsCount: existing.chairsCount,
                        eventDate: existing.eventDate,
                        remarks: existing.remarks,
                        email: existing.email || prev.email,
                        updatedAt: existing.updatedAt,
                        customerId: existing.customerId,
                        reqId: existing.reqId
                    };
                    fs.writeFileSync(EXP3_DB, JSON.stringify(registrations, null, 2), 'utf8');

                    // Automatically update react.jsx whenever an update occurs in Exp-2!
                    try {
                        const syncScript = path.resolve(__dirname, '../exp-3/sync-react.js');
                        if (fs.existsSync(syncScript)) {
                            require(syncScript).syncUpdateToReactJsx(registrations[exp3Idx]);
                        }
                    } catch (_) {}
                }
            }
        }
    } catch (err) {
        console.error('Failed to sync update to Exp-3:', err);
    }

    res.json({ success: true, message: `Customer ${existing.customerId} updated successfully in both databases.`, registration: existing });
};

app.put('/api/registrations/:customerId', handleExp2UpdateReg);
app.patch('/api/registrations/:customerId', handleExp2UpdateReg);

app.delete('/api/registrations/:customerId', (req, res) => {
    const targetId = req.params.customerId.trim().toLowerCase();
    const bookings = readBookings();
    const index = bookings.findIndex(r => String(r.customerId || r.reqId || '').trim().toLowerCase() === targetId);

    if (index === -1) {
        return res.status(404).json({ error: `Cannot delete. Customer ID '${req.params.customerId}' not found.` });
    }

    const deleted = bookings.splice(index, 1)[0];
    writeBookings(bookings);

    // Also delete from Exp-3
    try {
        const EXP3_DB = path.resolve(__dirname, '../exp-3/data/registrations.json');
        if (fs.existsSync(EXP3_DB)) {
            let regs = JSON.parse(fs.readFileSync(EXP3_DB, 'utf8') || '[]');
            regs = regs.filter(r => String(r.customerId || r.reqId || '').trim().toLowerCase() !== targetId);
            fs.writeFileSync(EXP3_DB, JSON.stringify(regs, null, 2), 'utf8');
        }
    } catch (_) {}

    res.json({ success: true, message: `Registration for Customer ID '${deleted.customerId || deleted.reqId}' has been deleted.`, deletedCustomer: deleted });
});

// Alter operations show ONLY in Exp-3, Exp-2 schema has 0 altered columns
app.get('/api/schema', (req, res) => {
    res.json({ columns: [], alteredColumns: [] });
});

// Fallback to serve index.html
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// Start Express Server
app.listen(PORT, () => {
    console.log(`=======================================================`);
    console.log(`🚀 Experiment 2 Express.js Backend Server running at: http://localhost:${PORT}`);
    console.log(`✨ Endpoints: GET/POST /api/bookings, PATCH /api/bookings/status`);
    console.log(`=======================================================`);
});
