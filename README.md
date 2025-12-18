# Proxy Checker Bot

Telegram bot for checking and storing proxy servers with automatic list updating functionality.

## 🌐 Live Bot Version

**Working bot:** [@ProxyChecker0_Bot](https://t.me/ProxyChecker0_Bot)

## ✨ Features

- ✅ **Proxy checking** for functionality and speed
- 💾 **Automatic saving** of working proxies to database (google disk)
- 🔄 **Periodic re-checking** of saved proxies
- 📊 **Sorting** by connection speed
- ⏳ **Auto-cleanup** of old proxies (older than 1 day)
- 📝 **User report system**
- 🔧 **Instructions** for Firefox configuration
    
## 🛠 Technologies

- **Backend**: Google Apps Script (free hosting)
- **Checking API**: [api.proxy-checker.net](https://api.proxy-checker.net/)
- **Data storage**: Google Drive (free)
- **Messenger**: Telegram Bot API

## 📋 Bot Commands

|Command|Description|
|---|---|
|`/start`|Start working with the bot|
|`/get_proxies`|Get list of working proxies|
|`/send_report [text]`|Send report to developer|
|`/for_firefox`|Firefox setup help|
|`/help`|Show command help|

## 🔧 Proxy Input Format

The bot supports various formats:
- `192.168.1.1:8080`
- `http://192.168.1.1:8080`
- `https://192.168.1.1:443`
- Lists separated by spaces, commas, or line breaks

## 🚀 Deploy Your Own Bot
### Prerequisites:
1. Google account
2. Telegram Bot Token from [@BotFather](https://t.me/BotFather)
3. 3 files on Google Drive (for proxies, reports, and errors)
### Setup:

#### 1. Prepare Files on Google Drive

- Create 3 text files on Google Drive
- Copy their IDs from the URL (e.g., `1A2B3C4D5E6F7G8H9I0J`)
#### 2. Create Script in Google Apps Script

1. Go to [script.google.com](https://script.google.com/)
2. Create new project
3. Copy code from this repository
4. Fill configuration variables at the beginning of the file:
    
```javascript
const BOT_TOKEN = 'YOUR_TELEGRAM_TOKEN';
const PROXY_FILE_ID = 'PROXY_FILE_ID';
const REPORT_FILE_ID = 'REPORT_FILE_ID';
const ERROR_FILE_ID = 'ERROR_FILE_ID';
```
#### 3. Configure Webhook
#### 4. Configure Telegram Bot