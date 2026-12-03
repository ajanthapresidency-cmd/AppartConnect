# Mobile App Multi-Device Testing Guide

This guide describes how to configure your environment and test ApartConnect concurrently on **4 separate devices** using the different roles: **Superadmin**, **Admin**, **Owner**, and **Tenant**.

---

## 📋 Prerequisites

### 1. Unified Local Network (Wi-Fi)
All 4 test devices and the host machine running the FastAPI backend must be connected to the **same Wi-Fi router / local network**.

### 2. Identify the Host Server IP Address
You must determine the local IP address of the Windows machine running your backend API:
1. Open PowerShell on the host machine.
2. Run: `ipconfig`
3. Locate the active wireless adapter and copy the **IPv4 Address** (e.g., `192.168.1.50`).

### 3. Server Accessibility
Ensure your Windows firewall allows traffic on port `8000`:
* Since the FastAPI backend is launched with `--host 0.0.0.0`, it is already listening to incoming requests from external local devices.

### 4. Install the App
Distribute and install the [app-debug.apk](file:///C:/MobileApp-ApartmentMgmt/app-debug.apk) onto all 4 Android devices.

---

## ⚙️ Device Setup & API Connection

When you open the app on each device for the first time, it defaults to the emulator address. You must point the app to the host server IP:

1. Launch the app on the device.
2. On the **Login Screen**, tap the settings gear icon at the top right (or the API URL configuration field if visible).
3. Set the **API Base URL** to:
   ```http
   http://<YOUR_SERVER_IP>:8000
   ```
   *(For example: `http://192.168.1.50:8000`)*
4. Save settings.

---

## 🚀 Testing Procedure (Step-by-Step)

### Step 1: Initialize the System (Device 1 — Superadmin)
Since the database has been reset, the system must be initialized first:
1. Open the app on **Device 1**.
2. Because the DB is empty, the app will automatically redirect to the `/setup` wizard.
3. Complete the wizard:
   * **Society details**: Name, address, and billing configurations.
   * **Superadmin account**: Input your phone number (e.g. `9900238962`) and complete the verification using any dummy 6-digit OTP (e.g. `123456`).
4. Upon saving, Device 1 is now logged in as the **Superadmin**.

### Step 2: Configure Blocks and Flats (Device 1)
1. Go to the Admin Panel on Device 1.
2. Navigate to **Flats & Blocks**.
3. Create at least 1 Block (e.g., "Block A") and add a few test flats (e.g., "101", "102").

### Step 3: Create Users and Assign Roles (Device 1)
1. On **Device 1**, navigate to **All Users** or **Owner Management**.
2. Create three new users with their phone numbers:
   * **Admin User**: Set role to `ADMIN` (e.g., phone `9900238963`).
   * **Owner User**: Set role to `OWNER` (e.g., phone `9900238964`).
   * **Tenant User**: Set role to `TENANT` (e.g., phone `9900238965`).
3. Associate the Owner and Tenant users to the flats you created (e.g., Owner to flat 101, Tenant to flat 102).

### Step 4: Login on Remaining Devices
Now, log in on each of the remaining devices using the configured phone numbers:
* **Device 2 (Admin)**: Log in with the Admin phone number.
* **Device 3 (Owner)**: Log in with the Owner phone number.
* **Device 4 (Tenant)**: Log in with the Tenant phone number.

*(Use the dummy 6-digit OTP verification `123456` to log in on all devices)*

---

## 🧪 Interaction Test Scenarios

Once all 4 devices are active, try the following test loops to verify real-time capabilities:

| Initiating Device | Action | Verifying Device | Expected Result |
| :--- | :--- | :--- | :--- |
| **Device 4 (Tenant)** | Submits a Plumbing Helpdesk Ticket. | **Device 2 (Admin)** | Receives the ticket in the Dashboard/Operations tab. |
| **Device 2 (Admin)** | Assigns a technician to the Plumbing ticket. | **Device 4 (Tenant)** | Ticket status updates to "Assigned" instantly. |
| **Device 1 (Superadmin)** | Uploads a new PDF document under "AMC Contracts". | **All Devices** | Can view and download the contract from their Docs page. |
| **Device 3 (Owner)** | Registers a new Visitor entry pass. | **Device 2 (Admin)** | Can view the incoming visitor status. |
