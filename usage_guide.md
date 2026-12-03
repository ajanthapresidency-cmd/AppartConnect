# 📖 ApartConnect — Comprehensive Usage Guide

Welcome to the **ApartConnect** usage guide. This guide explains how **Administrators (Admins/Super Admins)**, **Homeowners (Owners)**, and **Tenants** can use the application to manage society affairs, financials, and utilities.

---

## 🗂️ Table of Contents
1. [Initial System Setup (First Time Admin)](#1-initial-system-setup-first-time-admin)
2. [Admin Operations Guide](#2-admin-operations-guide)
   * [Flat & Occupancy Management](#flat--occupancy-management)
   * [Water Utility Accounting (Step-by-Step)](#water-utility-accounting-step-by-step)
   * [Recording Expenses & Financials](#recording-expenses--financials)
3. [Resident Operations Guide (Owner & Tenant)](#3-resident-operations-guide-owner--tenant)
   * [Login & Profile Setup](#login--profile-setup)
   * [Reviewing & Paying Dues](#reviewing--paying-dues)
   * [Smart Visitor Entry (Gate Passes)](#smart-visitor-entry-gate-passes)
   * [Raising Maintenance Helpdesk Tickets](#raising-maintenance-helpdesk-tickets)
   * [Booking Amenities](#booking-amenities)
4. [Roles & Permissions Reference Matrix](#4-roles--permissions-reference-matrix)

---

## 1. Initial System Setup (First Time Admin)

When the application is run for the first time on a blank database, it loads in **Setup Wizard Mode**. 

### Step 1: Administrative Details
1. Enter your **Full Name**, **Mobile Number** (this is critical; it will be your login identifier), and **Email**.
2. Provide the **Community Name**, **Address**, and **City** (e.g., *Green Valley Heights, Bangalore*).
3. Click **Next**.

### Step 2: Define Blocks / Towers
1. Input your building blocks (e.g., *Block A*, *Block B*).
2. Use **+ Add Block** to configure multiple towers.
3. Click **Next**.

### Step 3: Configure Floors and Flats
1. Select a block from the left menu.
2. Define the number of **Floors** and **Flats per Floor**.
3. Click **Regenerate Grid** to automatically construct the flats (e.g., `101`, `102`, `201`).
4. > [!TIP]
   > **Smart Suggestion Pattern**: Type your custom prefix in the first flat input (e.g. change `101` to `A-101`). ApartConnect will automatically suggest and update all other units in the grid following that naming convention!
5. Click **Finish & Save**.

---

## 2. Admin Operations Guide

Access the Admin Panel by logging in and navigating to the admin route or clicking the **Admin Portal** icon at the top of the interface.

### Flat & Occupancy Management
1. Navigate to **Owners & Flats** in the sidebar.
2. Select a flat to edit its details.
3. Assign **Owners** and **Tenants** by inputting their names and phone numbers.
4. Toggle **Is Occupied** state (vacant flats will automatically skip water/utility pro-rata surcharge updates).

---

### Water Utility Accounting (Step-by-Step)
ApartConnect distributes unmetered water losses (leakages, common water usage, pipe damage) pro-rata based on individual consumption.

```mermaid
graph TD
    A[Admin logs Water Tanker/Municipal Cost] --> C[Engine calculates Cost per KL]
    B[Admin logs Flat Meter Readings] --> D[Engine calculates Total Metered Consumption]
    C & D --> E[Engine computes Unmetered Loss Difference]
    E --> F[Difference distributed pro-rata to active flats]
    F --> G[Dynamic water charges loaded into resident dues]
```

#### Step 1: Log Monthly Water Supplies
1. Navigate to **Water Mgmt** ➔ Click **Add Supply**.
2. Select your supply source (e.g., *Municipal Corp* or *Private Tankers*).
3. Input the **Quantity (in KL)**, the **Rate per KL (₹)**, and any **Invoice Reference**.
4. Click **Submit**.

#### Step 2: Enter Flat Meter Readings
1. Click **Add Reading**.
2. Select the flat's meter number (e.g., *WM-101*).
3. Input the **Previous Reading** and the **Current Reading**.
4. Click **Submit**.

#### Step 3: Review and Generate Invoices
1. The **Water Dashboard** automatically calculates the billing variables:
   * **Effective Cost per KL** = `Total Water Cost / Total Water Supplied`
   * **Water Difference (Loss)** = `Total Supply - Total Individual Metered Consumption`
   * **Flat Difference Share** = `Flat Consumption / Total Consumption * Water Difference`
   * **Final Flat Charge** = `(Metered Consumption + Difference Share) * Cost per KL`
2. Scroll to the **Bill Distribution** table to audit individual charges before billing.

---

### Recording Expenses & Financials
1. Go to **Expenses** in the sidebar.
2. Click **+ Add Expense**.
3. Select a category (*Salary, Utilities, Repairs, AMC, Security*, etc.), input the **Amount**, **Description**, **Vendor Name**, **Invoice Number**, and **Date**.
4. These entries feed directly into the **Yearly Statement** dashboard, which provides graphic representations of society income, total expenditures, and monthly surplus metrics.

---

## 3. Resident Operations Guide (Owner & Tenant)

### Login & Profile Setup
1. Open the application.
2. Enter your registered **Mobile Number**.
3. Use the **preview OTP** provided in the simulated prompt (or SMS in production) to sign in.

---

### Reviewing & Paying Dues
1. Go to the **Payments** tab.
2. Review **📋 Current Dues** for the month. Charges are broken down into:
   * **Maintenance Fees** (fixed base)
   * **Water Charges** (dynamic based on your meter + pro-rata share of losses)
   * **Parking / Clubhouse Fees** (fixed configuration)
3. Click **Pay Now** next to any pending bill.
4. Select your preferred channel (UPI, NEFT, Card, Cash) and click **Pay** to simulate secure settlement.
5. Access your historical payments under the **🕒 History** sub-tab.

---

### Smart Visitor Entry (Gate Passes)
To pre-approve guests (delivery agents, visitors, cabs):
1. Go to the **Visitors** tab on your bottom navigation bar.
2. Click **+ Pre-Approve**.
3. Enter visitor name, phone number, vehicle details, purpose, and expected arrival window.
4. Select **Pre-Approve** ➔ click **Register**.
5. > [!IMPORTANT]
   > You will receive a secure **OTP code** and a clickable **QR Pass link**. Share this with your visitor. The security guard can scan/enter this at the gate for instant, seamless entry.

---

### Raising Maintenance Helpdesk Tickets
If you require support or have a grievance (plumbing leaks, electrical fuse, common area damage):
1. Go to **Tickets** ➔ Click **Raise New Ticket** (or **🔧** icon).
2. Choose a category (*Plumbing, Electrical, Carpentry, Painting*, etc.), add a **Title**, **Description**, **Location**, **Priority** (Low, Medium, High), and **Preferred Time Slot**.
3. Submit the ticket. You can track status progress and add resolution notes directly inside the ticket detail view.

---

### Booking Amenities
To rent shared resources like the Clubhouse, Party Hall, Gym, or Swimming Pool:
1. Navigate to **Amenities**.
2. Select an amenity to view details (hourly rates, opening/closing hours, capacity status).
3. Select your **Date**, **Start/End Time**, and **Attendees**, then click **Book**.
4. Any booking fees are automatically routed to your payments panel.

---

## 4. Roles & Permissions Reference Matrix

| Feature Module | Admin / Super Admin | Treasurer | Owner | Tenant | Auditor |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Modify System Settings | ✅ | ❌ | ❌ | ❌ | ❌ |
| Create Blocks / Flats | ✅ | ❌ | ❌ | ❌ | ❌ |
| View Financial Reports | ✅ | ✅ | ✅ | ❌ | ✅ |
| Log Water Supplies / Readings | ✅ | ✅ | ❌ | ❌ | ❌ |
| Register Expenses & Salaries | ✅ | ✅ | ❌ | ❌ | ❌ |
| View Dues & Pay Invoices | ✅ | ❌ | ✅ | ✅ | ❌ |
| Issue Visitor Pre-Approvals | ✅ | ❌ | ✅ | ✅ | ❌ |
| Open Helpdesk Tickets | ✅ | ❌ | ✅ | ✅ | ❌ |
| Assign Techs to Tickets | ✅ | ❌ | ❌ | ❌ | ❌ |
