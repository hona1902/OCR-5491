# AI Document & Image Tools

A suite of AI-powered tools built with React, Vite, Express, and the Gemini API. Features include:
1. **PDF to Word Converter**: Multi-file support, extracts text and tables. Supports Gemini 3.1 Pro, Vertex AI, and OpenRouter (configured with `max_tokens: 8192` to prevent output truncation on large documents).
2. **AI Image Editor**: Edit images using text prompts via Gemini 2.5 Flash Image.
3. **Image Analyzer**: Detailed image analysis via Gemini 3.1 Pro.

## Architecture

This application uses a **Full-Stack architecture**:
- **Frontend**: React + Vite + Tailwind CSS.
- **Backend**: Express.js (`server.ts`). The backend securely handles all API requests to Google Gemini, Vertex AI, and OpenRouter, ensuring that your API keys are never exposed to the client browser.

## Prerequisites

Before deploying to your VPS, ensure you have the following installed:
- Node.js (v18 or higher recommended)
- npm (usually comes with Node.js)
- Git
- PM2 (for keeping the app running in the background)
- Nginx (for reverse proxy and domain configuration)

## Installation Guide for VPS (Ubuntu/Debian)

### 1. Update System & Install Dependencies
```bash
sudo apt update && sudo apt upgrade -y
sudo apt install curl git nginx -y

# Install Node.js (using NodeSource)
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# Install PM2 globally
sudo npm install -g pm2
```

### 2. Clone the Repository
```bash
# Navigate to your preferred directory, e.g., /var/www
cd /var/www
# Clone your repository (replace with your actual repo URL)
git clone <your-repo-url> ai-tools
cd ai-tools
```

### 3. Install NPM Packages
```bash
npm install
```

### 4. Configure Environment Variables
Create a `.env` file in the root directory:
```bash
nano .env
```
Add your API Keys and Port configuration:
```env
# Required for Gemini API
GEMINI_API_KEY="your_actual_gemini_api_key_here"

# Set the port to 3005 (or any other port you prefer)
PORT=3005

# Optional: If you want to use Vertex AI or OpenRouter, you can configure them in the app's UI settings.
```
*(Save and exit nano: `Ctrl+O`, `Enter`, `Ctrl+X`)*

### 5. Build the Application
Compile the frontend:
```bash
npm run build
```
This will create a `dist` folder containing the compiled static files, which the Express server will serve in production.

### 6. Start the Server with PM2
Since this is a full-stack app, we need to run the Node.js server:
```bash
# Start the server
pm2 start npm --name "ocr-5491" -- start

# Save the PM2 process list to start on boot
pm2 save
pm2 startup
```

### 7. Configure Nginx (Reverse Proxy)
We will use Nginx to proxy requests to our Node.js server running on port 3005.

Create a new Nginx configuration file:
```bash
sudo nano /etc/nginx/sites-available/ocr-5491
```

Paste the following configuration:
```nginx
server {
    listen 80;
    server_name ocr.5491.io.vn;

    # Increase max body size for large PDF uploads
    client_max_body_size 50M;

    location / {
        proxy_pass http://localhost:3006;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        
        # Increase timeout for large PDF conversions
        proxy_read_timeout 300;
        proxy_connect_timeout 300;
        proxy_send_timeout 300;
    }
}
```

Enable the site and restart Nginx:
```bash
sudo ln -s /etc/nginx/sites-available/ocr-5491/etc/nginx/sites-enabled/
# Test Nginx configuration
sudo nginx -t
# Restart Nginx
sudo systemctl restart nginx
```

### 8. Securing with SSL (Cloudflare)
Since you are using **Cloudflare** for your domain (`ocr.5491.io.vn`), you have two options for SSL:

**Option A: Cloudflare Flexible SSL (Easiest)**
1. In your Cloudflare Dashboard, go to **SSL/TLS -> Overview**.
2. Set the encryption mode to **Flexible**.
3. Ensure the DNS record for `ocr` is proxied (Orange Cloud icon).
*(No need to install Certbot on your VPS, Cloudflare handles the HTTPS).*

**Option B: Cloudflare Full (Strict) SSL (More Secure)**
1. In Cloudflare, go to **SSL/TLS -> Origin Server** and create an Origin Certificate.
2. Save the certificate and private key on your VPS.
3. Update your Nginx configuration to listen on port 443 and point to these certificates.
4. Set Cloudflare SSL/TLS mode to **Full (Strict)**.

## Troubleshooting

- **API Key Errors:** Ensure your `.env` file contains `GEMINI_API_KEY`. If you see "API key not valid", verify that you are using a real key starting with `AIza...` and not a placeholder.
- **OpenRouter Truncation:** The app is configured to request `max_tokens: 8192` when using OpenRouter/Vertex AI to prevent large PDFs from being truncated. If you still experience truncation, the PDF might be too large (e.g., >15 pages) and should be split.
- **502 Bad Gateway:** This means Nginx is running but the Node.js server is not. Check PM2 logs with `pm2 logs ai-tools`.

## Updating the App
When you make changes to the code and want to update the VPS:
```bash
cd /var/www/ai-tools
git pull
npm install
npm run build
pm2 restart ai-tools
```
