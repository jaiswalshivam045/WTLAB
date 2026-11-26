EXPERIMENT 4 — REACT CUSTOMER UPDATE COUNTER (INTEGRATED WITH EXP-3)

This React.js project demonstrates the core concepts of Module 4 (React.js):
1. Component: CustomerUpdateCounter is a reusable functional component.
2. Props: customerName and customerId are passed from the parent App component to the child component.
3. State: useState(0) tracks the update count and re-renders the update confirmation message after each successful update.
4. Event Handling: onClick triggers handleUpdateClick(), and backend PUT updates trigger the counter state update.

EXP-3 ALIGNMENT:
- Aligned with your Experiment 3: Express.js Customer Dining Registration System.
- Default Customer: Shivam oku (Customer ID: REQ-004) from your registrations.json database.
- Backend API: Connects to http://localhost:3001/api/registrations.
- Non-Editable Keys: Customer ID (REQ-004) and Customer Name (Shivam oku) remain strictly read-only/non-editable as per Experiment 3 constraints.
- Editable Attributes: Tables count, chairs count, event date, remarks (Approved/Pending/Confirmed).
- Update Trigger: Sends PUT /api/registrations/:customerId to Experiment 3 and increments the React counter upon success.

EXPECTED MESSAGE FORMAT:
First update:
Thank you, Shivam oku (Customer ID: REQ-004)! Your details have been updated 1 time.
Second update:
Thank you, Shivam oku (Customer ID: REQ-004)! Your details have been updated 2 times.
Third update:
Thank you, Shivam oku (Customer ID: REQ-004)! Your details have been updated 3 times.

HOW TO RUN EXPERIMENT 4:
1. Open terminal in this folder (d:\Backend\exp-3\exp4 or d:\Backend\exp4).
2. Install dependencies:
   npm install
3. Start the Vite React development server:
   npm run dev
4. Open the printed Vite URL in your browser (usually http://localhost:5173).
5. (Optional) Run your Experiment 3 server in another terminal (cd ../exp-3 && npm start) to test live PUT updates with your database.

ADDITIONAL BROWSER SCRIPT (react-update-counter.js):
- Located in this folder as a standalone browser bundle.
- Can be directly loaded into any plain HTML page with window.recordSuccessfulCustomerUpdate(customer) or window.diningRecordSuccessfulUpdate(customer).
