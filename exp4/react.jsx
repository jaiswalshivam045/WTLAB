import React, { useState, useEffect } from "react";

/**
 * =======================================================================
 * EXPERIMENT 4: REACT.JS (Components, Props, and State)
 * File: react.jsx
 *
 * Subject: Dining Customer Registration & Update Counter
 * Aligned with: Experiment 3 (Express.js REST API Backend)
 *
 * AUTOMATICALLY UPDATED BY BACKEND ON EVERY CUSTOMER UPDATE!
 * LATEST UPDATED CUSTOMER:
 * Customer ID:   CUST-1003
 * Customer Name: Rohan Verma
 * Phone Number:  9988776655
 * Email:         rohan.v@example.com
 * Hall Dimension:20x12
 * Seating:       2 Tables x 4 Chairs (8 seats)
 * Event Date:    2026-11-14
 * Status:        Confirmed
 * Updated Time:  Nov 18, 12:03 AM (2026-11-17T18:33:26.716Z)
 * =======================================================================
 */

// -----------------------------------------------------------------------
// IN-CODE EXP-3 CUSTOMER RECORDS (Auto-updated from Exp-3)
// -----------------------------------------------------------------------
export const EXP3_UPDATED_CUSTOMERS = [
  {
    "customerId": "CUST-1003",
    "customerName": "Rohan Verma",
    "phoneNumber": "9988776655",
    "email": "rohan.v@example.com",
    "hallDimension": "20x12",
    "tablesCount": 2,
    "chairsCount": 4,
    "eventDate": "2026-11-14",
    "remarks": "Confirmed",
    "updatedAt": "2026-11-17T18:33:26.716Z",
    "displayTime": "Nov 18, 12:03 AM"
  },
  {
    "customerId": "REQ-004",
    "customerName": "Shivam oku",
    "phoneNumber": "9861006246",
    "email": "jaiswalshivm694@gmail.com",
    "hallDimension": "15x10",
    "tablesCount": 4,
    "chairsCount": 7,
    "eventDate": "2026-12-25",
    "remarks": "Approved",
    "updatedAt": "2026-11-17T18:11:57.880Z",
    "displayTime": "Nov 17, 11:41 PM"
  },
  {
    "customerId": "REQ-005",
    "customerName": "shivam",
    "phoneNumber": "7544455545",
    "email": "",
    "hallDimension": "15x10",
    "tablesCount": 4,
    "chairsCount": 6,
    "eventDate": "2026-11-20",
    "remarks": "Approved",
    "updatedAt": "2026-11-13T07:16:17.493Z",
    "displayTime": "Nov 13, 12:46 PM"
  },
  {
    "customerId": "REQ-006",
    "customerName": "mssss",
    "phoneNumber": "9988771122",
    "email": "",
    "hallDimension": "15x10",
    "tablesCount": 4,
    "chairsCount": 6,
    "eventDate": "2026-11-14",
    "remarks": "Approved",
    "updatedAt": "2026-11-13T07:03:35.376Z",
    "displayTime": "Nov 13, 12:33 PM"
  },
  {
    "customerId": "REQ-009",
    "customerName": "Aryan",
    "phoneNumber": "2435467899",
    "email": "",
    "hallDimension": "15x10",
    "tablesCount": 1,
    "chairsCount": 6,
    "eventDate": "2026-11-14",
    "remarks": "Pending",
    "updatedAt": "2026-11-13T07:00:45.864Z",
    "displayTime": "Nov 13, 12:30 PM"
  },
  {
    "customerId": "CUST-1002",
    "customerName": "Priya Patel",
    "phoneNumber": "9123456789",
    "email": "priya.patel@example.com",
    "hallDimension": "20x12",
    "tablesCount": 6,
    "chairsCount": 8,
    "eventDate": "2026-11-14",
    "remarks": "Pending",
    "updatedAt": "2026-11-13T06:55:10.603Z",
    "displayTime": "Nov 13, 12:25 PM"
  },
  {
    "customerId": "CUST-1001",
    "customerName": "Aarav Sharma",
    "phoneNumber": "9876543210",
    "email": "aarav.sharma@example.com",
    "hallDimension": "15x10",
    "tablesCount": 5,
    "chairsCount": 6,
    "eventDate": "2026-11-14",
    "remarks": "Approved",
    "updatedAt": "2026-11-13T06:45:33.073Z",
    "displayTime": "Nov 13, 12:15 PM"
  },
  {
    "customerId": "REQ-008",
    "customerName": "Aryan",
    "phoneNumber": "2435467899",
    "email": "",
    "hallDimension": "15x10",
    "tablesCount": 4,
    "chairsCount": 5,
    "eventDate": "2026-09-05",
    "remarks": "Yes",
    "updatedAt": "2026-11-17T18:33:26.727Z",
    "displayTime": "Recently"
  }
];

export const DEFAULT_CUSTOMER = EXP3_UPDATED_CUSTOMERS[0];

// -----------------------------------------------------------------------
// 1. REUSABLE CHILD COMPONENT: CustomerUpdateCounter (Props + State)
// -----------------------------------------------------------------------
export function CustomerUpdateCounter({
  customerName = "Rohan Verma",
  customerId = "CUST-1003",
  hallDimension = "20x12",
  tablesCount = 2,
  chairsCount = 4,
  remarks = "Confirmed",
  eventDate = "2026-11-14",
  lastUpdated = "Nov 18, 12:03 AM",
  onUpdateSuccess,
  externalSignal = 0
}) {
  const [updateCount, setUpdateCount] = useState(1);
  const [message, setMessage] = useState(
    `Thank you, ${customerName} (Customer ID: ${customerId})! Your details have been updated 1 time.`
  );

  useEffect(() => {
    if (externalSignal > 0) {
      setUpdateCount((previousCount) => {
        const nextCount = previousCount + 1;
        const word = nextCount === 1 ? "time" : "times";
        setMessage(
          `Thank you, ${customerName} (Customer ID: ${customerId})! Your details have been updated ${nextCount} ${word}.`
        );
        return nextCount;
      });
    }
  }, [externalSignal, customerName, customerId]);

  function handleUpdateClick() {
    if (typeof onUpdateSuccess === "function") {
      onUpdateSuccess();
    }

    const nextCount = updateCount + 1;
    setUpdateCount(nextCount);
    const word = nextCount === 1 ? "time" : "times";
    setMessage(
      `Thank you, ${customerName} (Customer ID: ${customerId})! Your details have been updated ${nextCount} ${word}.`
    );
  }

  function handleReset() {
    setUpdateCount(0);
    setMessage("");
  }

  return (
    <section className="counter-card" aria-live="polite">
      <div className="counter-header">
        <span className="counter-tag">React State &amp; Props</span>
        <h2>Customer Update Status</h2>
        <p className="counter-desc">
          Reflecting Experiment 3 customer updates in React state (<code>useState</code>) via Props.
        </p>
      </div>

      <div className="props-display">
        <div className="prop-row">
          <span className="prop-label">CUSTOMER NAME (PROP):</span>
          <span className="prop-value font-bold" style={{ color: "#0284c7" }}>
            {customerName}
          </span>
        </div>
        <div className="prop-row">
          <span className="prop-label">CUSTOMER ID (PROP - NON-EDITABLE):</span>
          <span className="prop-value font-mono" style={{ background: "#fef3c7", padding: "2px 8px", borderRadius: "4px" }}>
            {customerId}
          </span>
        </div>
        <div className="prop-row">
          <span className="prop-label">SEATING / DIMENSION:</span>
          <span className="prop-value">
            {tablesCount} Tables × {chairsCount} Chairs ({tablesCount * chairsCount} seats) • {hallDimension}
          </span>
        </div>
        <div className="prop-row">
          <span className="prop-label">STATUS &amp; EVENT DATE:</span>
          <span className="prop-value">
            <span style={{ background: "#ecfdf5", color: "#15803d", padding: "2px 8px", borderRadius: "4px", fontWeight: "bold" }}>
              {remarks}
            </span>{" "}
            • {eventDate}
          </span>
        </div>
        <div className="prop-row">
          <span className="prop-label">LAST UPDATED IN EXP-3:</span>
          <span className="prop-value font-mono" style={{ color: "#92400e", background: "#fef3c7", padding: "2px 8px", borderRadius: "4px" }}>
            🕒 {lastUpdated}
          </span>
        </div>
        <div className="prop-row count-highlight">
          <span className="prop-label">UPDATE COUNT (REACT STATE):</span>
          <span className="prop-badge">{updateCount}</span>
        </div>
      </div>

      <div className="counter-actions">
        <button
          type="button"
          className="btn-update"
          onClick={handleUpdateClick}
        >
          🔄 Demonstrate Update Message
        </button>
        {updateCount > 0 && (
          <button
            type="button"
            className="btn-reset"
            onClick={handleReset}
          >
            Reset Count
          </button>
        )}
      </div>

      {message && (
        <div className="message-box">
          <div className="message-icon">✓</div>
          <p className="message-text">{message}</p>
        </div>
      )}
    </section>
  );
}

// Default export
export default CustomerUpdateCounter;
