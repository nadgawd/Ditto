# Zero-Cost Deployment Guide

We will deploy the **Backend** to **Render** (Free Web Service) and the **Frontend** to **Vercel** (Free Static Hosting).

## Prerequisites
- A GitHub Account.
- This code pushed to your GitHub repository (you already did this!).

---

## Part 1: Deploy Backend (Render)

1.  Go to [dashboard.render.com](https://dashboard.render.com/) and Sign Up/Login with GitHub.
2.  Click **"New +"** -> **"Web Service"**.
3.  Select **"Build and deploy from a Git repository"**.
4.  Connect your `Ditto` repository.
5.  Configure the service:
    *   **Name**: `ditto-backend` (or similar)
    *   **Region**: Choose the one closest to you (e.g., Singapore, Frankfurt).
    *   **Root Directory**: `server`  <-- **IMPORTANT**
    *   **Runtime**: `Node`
    *   **Build Command**: `npm install`
    *   **Start Command**: `node index.js`
    *   **Instance Type**: `Free`
6.  Click **"Create Web Service"**.
7.  Wait for the build to finish. Once valid, you will see a URL like `https://ditto-backend-xyz.onrender.com`. **Copy this URL.**

*Note: The free tier of Render spins down after inactivity. The first request might take 50s to wake it up.*

---

## Part 2: Deploy Frontend (Vercel)

1.  Go to [vercel.com](https://vercel.com/) and Sign Up/Login with GitHub.
2.  Click **"Add New..."** -> **"Project"**.
3.  Import your `Ditto` repository.
4.  Configure the project:
    *   **Root Directory**: Click "Edit" and select `client`.  <-- **IMPORTANT**
    *   **Framework Preset**: Vite (should detect automatically).
    *   **Environment Variables**:
        *   **Key**: `VITE_SERVER_URL`
        *   **Value**: The Render Backend URL you copied (e.g., `https://ditto-backend-xyz.onrender.com`).
5.  Click **"Deploy"**.
6.  Wait for the build. Once done, you will get a domain like `https://ditto-app.vercel.app`.

---

## Part 3: Final Logic Check
1.  Open your Vercel URL.
2.  The backend (Render) might be sleeping, so the initial "Connecting..." might take a minute.
3.  Once connected, open the link in a second device/tab to test matching!

**Note on Video Chat**:
In production, browsers blocked camera access on HTTP. Render and Vercel provide **HTTPS** by default, so your camera permissions will work perfectly!

## Part 4: Prevent Sleep Mode (Optional)

Since Render's free tier sleeps after 15 minutes, you can use **UptimeRobot** to keep it awake.

1.  Go to [uptimerobot.com](https://uptimerobot.com/) and Sign Up (Free).
2.  Click **"Add New Monitor"**.
3.  Settings:
    *   **Monitor Type**: HTTP(s)
    *   **Friendly Name**: Ditto Backend
    *   **URL (or IP)**: Your Render URL (e.g., `https://ditto-backend-xyz.onrender.com/`) - *Must include the trailing slash!*
    *   **Monitoring Interval**: 5 minutes (or 10 minutes).
4.  Click **"Create Monitor"**.

Now UptimeRobot will ping your server regularly, keeping it awake!
