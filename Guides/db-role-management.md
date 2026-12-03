# 🗄️ Database, Role, and Disaster Recovery Management Guide

This guide details the procedures for managing the SQLite database, modifying administrative roles, migrating systems to new hardware, and configuring automatic cloud backups.

---

## 1. Administrative Role Management

Administrative roles are stored securely in the `users` table. If you need to change a role (e.g., promote a new Superadmin/Admin or demote an account), you can do so through the interface or command line.

### Option A: Using the Application UI (Recommended)
1. Log in as an existing **Super Admin** or **Admin**.
2. Go to the **Admin Dashboard** (⚙️ icon or navigate to `/admin`).
3. Click on **User Management** (`/admin/users`).
4. Select the target user, click **Edit**, and update the **Role** dropdown selection.
5. Click **Save**.

### Option B: Direct CLI Override (In Case of Lost Access)
If you lose access to the Superadmin account, run the following Python script inside the root directory (`C:\ApartmentManagement`) to promote an account manually:

```powershell
venv\Scripts\python -c "import sqlite3; conn = sqlite3.connect('apartment_management.db'); c = conn.cursor(); c.execute(\"UPDATE users SET role = 'SUPER_ADMIN' WHERE phone_number = 'YOUR_PHONE_NUMBER'\"); conn.commit(); conn.close(); print('Role successfully updated to Superadmin!')"
```
*(Replace `YOUR_PHONE_NUMBER` with the phone number of the target account, e.g., `9880371387`).*

---

## 2. Hardware Migration (Device Damage or Upgrades)

Because this application uses a self-contained **SQLite** database, migrating the entire application state (residents, history, settings) to a new computer is simple.

### Step-by-Step Migration Process:
1. **Stop Services**: Stop the FastAPI backend process on the source device.
2. **Locate Database**: Find the `apartment_management.db` file in the root folder of the project (`C:\ApartmentManagement`).
3. **Copy File**: Copy the `apartment_management.db` file to a portable drive or network storage.
4. **Setup Target Device**: Install Python and setup the backend repository on the destination device.
5. **Restore Database**: Paste the copied `apartment_management.db` file into the root folder (`C:\ApartmentManagement`) on the new device.
6. **Start Application**: Run the startup command (`python -m uvicorn backend.main:app`). The backend will immediately boot using the restored dataset.

---

## 3. Cloud Synchronization & Automated Backups (OneDrive)

To protect your system from hardware failures, configure real-time syncing or daily backups to OneDrive, Google Drive, or another cloud directory.

### Approach 1: OneDrive Real-time Directory Junction
You can sync the database file dynamically using a Windows Symbolic Link:
1. Create a folder inside your local OneDrive folder (e.g., `C:\Users\YourName\OneDrive\ApartConnectBackups`).
2. Move your existing `apartment_management.db` file from `C:\ApartmentManagement` into that OneDrive folder.
3. Open **PowerShell as Administrator** and create a symbolic link back to the project folder:
   ```powershell
   New-Item -ItemType SymbolicLink -Path "C:\ApartmentManagement\apartment_management.db" -Value "C:\Users\YourName\OneDrive\ApartConnectBackups\apartment_management.db"
   ```
   OneDrive will now automatically sync changes to the cloud every time the database file is edited.

### Approach 2: Scheduled Daily Backups (Recommended for Production)
To prevent lock conflicts during active read/writes, configure a scheduled backup task:
1. Create a file named `backup.ps1` in your project folder:
   ```powershell
   $Date = Get-Date -Format "yyyy-MM-dd_HH-mm"
   Copy-Item -Path "C:\ApartmentManagement\apartment_management.db" -Destination "C:\Users\YourName\OneDrive\ApartConnectBackups\backup_$Date.db" -Force
   ```
2. Open **Windows Task Scheduler** and create a daily basic task pointing to `powershell.exe` with the argument `-File C:\ApartmentManagement\backup.ps1`.
