# SMTP → OAuth Gmail Relay (Part 1)

This project is an SMTP server that accepts standard SMTP emails and forwards
them through Gmail's OAuth-based API. The SMTP client never needs to know about
OAuth; it authenticates to this relay using SMTP auth.

## Brief architecture

**Flow**

1. SMTP client connects to the relay.
2. Client authenticates via SMTP (`AUTH PLAIN`/`AUTH LOGIN`).
3. Relay parses the message (headers + body).
4. Relay validates that the SMTP user matches the `From:` header.
5. Relay exchanges the refresh token for an access token.
6. Relay calls Gmail API `users.messages.send`.
7. Gmail delivers the email.

**Components**

- **SMTP server**: `src/smtp.ts`
- **Gmail OAuth + API**: `src/gmail.ts`
- **SQLite token store**: `src/db.ts`
- **Config/env**: `src/config.ts`

**Persistence**

SQLite table: `sender_tokens(email, refresh_token, access_token, expiry_date, updated_at)`

## Requirements

- Node.js 18+
- A Google Cloud project with Gmail API enabled
- A Gmail account to send from (the account that grants OAuth consent)

## Setup instructions (step-by-step)

### 1) Create Google Cloud project

1. Go to Google Cloud Console.
2. Create a new project (or choose an existing one).

### 2) Enable Gmail API

1. Open **APIs & Services → Library**.
2. Search for **Gmail API**.
3. Click **Enable**.

### 3) Configure OAuth consent screen

1. Go to **APIs & Services → OAuth consent screen**.
2. Choose **External** (for personal accounts) or **Internal** (for Workspace).
3. Fill in:
   - App name
   - User support email
   - Developer contact email
4. Add **Scopes**:
   - `https://www.googleapis.com/auth/gmail.send`
5. Add **Test users** (if in Testing):
   - Include the sender Gmail account.

### 4) Create OAuth credentials

1. Go to **APIs & Services → Credentials**.
2. Click **Create Credentials → OAuth client ID**.
3. Application type: **Web application**.
4. Authorized redirect URI:
   - `http://localhost:3000/oauth2callback`
5. Save and copy:
   - **Client ID**
   - **Client Secret**

### 5) Create `.env`

Copy `env.example` to `.env` and fill in values.

Required:

```
GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-client-secret
GOOGLE_REDIRECT_URI=http://localhost:3000/oauth2callback
```

Optional but recommended:

```
SMTP_HOST=0.0.0.0
SMTP_PORT=2525
DB_PATH=./data/relay.sqlite
```

### 6) Install dependencies

```bash
npm install
```

### 7) Generate a refresh token

```bash
npm run auth:token
```

The script will print an authorization URL:

1. Open it in a browser.
2. Sign in with the sender Gmail account.
3. Approve the `gmail.send` permission.
4. You will be redirected to:
   `http://localhost:3000/oauth2callback?code=...`
5. Copy the `code` value from the URL.
6. Paste it back into the terminal.
7. The script prints a **refresh token**.

### 8) Configure SMTP test credentials

Update `.env`:

```
TEST_SMTP_USER=sender@gmail.com
TEST_SMTP_PASS=your-refresh-token
```

## How to run

### Development (TypeScript)

```bash
npm run dev
```

You should see:
```
SMTP relay listening on 0.0.0.0:2525
```

### Production (compiled JS)

```bash
npm run build
npm start
```

## How to test (end-to-end)

```bash
npm run send:test -- recipient@example.com "Test subject" "Test body"
```

Expected result:

- Relay logs a successful send.
- Recipient receives the email from the Gmail sender.

## SMTP authentication contract

The relay expects standard SMTP authentication (`PLAIN` or `LOGIN`):

- **Username**: sender email address
- **Password**: OAuth refresh token for that sender

The relay enforces:

- The `From:` header must match the authenticated SMTP user.

## Common issues & fixes

**“Missing GOOGLE_CLIENT_ID/SECRET/REDIRECT_URI”**

- Ensure your file is named `.env` (not `env`).
- Ensure values are present and not empty.

**Browser says “site can’t be reached” after OAuth**

- This is normal. Copy the `code` parameter from the URL bar anyway.

**`ECONNREFUSED 127.0.0.1:2525`**

- The SMTP relay is not running.
- Start it with `npm run dev`.

## Scripts

- `npm run dev` - start SMTP relay (TypeScript)
- `npm run build` - compile TypeScript
- `npm start` - run compiled server
- `npm run auth:token` - generate OAuth refresh token
- `npm run send:test -- <to> <subject> <body>` - send a test email

## Notes / assumptions

- The SMTP client provides the refresh token as the SMTP password.
- Each sender has a single refresh token stored in SQLite.
- Only `gmail.send` scope is requested for minimal access.
