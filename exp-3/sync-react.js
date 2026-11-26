const fs = require('fs');
const path = require('path');

const EXP3_DB = path.resolve(__dirname, 'data', 'registrations.json');
const EXP2_DB = path.resolve(__dirname, '..', 'exp-2', 'bookings.json');
const EXPRESS_JS_DB = path.resolve(__dirname, '..', 'express.js', 'registrations.json');

function getLatestCustomer() {
  let allCustomers = [];

  const dbSources = [EXP3_DB, EXP2_DB, EXPRESS_JS_DB];
  dbSources.forEach((dbFile) => {
    if (fs.existsSync(dbFile)) {
      try {
        const data = JSON.parse(fs.readFileSync(dbFile, 'utf8') || '[]');
        if (Array.isArray(data)) {
          data.forEach((item) => {
            const id = item.customerId || item.reqId;
            if (!id) return;
            const exists = allCustomers.find((c) => (c.customerId || c.reqId) === id);
            if (!exists) {
              allCustomers.push(item);
            } else if (new Date(item.updatedAt || 0) > new Date(exists.updatedAt || 0)) {
              Object.assign(exists, item);
            }
          });
        }
      } catch (_) {}
    }
  });

  if (allCustomers.length === 0) return null;

  allCustomers.sort((a, b) => {
    const tA = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
    const tB = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
    return tB - tA;
  });

  return { latest: allCustomers[0], all: allCustomers };
}

let lastSyncedHash = '';
const customerSnapshots = new Map();
let isInitialized = false;

function detectChangedCustomer(allCustomers) {
  let changed = null;
  allCustomers.forEach((c) => {
    const id = c.customerId || c.reqId;
    if (!id) return;
    const sig = `${c.customerName || ''}|${c.phoneNumber || ''}|${c.tablesCount || ''}|${c.chairsCount || ''}|${c.hallDimension || ''}|${c.eventDate || ''}|${c.remarks || ''}|${c.updatedAt || ''}`;
    if (isInitialized && customerSnapshots.has(id) && customerSnapshots.get(id) !== sig) {
      changed = c;
    }
    customerSnapshots.set(id, sig);
  });
  isInitialized = true;
  return changed;
}

function syncUpdateToReactJsx(providedCustomer) {
  try {
    const res = getLatestCustomer();
    if (!res || !res.latest) return;

    const changed = detectChangedCustomer(res.all);
    let target = providedCustomer && (providedCustomer.customerId || providedCustomer.reqId)
      ? providedCustomer
      : (changed || res.latest);

    if (changed && !target.updatedAt) {
      target.updatedAt = new Date().toISOString();
    }
    const registrations = res.all;

    const customerId = String(target.customerId || target.reqId || 'REQ-005').trim();
    const customerName = String(target.customerName || 'shivam').trim();
    const phoneNumber = String(target.phoneNumber || '').trim();
    const email = String(target.email || '').trim();
    const hallDimension = String(target.hallDimension || '15x10').trim();
    const tablesCount = parseInt(target.tablesCount, 10) || 4;
    const chairsCount = parseInt(target.chairsCount, 10) || 6;
    const remarks = String(target.remarks || 'Approved').trim();
    const eventDate = String(target.eventDate || '2026-11-20').trim();
    const updatedAt = target.updatedAt || new Date().toISOString();
    const displayTime =
      new Date(updatedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) +
      ', ' +
      new Date(updatedAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

    const currentHash = `${customerId}|${customerName}|${tablesCount}|${chairsCount}|${remarks}|${eventDate}|${updatedAt}`;
    if (currentHash === lastSyncedHash) return;
    lastSyncedHash = currentHash;

    const sortedList = [target, ...registrations.filter((r) => (r.customerId || r.reqId) !== customerId)];

    const customersJson = JSON.stringify(
      sortedList.map((c) => ({
        customerId: c.customerId || c.reqId || '',
        customerName: c.customerName || '',
        phoneNumber: c.phoneNumber || '',
        email: c.email || '',
        hallDimension: c.hallDimension || '15x10',
        tablesCount: parseInt(c.tablesCount, 10) || 4,
        chairsCount: parseInt(c.chairsCount, 10) || 6,
        eventDate: c.eventDate || '',
        remarks: c.remarks || 'Approved',
        updatedAt: c.updatedAt || new Date().toISOString(),
        displayTime: c.updatedAt
          ? new Date(c.updatedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) +
            ', ' +
            new Date(c.updatedAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
          : 'Recently'
      })),
      null,
      2
    );

    let content = '';
    content += 'import React, { useState, useEffect } from "react";\n\n';
    content += '/**\n';
    content += ' * =======================================================================\n';
    content += ' * EXPERIMENT 4: REACT.JS (Components, Props, and State)\n';
    content += ' * File: react.jsx\n';
    content += ' *\n';
    content += ' * Subject: Dining Customer Registration & Update Counter\n';
    content += ' * Aligned with: Experiment 3 (Express.js REST API Backend)\n';
    content += ' *\n';
    content += ' * AUTOMATICALLY UPDATED BY BACKEND ON EVERY CUSTOMER UPDATE!\n';
    content += ' * LATEST UPDATED CUSTOMER:\n';
    content += ' * Customer ID:   ' + customerId + '\n';
    content += ' * Customer Name: ' + customerName + '\n';
    content += ' * Phone Number:  ' + phoneNumber + '\n';
    content += ' * Email:         ' + email + '\n';
    content += ' * Hall Dimension:' + hallDimension + '\n';
    content += ' * Seating:       ' + tablesCount + ' Tables x ' + chairsCount + ' Chairs (' + (tablesCount * chairsCount) + ' seats)\n';
    content += ' * Event Date:    ' + eventDate + '\n';
    content += ' * Status:        ' + remarks + '\n';
    content += ' * Updated Time:  ' + displayTime + ' (' + updatedAt + ')\n';
    content += ' * =======================================================================\n';
    content += ' */\n\n';

    content += '// -----------------------------------------------------------------------\n';
    content += '// IN-CODE EXP-3 CUSTOMER RECORDS (Auto-updated from Exp-3)\n';
    content += '// -----------------------------------------------------------------------\n';
    content += 'export const EXP3_UPDATED_CUSTOMERS = ' + customersJson + ';\n\n';
    content += 'export const DEFAULT_CUSTOMER = EXP3_UPDATED_CUSTOMERS[0];\n\n';

    content += '// -----------------------------------------------------------------------\n';
    content += '// 1. REUSABLE CHILD COMPONENT: CustomerUpdateCounter (Props + State)\n';
    content += '// -----------------------------------------------------------------------\n';
    content += 'export function CustomerUpdateCounter({\n';
    content += '  customerName = "' + customerName + '",\n';
    content += '  customerId = "' + customerId + '",\n';
    content += '  hallDimension = "' + hallDimension + '",\n';
    content += '  tablesCount = ' + tablesCount + ',\n';
    content += '  chairsCount = ' + chairsCount + ',\n';
    content += '  remarks = "' + remarks + '",\n';
    content += '  eventDate = "' + eventDate + '",\n';
    content += '  lastUpdated = "' + displayTime + '",\n';
    content += '  onUpdateSuccess,\n';
    content += '  externalSignal = 0\n';
    content += '}) {\n';
    content += '  const [updateCount, setUpdateCount] = useState(1);\n';
    content += '  const [message, setMessage] = useState(\n';
    content += '    `Thank you, ${customerName} (Customer ID: ${customerId})! Your details have been updated 1 time.`\n';
    content += '  );\n\n';

    content += '  useEffect(() => {\n';
    content += '    if (externalSignal > 0) {\n';
    content += '      setUpdateCount((previousCount) => {\n';
    content += '        const nextCount = previousCount + 1;\n';
    content += '        const word = nextCount === 1 ? "time" : "times";\n';
    content += '        setMessage(\n';
    content += '          `Thank you, ${customerName} (Customer ID: ${customerId})! Your details have been updated ${nextCount} ${word}.`\n';
    content += '        );\n';
    content += '        return nextCount;\n';
    content += '      });\n';
    content += '    }\n';
    content += '  }, [externalSignal, customerName, customerId]);\n\n';

    content += '  function handleUpdateClick() {\n';
    content += '    if (typeof onUpdateSuccess === "function") {\n';
    content += '      onUpdateSuccess();\n';
    content += '    }\n\n';
    content += '    const nextCount = updateCount + 1;\n';
    content += '    setUpdateCount(nextCount);\n';
    content += '    const word = nextCount === 1 ? "time" : "times";\n';
    content += '    setMessage(\n';
    content += '      `Thank you, ${customerName} (Customer ID: ${customerId})! Your details have been updated ${nextCount} ${word}.`\n';
    content += '    );\n';
    content += '  }\n\n';

    content += '  function handleReset() {\n';
    content += '    setUpdateCount(0);\n';
    content += '    setMessage("");\n';
    content += '  }\n\n';

    content += '  return (\n';
    content += '    <section className="counter-card" aria-live="polite">\n';
    content += '      <div className="counter-header">\n';
    content += '        <span className="counter-tag">React State &amp; Props</span>\n';
    content += '        <h2>Customer Update Status</h2>\n';
    content += '        <p className="counter-desc">\n';
    content += '          Reflecting Experiment 3 customer updates in React state (<code>useState</code>) via Props.\n';
    content += '        </p>\n';
    content += '      </div>\n\n';

    content += '      <div className="props-display">\n';
    content += '        <div className="prop-row">\n';
    content += '          <span className="prop-label">CUSTOMER NAME (PROP):</span>\n';
    content += '          <span className="prop-value font-bold" style={{ color: "#0284c7" }}>\n';
    content += '            {customerName}\n';
    content += '          </span>\n';
    content += '        </div>\n';
    content += '        <div className="prop-row">\n';
    content += '          <span className="prop-label">CUSTOMER ID (PROP - NON-EDITABLE):</span>\n';
    content += '          <span className="prop-value font-mono" style={{ background: "#fef3c7", padding: "2px 8px", borderRadius: "4px" }}>\n';
    content += '            {customerId}\n';
    content += '          </span>\n';
    content += '        </div>\n';
    content += '        <div className="prop-row">\n';
    content += '          <span className="prop-label">SEATING / DIMENSION:</span>\n';
    content += '          <span className="prop-value">\n';
    content += '            {tablesCount} Tables × {chairsCount} Chairs ({tablesCount * chairsCount} seats) • {hallDimension}\n';
    content += '          </span>\n';
    content += '        </div>\n';
    content += '        <div className="prop-row">\n';
    content += '          <span className="prop-label">STATUS &amp; EVENT DATE:</span>\n';
    content += '          <span className="prop-value">\n';
    content += '            <span style={{ background: "#ecfdf5", color: "#15803d", padding: "2px 8px", borderRadius: "4px", fontWeight: "bold" }}>\n';
    content += '              {remarks}\n';
    content += '            </span>{" "}\n';
    content += '            • {eventDate}\n';
    content += '          </span>\n';
    content += '        </div>\n';
    content += '        <div className="prop-row">\n';
    content += '          <span className="prop-label">LAST UPDATED IN EXP-3:</span>\n';
    content += '          <span className="prop-value font-mono" style={{ color: "#92400e", background: "#fef3c7", padding: "2px 8px", borderRadius: "4px" }}>\n';
    content += '            🕒 {lastUpdated}\n';
    content += '          </span>\n';
    content += '        </div>\n';
    content += '        <div className="prop-row count-highlight">\n';
    content += '          <span className="prop-label">UPDATE COUNT (REACT STATE):</span>\n';
    content += '          <span className="prop-badge">{updateCount}</span>\n';
    content += '        </div>\n';
    content += '      </div>\n\n';

    content += '      <div className="counter-actions">\n';
    content += '        <button\n';
    content += '          type="button"\n';
    content += '          className="btn-update"\n';
    content += '          onClick={handleUpdateClick}\n';
    content += '        >\n';
    content += '          🔄 Demonstrate Update Message\n';
    content += '        </button>\n';
    content += '        {updateCount > 0 && (\n';
    content += '          <button\n';
    content += '            type="button"\n';
    content += '            className="btn-reset"\n';
    content += '            onClick={handleReset}\n';
    content += '          >\n';
    content += '            Reset Count\n';
    content += '          </button>\n';
    content += '        )}\n';
    content += '      </div>\n\n';

    content += '      {message && (\n';
    content += '        <div className="message-box">\n';
    content += '          <div className="message-icon">✓</div>\n';
    content += '          <p className="message-text">{message}</p>\n';
    content += '        </div>\n';
    content += '      )}\n';
    content += '    </section>\n';
    content += '  );\n';
    content += '}\n\n';

    content += '// Default export\n';
    content += 'export default CustomerUpdateCounter;\n';

    const targetPaths = [
      path.resolve(__dirname, 'exp4', 'react.jsx'),
      path.resolve(__dirname, 'exp4', 'src', 'react.jsx'),
      path.resolve(__dirname, '..', 'exp4', 'react.jsx'),
      path.resolve(__dirname, '..', 'exp4', 'src', 'react.jsx')
    ];

    targetPaths.forEach((p) => {
      try {
        if (fs.existsSync(path.dirname(p))) {
          fs.writeFileSync(p, content, 'utf8');
        }
      } catch (_) {}
    });

    console.log(`[Auto-Sync] react.jsx successfully updated with customer ${customerId} (${customerName})!`);
  } catch (err) {
    console.error('[Auto-Sync] Error updating react.jsx:', err.message);
  }
}

// Execute sync
syncUpdateToReactJsx();

module.exports = { syncUpdateToReactJsx, getLatestCustomer };
