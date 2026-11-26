# Customer Dining Management System (Lab Experiments 1–4)

A full-stack dining hall reservation, layout arrangement, and customer update management system spanning Experiments 1 through 4.

## 🚀 Projects Overview

| Experiment | Technology | Description | Port / Path |
| :--- | :--- | :--- | :--- |
| **Experiment 1** | HTML5, CSS3, JavaScript | Dining reservation UI & client-side form validation | `exp1/index.html` |
| **Experiment 2** | Express.js, HTML5 Canvas | Interactive Hall Layout & Seating Configuration System | `http://localhost:3000` (`exp-2`) |
| **Experiment 3** | Express.js, REST API, JSON DB | Full CRUD Customer Dining Management & Dynamic ALTER Table | `http://localhost:3001` (`exp-3`) |
| **Experiment 4** | React 18, Vite, JSX | Real-time Customer Update Counter (`react.jsx`) with Props & State | `http://localhost:5173` (`exp4`) |

---

## 📂 Repository Structure

```text
Backend/
├── exp1/                        # Experiment 1: Client-Side Booking & UI
├── exp-2/                       # Experiment 2: Dining Layout & Booking System (Port 3000)
│   ├── bookings.json            # Exp-2 Bookings Database
│   ├── server.js                # Express Server for Exp-2
│   └── public/                  # Canvas & Presets UI
├── exp-3/                       # Experiment 3: Express.js REST API & ALTER (Port 3001)
│   ├── data/
│   │   ├── registrations.json   # Exp-3 Customer Registrations DB
│   │   └── schema.json          # Exp-3 Dynamic Schema & Altered Columns
│   ├── server.js                # Express REST API Backend
│   ├── sync-react.js            # Automated Live Sync Engine to react.jsx
│   ├── watch-and-sync.js        # Real-time Multi-DB Change Watcher
│   └── public/                  # Exp-3 Frontend Management Portal
├── exp4/                        # Experiment 4: React.js Component, Props & State (Port 5173)
│   ├── src/
│   │   ├── react.jsx            # Core CustomerUpdateCounter component (Auto-updated from DB)
│   │   ├── App.jsx              # Main React App with Exp-3 API integration
│   │   └── main.jsx             # React entry point
│   └── package.json             # Vite & React dependencies
├── express.js/                  # Express compatibility service & schema
├── index.html                   # Central Lab Navigation Portal
└── .gitignore                   # Ignored build & node_modules files
```

---

## ⚡ How to Run

### 1. Run Experiment 2 (Dining Booking & Layout System)
```bash
cd exp-2
npm install
node server.js
```
Open **`http://localhost:3000`**

### 2. Run Experiment 3 (Express REST API with ALTER Table)
```bash
cd exp-3
npm install
node server.js
```
Open **`http://localhost:3001`**

### 3. Run Experiment 4 (React Customer Update Counter)
```bash
cd exp4
npm install
npm run dev
```
Open **`http://localhost:5173`**

---

## 🌟 Key Features
- **Strict Primary Key**: Non-editable Customer ID across all experiments.
- **Real-Time `react.jsx` Synchronization**: Whenever any customer is added or updated in Exp-2 or Exp-3, `react.jsx` is automatically updated in code with the latest details and update count.
- **Dynamic ALTER Table**: Add and drop custom columns on the fly in Exp-3.
