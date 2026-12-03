# 🌐 ApartConnect — Communication Channels & Network Architecture

This document defines the network communication channels and interfaces between **Super Admins/Admins**, **Residents (Owners & Tenants)**, **Security/Technicians**, and the **Central Application Server** over the Internet.

---

## 🏗️ High-Level Architecture

The system uses a modern **Client-Server Architecture** operating over standard internet protocols:

```mermaid
flowchart TD
    subgraph Clients ["📱 Client Interfaces (Web / Desktop / Mobile)"]
        A["👑 Super Admin / Admin<br>(Web / Desktop App)"]
        R["🏡 Owners / Tenants<br>(Mobile / Web App)"]
        S["🚪 Security & Staff<br>(Mobile App)"]
    end

    subgraph Internet ["🌐 Network Connection"]
        HTTPS["🔒 HTTPS (REST API)"]
        WSS["⚡ WSS (WebSockets)"]
    end

    subgraph Server ["💻 Central Application Server"]
        API["🚀 FastAPI Backend"]
        DB[("🗄️ SQLite Database")]
        Notify["📣 Notification Service<br>(FCM / SMS Gateway)"]
    end

    A <--> HTTPS & WSS
    R <--> HTTPS & WSS
    S <--> HTTPS & WSS

    HTTPS & WSS <--> API
    API <--> DB
    API --> Notify
    Notify -.->|"📲 Push / SMS Alert"| R
```

---

## ⚡ Communication Channels & Protocols

### 1. 🔒 HTTPS REST API (Synchronous Requests)
The main channel for standard database queries, updates, and configuration actions.
*   **Format**: JSON payloads over TLS (HTTPS).
*   **Security**: Bearer token authentication (`Authorization: Bearer <token>`) passed in HTTP Headers.
*   **Usage**:
    *   *Admins*: Generating monthly sheets, saving financial statements, creating flats/users.
    *   *Residents*: Requesting visitor passes, fetching outstanding dues, submitting helpdesk tickets, booking facilities.

### 2. ⚡ WebSockets (WSS) (Real-Time Bidirectional)
Used for instant, low-latency events that require immediate browser/app actions without polling.
*   **Usage**:
    *   *Security Gate Alert*: When a visitor arrives at the gate, security inputs details. The resident receives an instant pop-up notification on their device to **Allow** or **Deny** entry.
    *   *Real-time Chat*: Active ticket messaging between residents and assigned technicians.
    *   *Live Statistics*: Dashboards auto-updating on billing actions or notice releases.

### 3. 📲 Push Notifications (FCM / APNs) & SMS Gateways (Asynchronous Alerts)
Used when clients are offline or backgrounded.
*   **Channel**: Firebase Cloud Messaging (FCM) for Android/iOS apps, and SMS APIs (e.g., Twilio) for gate OTPs.
*   **Usage**:
    *   Notifying residents of a guest arrival when the app is closed.
    *   Sending OTP text messages directly to visitors' phones for gate validation.
    *   Alerting technicians of newly assigned maintenance tickets.

---

## 📱 Client Platform Deployments

| Stakeholder | Recommended Channel | Platform Details |
| :--- | :--- | :--- |
| **Super Admin / Admin** | **Desktop Application / Web App** | Responsive React Web Admin Portal optimized for large screens (Laptops/Desktops) to review sheets, balance declarations, and settings. Can be wrapped into a lightweight desktop shell using Electron. |
| **Owners & Tenants** | **Mobile Application / Web App** | Progressive Web App (PWA) or native Android/iOS mobile application for quick access to gate approvals, ticketing, and online payments on the go. |
| **Security Guards** | **Mobile Application** | Handheld mobile application (Android/iOS) optimized for fast loading at gate terminals to quickly scan guest QR codes or enter OTP validation keys. |
