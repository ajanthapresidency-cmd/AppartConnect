# Production Deployment & Distribution Guide

This document outlines the step-by-step procedure to deploy the ApartConnect system for live, production use in a real apartment community.

---

## 🏛️ 1. Production Architecture Overview

A production-ready environment separates the frontend static assets, the backend API server, the database, and the files storage.

```mermaid
graph TD
    Client[Mobile App / Web Browser] -->|HTTPS| Nginx[Nginx Reverse Proxy]
    Nginx -->|Proxy Pass| FastAPI[FastAPI Backend Server]
    FastAPI -->|Reads/Writes| SQLite[SQLite Database]
    FastAPI -->|Stores/Serves| Storage[Google Drive / S3 / Local Disk]
    FastAPI -->|Triggers OTP| SMS[SMS Gateway API]
```

---

## 🖥️ 2. Step 1: Deploying the Backend API & Database

### Option A: Cloud VPS (Recommended for 24/7 availability)
Rent a Virtual Private Server (VPS) from a provider like **DigitalOcean**, **AWS Lightsail**, or **Linode** (approx. \$5–\$10/month).

1. **Server OS**: Install Ubuntu Server (e.g., 22.04 LTS).
2. **Transfer Project Files**: Clone your repository to the server.
3. **Python Setup**: Create a virtual environment and install packages:
   ```bash
   python3 -m venv venv
   source venv/bin/activate
   pip install -r backend/requirements.txt
   ```
4. **Database Storage**: Keep using the SQLite database (`apartment_management.db`). For an apartment society (typically under 1,000 users), SQLite is extremely fast and handles concurrent requests easily.
5. **Auto-Start Service**: Configure `systemd` to run uvicorn on boot:
   ```ini
   # /etc/systemd/system/apartconnect.service
   [Unit]
   Description=ApartConnect FastAPI Backend
   After=network.target

   [Service]
   User=ubuntu
   WorkingDirectory=/home/ubuntu/ApartmentManagement
   ExecStart=/home/ubuntu/ApartmentManagement/venv/bin/uvicorn backend.main:app --host 127.0.0.1 --port 8000 --workers 4
   Restart=always

   [Install]
   WantedBy=multi-user.target
   ```

---

## 🛡️ 3. Step 2: Nginx Reverse Proxy & SSL (HTTPS)

To ensure secure data transmission and enable standard browser features:

1. **Install Nginx & Certbot**:
   ```bash
   sudo apt update
   sudo apt install nginx certbot python3-certbot-nginx
   ```
2. **Configure Nginx**: Map your domain name (e.g. `api.our-apartment.com`) to the local port `8000`.
3. **SSL Certificate**: Generate free SSL keys using Let's Encrypt:
   ```bash
   sudo certbot --nginx -d api.our-apartment.com
   ```

---

## 💬 4. Step 3: SMS Gateway Integration (Real OTP)

Currently, the OTP service is mock-validated using `123456`. For production:

1. **Register with an SMS API**: Sign up for a service like **Twilio**, **MSG91**, or **Fast2SMS**.
2. **Update Code**: Replace the mock sending function in services.py to dispatch the verification code to the gateway:
   ```python
   # Example integration
   def send_sms_otp(phone_number: str, otp: str):
       # Call your SMS gateway API client here
       # e.g., twilio_client.messages.create(...)
       pass
   ```

---

## 📲 5. Step 4: Building & Signing the Production Android APK

To distribute the app to users without developer warnings, you must build a signed production release.

### 1. Generate a Keystore (Signing Key)
Run the Java keytool command in terminal to create a secure key file:
```bash
keytool -genkey -v -keystore apartconnect.keystore -alias apartconnect-key -keyalg RSA -keysize 2048 -validity 10000
```

### 2. Configure Gradle Signing
Update your build.gradle under the `android` block:
```groovy
signingConfigs {
    release {
        storeFile file("apartconnect.keystore")
        storePassword "YOUR_KEYSTORE_PASSWORD"
        keyAlias "apartconnect-key"
        keyPassword "YOUR_KEY_PASSWORD"
    }
}
buildTypes {
    release {
        signingConfig signingConfigs.release
        minifyEnabled true
        proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'
    }
}
```

### 3. Build the Release APK
1. Point your `api/client.ts` baseURL directly to your production server URL: `https://api.our-apartment.com`.
2. Run build commands:
   ```bash
   npm run build
   npx cap sync android
   cd android
   ./gradlew assembleRelease
   ```
3. Locate your production file:
   `android/app/build/outputs/apk/release/app-release.apk`

---

## 🚀 6. Step 5: Distributing the App to Residents

You have two primary distribution options:

### Option A: Google Play Store Release (Recommended)
1. Register for a Google Play Console Developer Account (\$25 registration fee).
2. Upload your signed release bundle (`.aab` format).
3. Distribute to residents via Google Play's internal or public tracks. This handles automatic background updates.

### Option B: Direct APK Download (In-House)
1. Host the `app-release.apk` on a secure web link (e.g. `https://our-apartment.com/download`).
2. Residents download the file, enable "Install from Unknown Sources" on their phones, and install the app.
