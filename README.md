# 🎵 Spotify Liked Songs Backup Tool

Ultra-minimal CLI tool to backup all your Spotify liked songs to a playlist. Simple, fast, and efficient.

## ✨ Features

- ✅ Backs up **all** your liked songs (handles pagination automatically)
- ✅ Creates or reuses "Liked Songs Backup" playlist
- ✅ Handles large libraries (1000+ songs)
- ✅ Automatic browser-based OAuth login
- ✅ Batch processing (100 tracks per request)
- ✅ Clean console output with progress tracking
- ✅ Automatic server shutdown after completion
- ✅ No database, no sessions, no complexity

## 📋 Prerequisites

- Node.js (v14 or higher)
- A Spotify account
- Spotify Developer App credentials

## 🚀 Setup Instructions

### Step 1: Create a Spotify Developer App

1. Go to [Spotify Developer Dashboard](https://developer.spotify.com/dashboard)
2. Log in with your Spotify account
3. Click **"Create app"**
4. Fill in the details:
   - **App name**: `Spotify Liked Songs Backup` (or any name you prefer)
   - **App description**: `CLI tool to backup liked songs`
   - **Redirect URI**: `http://localhost:3000/callback` ⚠️ **This is important!**
   - **API**: Check "Web API"
5. Click **"Save"**
6. Click **"Settings"** to view your credentials
7. Copy your **Client ID** and **Client Secret**

### Step 2: Install Dependencies

```bash
npm install
```

### Step 3: Configure Environment Variables

1. Copy the example environment file:
```bash
cp .env.example .env
```

2. Edit `.env` and add your Spotify credentials:
```env
SPOTIFY_CLIENT_ID=your_client_id_here
SPOTIFY_CLIENT_SECRET=your_client_secret_here
REDIRECT_URI=http://localhost:3000/callback
PORT=3000
```

Replace `your_client_id_here` and `your_client_secret_here` with the values from your Spotify Developer App.

## 🎯 Usage

Simply run:

```bash
npm start
```

Or:

```bash
node backup.js
```

### What happens next:

1. 🌐 A browser window will open automatically
2. 🔐 Log in to Spotify and authorize the app
3. 📥 The tool fetches all your liked songs
4. 📝 Creates or reuses "Liked Songs Backup" playlist
5. 📤 Adds all songs to the playlist
6. ✅ Displays completion summary
7. 🔒 Server shuts down automatically

## 📊 Example Output

```
==================================================
🎵 Spotify Liked Songs Backup Tool
==================================================
✅ Server started on http://localhost:3000
🔐 Opening browser for Spotify authorization...

✅ Authorization successful!
🚀 Starting backup process...

📥 Fetching all liked songs...
   Fetched 50 songs so far...
   Fetched 100 songs so far...
   Fetched 150 songs so far...
✅ Total liked songs found: 237

👤 User ID: your_username
🔍 Checking for existing "Liked Songs Backup" playlist...
✅ Found existing playlist: Liked Songs Backup (ID: 3cEYpjA9oz9GiPac4ASjn0)
🗑️  Clearing existing tracks from playlist...
✅ Cleared 237 existing tracks from playlist
📤 Adding 237 tracks to playlist...
   Added 100/237 tracks...
   Added 200/237 tracks...
   Added 237/237 tracks...
✅ Successfully added all 237 tracks to playlist

==================================================
🎉 BACKUP COMPLETED SUCCESSFULLY!
==================================================
📊 Total songs backed up: 237
🎵 Playlist: Liked Songs Backup
🔗 Playlist ID: 3cEYpjA9oz9GiPac4ASjn0
==================================================

🔒 Server closed. Exiting...
```

## 🔧 Configuration

### Change Port

Edit `.env` to use a different port:
```env
PORT=8080
REDIRECT_URI=http://localhost:8080/callback
```

**Important**: If you change the port, you must also:
1. Update the `REDIRECT_URI` in your `.env` file
2. Update the Redirect URI in your Spotify Developer App settings

### Playlist Behavior

- If "Liked Songs Backup" playlist **doesn't exist**: Creates a new one
- If "Liked Songs Backup" playlist **already exists**: Clears it and re-adds all current liked songs
- This ensures the backup playlist always matches your current liked songs

## 🛠️ Troubleshooting

### "Error: SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET must be set"

Make sure you:
1. Created a `.env` file (not `.env.example`)
2. Added your actual Client ID and Client Secret
3. No extra spaces or quotes around the values

### "Authorization failed" or "Invalid redirect URI"

Make sure:
1. The Redirect URI in your `.env` matches exactly: `http://localhost:3000/callback`
2. You added this exact URI to your Spotify Developer App settings
3. No trailing slashes or typos

### "No liked songs found"

This means your Spotify account has no liked songs. Like some songs in Spotify and try again!

### Rate Limit Errors

The tool includes built-in delays to avoid rate limiting. If you still encounter issues:
- Wait a few minutes and try again
- Spotify's rate limits are temporary

## 📝 Technical Details

### Tech Stack

- **Node.js**: Runtime
- **Express**: Minimal OAuth callback server
- **Axios**: HTTP requests to Spotify API
- **dotenv**: Environment variable management
- **open**: Automatic browser launching

### OAuth Scopes Used

- `user-library-read`: Read your liked songs
- `playlist-modify-private`: Create/modify private playlists
- `playlist-modify-public`: Create/modify public playlists

### API Endpoints Used

- `GET /v1/me/tracks`: Fetch liked songs (50 per request)
- `GET /v1/me`: Get current user ID
- `GET /v1/me/playlists`: Search for existing playlists
- `POST /v1/users/{user_id}/playlists`: Create new playlist
- `POST /v1/playlists/{playlist_id}/tracks`: Add tracks to playlist
- `DELETE /v1/playlists/{playlist_id}/tracks`: Remove tracks from playlist

### Batch Processing

- Fetches liked songs in batches of 50 (Spotify limit)
- Adds tracks to playlist in batches of 100 (Spotify limit)
- Includes small delays to prevent rate limiting

## 🤝 Contributing

Feel free to submit issues or pull requests!

## 📄 License

MIT

## ⚠️ Disclaimer

This tool is not affiliated with Spotify. Use at your own risk. The tool only accesses data you explicitly authorize it to access.

## 🎉 Enjoy!

Now you have a permanent backup of all your liked songs in a playlist format!
