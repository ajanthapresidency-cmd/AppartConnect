# API Credentials Guide: WhatsApp & Email Testing

This guide explains how to get free or development-ready API access keys to test WhatsApp message sending and Email notifications.

---

## 📧 1. Email (SMTP) API Setup

For development and testing, you want to verify email content without accidentally emailing real users.

### Option A: Mailtrap (Recommended for Development)
[Mailtrap](https://mailtrap.io/) acts as a mock SMTP server. It catches all emails sent by your app and displays them in a virtual inbox.
1. Sign up for a free account at [mailtrap.io](https://mailtrap.io/).
2. Go to **Inboxes** → **SMTP Settings**.
3. Under **Integrations**, select **Python** or copy the generic credentials:
   * **Host**: `sandbox.smtp.mailtrap.io`
   * **Port**: `2525`
   * **Username**: *(Provided in Mailtrap dashboard)*
   * **Password**: *(Provided in Mailtrap dashboard)*

### Option B: Resend (Recommended for Live Transactional Emails)
[Resend](https://resend.com/) offers a free tier (3,000 emails/month) with a modern API.
1. Sign up at [resend.com](https://resend.com/).
2. Go to **API Keys** → click **Create API Key**.
3. Copy the key (starts with `re_...`) and add it to your environment.

### Option C: Gmail SMTP (Quick & Free)
1. Go to your Google Account Settings.
2. Enable **2-Step Verification**.
3. Search for **App Passwords** in the search bar.
4. Generate a password for "Other (Custom name)" (e.g., `ApartConnect`).
5. Use these settings in your app:
   * **Host**: `smtp.gmail.com`
   * **Port**: `587` (TLS)
   * **Email**: *Your Gmail address*
   * **Password**: *The 16-character App Password*

---

## 💬 2. WhatsApp API Setup

### Option A: Twilio WhatsApp Sandbox (Easiest to Setup)
Twilio provides a free sandbox environment to test sending WhatsApp notifications to registered developer numbers.

1. Sign up for a free account at [twilio.com](https://www.twilio.com/).
2. Navigate to the **Twilio Console** → **Messaging** → **Try it out** → **Send a WhatsApp Message**.
3. **Activate Sandbox**: Follow the instructions to send a code (e.g., `join direction-here`) from your personal phone to the sandbox WhatsApp number.
4. Copy the API Credentials from your Twilio homepage:
   * **Account SID**
   * **Auth Token**
   * **Sandbox Phone Number** (e.g., `+14155238886`)

### Option B: Meta WhatsApp Cloud API (Official Sandbox)
Meta offers a developer sandbox that lets you send free WhatsApp messages to up to 5 verified test phone numbers.

1. Go to the [Meta for Developers Portal](https://developers.facebook.com/).
2. Create an App (Select **Other** → **Business** App type).
3. Under App Dashboard, scroll to **WhatsApp** and click **Set up**.
4. You will be given:
   * A **Temporary Access Token**
   * A **Test Phone Number ID**
   * A **Verification Panel** to authorize your personal phone number.
5. Meta provides 1,000 free conversations per month.
