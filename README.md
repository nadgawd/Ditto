# Ditto - Omegle Clone

## How to Run

You need to run the **Backend (Server)** and **Frontend (Client)** in separate terminals.

### 1. Start the Server
```bash
cd server
npm install  # (If you haven't installed dependencies yet)
node index.js
```
The server will run on `http://localhost:5001`.

### 2. Start the Client
```bash
cd client
npm install  # (If you haven't installed dependencies yet)
npm run dev
```
The client will run on `http://localhost:5173`.

### 3. Usage
1. Open [http://localhost:5173](http://localhost:5173) in your browser.
2. Click "Enter" -> "Start" (Video or Text).
3. To test matching, open a **second tab** or a **private window** and do the same.
4. You should be matched!

## Features
- **Video & Text Chat**: WebRTC per-peer connection.
- **Skip/Next**: Find a new partner.
- **Report System**: Click `⚠️` to report and skip. 3 Reports = Ban.
