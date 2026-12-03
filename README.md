# 🏢 ApartConnect — Apartment Management System

Welcome to **ApartConnect**, a modern web application designed to simplify society administration, streamline financial statements, automate water bill distributions, manage facility bookings, and secure gate operations.

---

## 👥 Stakeholder Role Guides

### 1. 👑 Super Admin / Admin (Association Body & Committee Members)
Admins manage society operations, system configurations, and financial audits.
*   **System Setup & society profile**: Set the society name, address, default fees (Maintenance, Parking, Clubhouse), and operations toggles.
*   **Operations Controls**: Instantly enable/disable **Visitor Passes**, **Helpdesk Tickets**, **Facility Bookings**, and **Finance Sheets** visibility for residents.
*   **Flats & User Directory**: Register flats, specify dimensions, assign owners/tenants, and update resident profiles.
*   **Monthly Maintenance Billing Sheet**: 
    *   Generate bills choosing to charge maintenance **Equally** (flat rate) or **By Flat Size** (per sqft).
    *   Charge water **Fixed** or **Dynamically** (automatically parsed from water meter consumption and tanker costs).
    *   Inline edit generated charges for individual flats.
    *   Click **Record Payment** to record offline Cash, Cheque, or NEFT bank transfers directly.
*   **Expense & Asset Tracker**: Add society expenses by category, approve entries, and declare cash/bank balances.
*   **Financial Reports**: View dynamically compiled Monthly and Yearly Statements of Accounts including income breakdowns, category-wise expenditure, surplus/deficit, net liquid assets, and month-by-month financial breakouts.

---

### 2. 🏡 Owners & Tenants (Residents)
Residents manage their flats, view dues, request access cards, and book facilities.
*   **Dashboard & Notices**: View official notice board updates, pinned notifications, and key metrics.
*   **Current Dues & Billing**: Check current monthly invoices. Pay instantly via UPI, NEFT, or Cards, or view historical transaction IDs and receipts.
*   **Visitor Passes**: Pre-register incoming guests, delivery personnel, or services. Generate a secure **QR Pass** or **One-Time Password (OTP)** to share with the guest.
*   **Helpdesk Tickets**: Raise plumbing, electrical, carpentry, or general tickets. Attach photos, set priority levels, pick preferred time slots, track progress, and communicate with assigned technicians.
*   **Facility Bookings**: Book amenities (Pool, Gym, Tennis Court, Clubhouse, Badminton Court, Party Hall) dynamically, viewing hourly availability.
*   **Society Financial Transparency**: If allowed by the admin, view monthly/yearly balance sheets, revenues, and expense distributions.

---

### 3. 🚪 Security Guard
Security guards monitor gates and validate entry credentials.
*   **Visitor Gate Validation**: Search visitors by name/phone or scan their QR Pass / enter their OTP.
*   **Access Verification**: Instantly confirm visitor status, flat number, and pre-approval status. Approve or deny entry, recording arrival and departure timestamps.

---

### 4. 🔧 Technicians (Electrician, Plumber, Housekeeping, etc.)
Technicians resolve maintenance logs and report resolutions.
*   **My Tickets**: View a customized queue of tickets assigned by the administrator.
*   **Resolution Log**: Update progress bar levels, input technician notes, record resolution remarks, and mark tickets as **Resolved**.

---

### 5. 🔍 Auditors & Treasurers (Financial Committee)
Treasurers and auditors audit the society account ledger.
*   **Ledger Verification**: Access Yearly/Monthly statements of accounts.
*   **Statement Audits**: Input reserve sinking fund balances, verify bank statements against collected maintenance dues, and analyze category-wise expenditures.

---

### 6. 🚗 Visitors (Guests, Delivery Personnel, Service Providers)
Visitors navigate entry smoothly.
*   **Gate Clearance**: Present the QR code or share the 6-digit OTP received from the resident to the security guard at the gate for instant, contactless approval.

---

## 🛠️ Getting Started & Running the App

### Prerequisites
*   Python 3.8+ (for Backend)
*   Node.js 16+ (for Frontend)

### 1. Running the Backend Server
```bash
# Navigate to the root directory
cd ApartmentManagement

# Start the uvicorn API server on port 8000
python -m uvicorn backend.main:app --port 8000 --reload
```

### 2. Running the Frontend Server
```bash
# Navigate to the frontend directory
cd ApartmentManagement/frontend

# Install dependencies (on first run)
npm install

# Start the Vite development server
npm run dev
```
Open [http://localhost:5173](http://localhost:5173) in your browser.
