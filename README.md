# Masked: anonymous random chat

One tap, matched with a random stranger, skip with Next. No accounts, no database.

## Run locally
    npm install
    npm start
Open http://localhost:3000 in two browser tabs to test matching.

## Deploy on your own domain
1. Push this folder to GitHub.
2. Create a Web Service on Render, Railway or Fly.io (Node, start command: `npm start`). WebSockets work out of the box.
3. Add your domain in the host's settings (e.g. masked.com) and point your DNS records where it says. HTTPS is automatic.
4. Optional: set env var `ALLOWED_ORIGIN=https://yourdomain.com` to block other sites from connecting.

## Privacy
Messages and IPs are not stored or logged. The public room keeps its last 50 messages in memory only and clears on restart.

## Before going public
Open anonymous chat attracts abuse. Consider adding: a report button, a profanity filter, IP rate limits, and a terms/age notice (18+).
