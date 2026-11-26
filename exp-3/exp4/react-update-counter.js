(function () {
  "use strict";

  // Experiment 4: React props pass customer details; useState tracks successful updates.
  // Customized for Experiment 3: Express.js Customer Dining Registration System.
  const h = React.createElement;

  function ordinal(number) {
    const mod100 = number % 100;
    if (mod100 >= 11 && mod100 <= 13) return number + "th";
    switch (number % 10) {
      case 1: return number + "st";
      case 2: return number + "nd";
      case 3: return number + "rd";
      default: return number + "th";
    }
  }

  function CustomerUpdateCounter(props) {
    const storageKey = "dining-update-count-" + (props.customerId || "unknown");

    // Close the React popup AND hide its fixed full-screen overlay.
    // Hiding only the component leaves the blurred backdrop covering the page.
    function closePopup() {
      setIsOpen(false);
      const panel = document.getElementById("reactUpdateCounterPanel");
      if (panel) panel.style.display = "none";
    }

    const [count, setCount] = React.useState(function () {
      try {
        return Number(
          localStorage.getItem(storageKey) ||
          localStorage.getItem("venuevista-update-count-" + (props.customerId || "unknown")) ||
          0
        );
      } catch (error) {
        return 0;
      }
    });

    const [lastSignal, setLastSignal] = React.useState(0);
    const [isOpen, setIsOpen] = React.useState(false);

    React.useEffect(function () {
      const signal = Number(props.updateSignal || 0);
      if (signal <= lastSignal) return;

      setLastSignal(signal);
      setCount(function (previousCount) {
        const nextCount = previousCount + 1;
        try {
          localStorage.setItem(storageKey, String(nextCount));
        } catch (error) {}
        return nextCount;
      });
      setIsOpen(true);
    }, [props.updateSignal, props.customerId, lastSignal]);

    if (!isOpen) return null;

    return h("div", {
        role: "dialog",
        "aria-modal": "true",
        "aria-labelledby": "dining-update-title",
        className: "dining-update-dialog vv-update-dialog",
        onClick: function (event) {
          if (event.target === event.currentTarget) closePopup();
        }
      },
      h("div", { className: "dining-update-card vv-update-card" },
        h("div", { className: "dining-update-icon vv-update-icon", "aria-hidden": "true" },
          h("svg", { width: "28", height: "28", viewBox: "0 0 24 24", fill: "none" },
            h("path", { d: "M5 12.5l4.2 4.2L19 7", stroke: "currentColor", strokeWidth: "2.2", strokeLinecap: "round", strokeLinejoin: "round" })
          )
        ),
        h("h2", { id: "dining-update-title", className: "dining-update-title vv-update-title" }, "Registration Update Successful"),
        h("p", { className: "dining-update-subtitle vv-update-subtitle" }, "Customer dining registration details have been saved in Express.js backend."),
        h("div", { className: "dining-update-customer vv-update-customer" },
          h("div", { className: "dining-update-label vv-update-label" }, "EXPERIMENT 3 CUSTOMER"),
          h("div", { className: "dining-update-name vv-update-name" }, props.customerName || "Customer"),
          h("div", { className: "dining-update-id vv-update-id" }, "Customer ID: " + (props.customerId || "—"))
        ),
        h("p", { className: "dining-update-message vv-update-message" },
          "Thank you, ", props.customerName || "Customer", "! Your dining registration details have been updated for the ",
          h("strong", null, ordinal(count)), " time."
        ),
        h("button", {
          type: "button",
          className: "dining-update-close vv-update-close",
          onClick: closePopup
        }, "Continue")
      )
    );
  }

  let root = null;
  let updateSignal = 0;

  function renderCounter(customer) {
    const panel = document.getElementById("reactUpdateCounterPanel");
    const mountNode = document.getElementById("reactUpdateCounterRoot");
    if (!panel || !mountNode || !window.React || !window.ReactDOM) return;

    panel.style.display = "flex";
    if (!root) root = ReactDOM.createRoot(mountNode);

    root.render(React.createElement(CustomerUpdateCounter, {
      key: customer.customerId || "unknown",
      customerName: customer.customerName || "",
      customerId: customer.customerId || "",
      updateSignal: updateSignal
    }));
  }

  // Primary handler for Experiment 3
  window.recordSuccessfulCustomerUpdate = function (customer) {
    updateSignal += 1;
    renderCounter({
      customerName: customer && customer.customerName,
      customerId: customer && customer.customerId
    });
  };

  // Aliases for convenience and backward compatibility with friend's script
  window.diningRecordSuccessfulUpdate = window.recordSuccessfulCustomerUpdate;
  window.venueVistaRecordSuccessfulUpdate = window.recordSuccessfulCustomerUpdate;

  // Scoped styling for popup dialog
  const style = document.createElement("style");
  style.textContent = `
    .dining-update-dialog, .vv-update-dialog {
      width: 100%;
      display: flex;
      justify-content: center;
      align-items: center;
    }
    .dining-update-card, .vv-update-card {
      box-sizing: border-box;
      width: 100%;
      max-width: 460px;
      padding: 30px;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 20px;
      box-shadow: 0 24px 80px rgba(15, 23, 42, 0.28);
      color: #0f172a;
      text-align: center;
      font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
      animation: diningUpdateIn .18s ease-out;
    }
    .dining-update-icon, .vv-update-icon {
      width: 58px;
      height: 58px;
      margin: 0 auto 16px;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 50%;
      background: #ecfdf5;
      color: #15803d;
    }
    .dining-update-title, .vv-update-title {
      margin: 0 0 8px;
      color: #0f172a;
      font-size: 24px;
      font-weight: 750;
      letter-spacing: -0.4px;
    }
    .dining-update-subtitle, .vv-update-subtitle {
      margin: 0 0 20px;
      color: #64748b;
      font-size: 14px;
      line-height: 1.5;
    }
    .dining-update-customer, .vv-update-customer {
      padding: 16px;
      margin-bottom: 16px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      text-align: left;
    }
    .dining-update-label, .vv-update-label {
      margin-bottom: 6px;
      color: #0284c7;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 1px;
    }
    .dining-update-name, .vv-update-name {
      color: #0f172a;
      font-size: 17px;
      font-weight: 700;
    }
    .dining-update-id, .vv-update-id {
      margin-top: 4px;
      color: #64748b;
      font-size: 13px;
      font-family: 'JetBrains Mono', monospace;
    }
    .dining-update-message, .vv-update-message {
      margin: 0 0 22px;
      color: #334155;
      font-size: 15px;
      line-height: 1.7;
    }
    .dining-update-message strong {
      color: #0f172a;
    }
    .dining-update-close, .vv-update-close {
      width: 100%;
      padding: 13px 18px;
      border: 0;
      border-radius: 10px;
      background: #0284c7;
      color: #ffffff;
      font-size: 14px;
      font-weight: 700;
      cursor: pointer;
      transition: background 0.15s ease, transform 0.1s ease;
    }
    .dining-update-close:hover, .vv-update-close:hover {
      background: #0369a1;
      transform: translateY(-1px);
    }
    @keyframes diningUpdateIn {
      from { opacity: 0; transform: translateY(8px) scale(0.985); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }
    @media (max-width: 520px) {
      .dining-update-card, .vv-update-card {
        padding: 24px 20px;
        border-radius: 16px;
      }
      .dining-update-title, .vv-update-title {
        font-size: 21px;
      }
    }
  `;
  document.head.appendChild(style);
})();
