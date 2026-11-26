import { useState, useEffect } from "react";
import CustomerUpdateCounter, { EXP3_UPDATED_CUSTOMERS, DEFAULT_CUSTOMER } from "./react.jsx";
import "./style.css";

// Fallback customers from Experiment 3's registrations.json database (Auto-synced with latest updates)
const DEFAULT_EXP3_CUSTOMERS = Array.isArray(EXP3_UPDATED_CUSTOMERS) && EXP3_UPDATED_CUSTOMERS.length > 0
  ? EXP3_UPDATED_CUSTOMERS
  : [
      {
        customerId: "CUST-1003",
        customerName: "Rohan Verma",
        phoneNumber: "9988776655",
        email: "rohan.v@example.com",
        hallDimension: "20x12",
        tablesCount: 2,
        chairsCount: 4,
        eventDate: "2026-11-14",
        remarks: "Confirmed",
        updatedAt: "2026-11-17T18:20:00.000Z"
      }
    ];

export default function App() {
  const [customers, setCustomers] = useState(DEFAULT_EXP3_CUSTOMERS);
  const [selectedId, setSelectedId] = useState(DEFAULT_CUSTOMER?.customerId || "CUST-1003");
  const [backendStatus, setBackendStatus] = useState("checking");
  const [isUpdating, setIsUpdating] = useState(false);
  const [externalSignal, setExternalSignal] = useState(0);
  const [apiNotice, setApiNotice] = useState("");

  // Editable fields for the selected customer (Customer ID & Name are kept non-editable)
  const [formTables, setFormTables] = useState(6);
  const [formChairs, setFormChairs] = useState(8);
  const [formRemarks, setFormRemarks] = useState("Pending");
  const [formDate, setFormDate] = useState("2026-11-14");

  const activeCustomer =
    customers.find((c) => c.customerId === selectedId) || customers[0] || DEFAULT_EXP3_CUSTOMERS[0];

  // Load registered customers from Experiment 3 Express backend (Port 3001)
  useEffect(() => {
    async function fetchExp3Registrations() {
      try {
        const res = await fetch("http://localhost:3001/api/registrations");
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data) && data.length > 0) {
            // Sort by most recently updated customer
            const sorted = [...data].sort((a, b) => {
              const timeA = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
              const timeB = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
              return timeB - timeA;
            });

            setCustomers(sorted);
            const latest = sorted[0];
            setSelectedId(latest.customerId);
            setFormTables(latest.tablesCount || 2);
            setFormChairs(latest.chairsCount || 4);
            setFormRemarks(latest.remarks || "Confirmed");
            setFormDate(latest.eventDate || "2026-11-14");
            setBackendStatus("connected");
            return;
          }
        }
        setBackendStatus("offline");
      } catch (err) {
        setBackendStatus("offline");
      }
    }

    fetchExp3Registrations();

    // Listen across browser tabs for live updates from Exp-3
    let bc;
    try {
      bc = new BroadcastChannel("exp3_channel");
      bc.onmessage = (event) => {
        if (event.data && event.data.customer) {
          const updated = event.data.customer;
          setCustomers((prev) =>
            prev.map((c) => (c.customerId === updated.customerId ? { ...c, ...updated } : c))
          );
          setSelectedId(updated.customerId);
          setFormTables(updated.tablesCount || 2);
          setFormChairs(updated.chairsCount || 4);
          setFormRemarks(updated.remarks || "Confirmed");
          setFormDate(updated.eventDate || "2026-11-14");
          setExternalSignal((prev) => prev + 1);
          setApiNotice(`🔔 Live Update Received from Exp-3: ${updated.customerName} (${updated.customerId}) updated!`);
          fetchExp3Registrations();
        }
      };
    } catch (err) {}

    const handleStorage = (e) => {
      if (e.key === "exp3_last_updated_customer" && e.newValue) {
        try {
          const updated = JSON.parse(e.newValue);
          setSelectedId(updated.customerId);
          setExternalSignal((prev) => prev + 1);
          setApiNotice(`🔔 Live Storage Update: ${updated.customerName} (${updated.customerId}) updated!`);
          fetchExp3Registrations();
        } catch (err) {}
      }
    };
    window.addEventListener("storage", handleStorage);

    // Periodically sync every 3 seconds
    const interval = setInterval(fetchExp3Registrations, 3000);

    return () => {
      if (bc) bc.close();
      window.removeEventListener("storage", handleStorage);
      clearInterval(interval);
    };
  }, []);

  // When selected customer changes, sync editable form fields
  function handleCustomerSelect(id) {
    setSelectedId(id);
    const target = customers.find((c) => c.customerId === id);
    if (target) {
      setFormTables(target.tablesCount ?? 4);
      setFormChairs(target.chairsCount ?? 8);
      setFormRemarks(target.remarks || "Approved");
      setFormDate(target.eventDate || "2026-12-11");
    }
  }

  // Handle PUT update to Experiment 3 Backend API
  async function handleBackendUpdate(e) {
    e.preventDefault();
    setIsUpdating(true);
    setApiNotice("");

    const payload = {
      ...activeCustomer,
      tablesCount: Number(formTables),
      chairsCount: Number(formChairs),
      remarks: formRemarks,
      eventDate: formDate
    };

    try {
      // Send PUT request to Exp-3 REST API endpoint
      const res = await fetch(`http://localhost:3001/api/registrations/${encodeURIComponent(activeCustomer.customerId)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        setApiNotice(`Successfully updated ${activeCustomer.customerId} in Exp-3 backend!`);
      } else {
        setApiNotice(`Exp-3 PUT responded with status ${res.status}. Recorded update in React state.`);
      }
    } catch (err) {
      // Backend not running; still update state for lab demonstration
      setApiNotice(`Exp-3 Backend simulated update for ${activeCustomer.customerId} (Server offline at :3001).`);
    } finally {
      // Increment signal to update the child counter component via props/state
      setExternalSignal((prev) => prev + 1);
      setIsUpdating(false);

      // Update customer list in memory
      setCustomers((prev) =>
        prev.map((c) => (c.customerId === activeCustomer.customerId ? { ...c, ...payload } : c))
      );
    }
  }

  return (
    <main className="page-container">
      {/* Top Header */}
      <header className="page-header">
        <div className="badge-row">
          <span className="badge-exp">Experiment 4: React.js</span>
          <span className={`badge-status ${backendStatus}`}>
            {backendStatus === "connected"
              ? "🟢 Connected: Exp-3 API (:3001)"
              : backendStatus === "checking"
              ? "⚡ Checking Exp-3..."
              : "⚪ Exp-3 Offline (Demo Mode)"}
          </span>
        </div>
        <h1>Customer Dining Registration & Update Counter</h1>
        <p className="page-subtitle">
          Demonstrating React <strong>Components</strong>, <strong>Props</strong>, and <strong>State</strong> (useState)
          aligned with Experiment 3's Express.js Dining Registration backend.
        </p>

        <nav className="header-nav">
          <a href="../exp1/index.html" className="nav-link">Experiment 1</a>
          <a href="../exp-2/index.html" className="nav-link">Experiment 2</a>
          <a href="http://localhost:3001" target="_blank" rel="noreferrer" className="nav-link">
            Experiment 3 (Express API)
          </a>
          <a href="../index.html" className="nav-link">← Lab Portal</a>
        </nav>
      </header>

      {/* Main Content Grid */}
      <div className="content-grid">
        {/* Left Column: Experiment 3 Integration Form */}
        <section className="integration-card">
          <div className="card-header">
            <span className="card-tag">Experiment 3 Data & PUT API</span>
            <h2>Update Customer Registration</h2>
            <p className="card-desc">
              Customer ID and Name are strict primary keys and non-editable. Update dining requirements below to trigger the React counter.
            </p>
          </div>

          {/* Customer Selection from Exp 3 */}
          <div className="form-group">
            <label htmlFor="customer-select">Select Customer (from Exp-3 Database):</label>
            <select
              id="customer-select"
              value={activeCustomer.customerId}
              onChange={(e) => handleCustomerSelect(e.target.value)}
              className="select-input"
            >
              {customers.map((c) => (
                <option key={c.customerId} value={c.customerId}>
                  {c.customerId} — {c.customerName} ({c.remarks || "Dining"})
                </option>
              ))}
            </select>
          </div>

          <form onSubmit={handleBackendUpdate} className="update-form">
            <div className="form-row">
              <div className="form-group">
                <label>Customer ID (Non-editable):</label>
                <input
                  type="text"
                  value={activeCustomer.customerId}
                  readOnly
                  className="input-readonly font-mono"
                />
              </div>

              <div className="form-group">
                <label>Customer Name (Non-editable):</label>
                <input
                  type="text"
                  value={activeCustomer.customerName}
                  readOnly
                  className="input-readonly font-bold"
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="form-tables">Tables Required:</label>
                <input
                  id="form-tables"
                  type="number"
                  min="1"
                  max="100"
                  value={formTables}
                  onChange={(e) => setFormTables(e.target.value)}
                  className="input-field"
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="form-chairs">Chairs Required:</label>
                <input
                  id="form-chairs"
                  type="number"
                  min="1"
                  max="500"
                  value={formChairs}
                  onChange={(e) => setFormChairs(e.target.value)}
                  className="input-field"
                  required
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="form-date">Event Date:</label>
                <input
                  id="form-date"
                  type="date"
                  value={formDate}
                  onChange={(e) => setFormDate(e.target.value)}
                  className="input-field"
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="form-remarks">Status / Remarks:</label>
                <select
                  id="form-remarks"
                  value={formRemarks}
                  onChange={(e) => setFormRemarks(e.target.value)}
                  className="select-input"
                >
                  <option value="Approved">Approved</option>
                  <option value="Pending">Pending</option>
                  <option value="Confirmed">Confirmed</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={isUpdating}
              className="btn-submit"
            >
              {isUpdating ? "Saving to Exp-3..." : "💾 Save Changes (PUT to Exp-3)"}
            </button>
          </form>

          {apiNotice && <div className="api-notice">{apiNotice}</div>}
        </section>

        {/* Right Column: React CustomerUpdateCounter Component */}
        <section className="counter-column">
          <CustomerUpdateCounter
            customerName={activeCustomer.customerName}
            customerId={activeCustomer.customerId}
            hallDimension={activeCustomer.hallDimension || "20x12"}
            tablesCount={formTables ?? activeCustomer.tablesCount ?? 2}
            chairsCount={formChairs ?? activeCustomer.chairsCount ?? 4}
            remarks={formRemarks ?? activeCustomer.remarks ?? "Confirmed"}
            eventDate={formDate ?? activeCustomer.eventDate ?? "2026-11-14"}
            lastUpdated={activeCustomer.displayTime || activeCustomer.updatedAt || "Recently"}
            onUpdateSuccess={() => setExternalSignal((prev) => prev + 1)}
            externalSignal={externalSignal}
          />
        </section>
      </div>
    </main>
  );
}
