# StaticBin - Auto-Saving Static JSON API

A premium, modern JSON Bin workspace. It supports saving JSON data dynamically locally and packages it in static files. This means it can function as a completely free, 100% uptime REST API when deployed to static hostings.

## Features
- **Dynamic & Static Saving**: Saves data into both `public/index.html` (embedded within code) and `public/bin.json`.
- **Zero-Server Mode**: If hosted on free static platforms like Vercel, Netlify, or GitHub Pages, external applications can query the REST API directly from your deployed URL `/bin.json` even when your local developer machine/editor is turned off.
- **Premium UX/UI**: High-fidelity dark mode with modern typography, glassmorphism panel styles, and neon glowing animations.
- **Validating JSON Editor**: Checks syntax validity in real-time, supports auto-formatting and minification.
- **CORS Enabled**: Includes default configurations to accept GET requests from any origin.
- **Integrated Tester**: Test GET requests directly in the web UI.

## Getting Started Locally

1. Install dependencies:
   ```bash
   npm install
   ```
2. Start the local server:
   ```bash
   node server.js
   ```
3. Open your browser and navigate to:
   ```
   http://localhost:3000
   ```

## Deploying 24/7 Serverless API

To keep the JSON data accessible for free 24/7 even after you turn off this local server:
1. Initialize a Git repository and push this directory to **GitHub**.
2. Deploy to a static web hosting service (e.g. **Vercel** or **Netlify**):
   - Choose the project directory.
   - Set Build Command to empty (or just leave it default).
   - Set Publish Directory to `public` (or leave it root if serving the whole directory).
3. Once deployed, any other website or application can query your JSON data via:
   ```
   https://<your-subdomain>.vercel.app/bin.json
   ```
