import dotenv from 'dotenv';
import express from 'express';
import axios from 'axios';
import open from 'open';

dotenv.config();

// Configuration
const CLIENT_ID = process.env.SPOTIFY_CLIENT_ID;
const CLIENT_SECRET = process.env.SPOTIFY_CLIENT_SECRET;
const REDIRECT_URI = process.env.REDIRECT_URI || 'http://localhost:3000/callback';
const PORT = process.env.PORT || 3000;

// OAuth scopes needed
const SCOPES = 'user-library-read playlist-modify-private playlist-modify-public';

// Spotify API endpoints
const SPOTIFY_AUTH_URL = 'https://accounts.spotify.com/authorize';
const SPOTIFY_TOKEN_URL = 'https://accounts.spotify.com/api/token';
const SPOTIFY_API_BASE = 'https://api.spotify.com/v1';

// Global state
let accessToken = null;
let server = null;

/**
 * Generate a random string for state parameter
 */
function generateRandomString(length) {
  const possible = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  return Array.from({ length }, () => possible.charAt(Math.floor(Math.random() * possible.length))).join('');
}

/**
 * Exchange authorization code for access token
 */
async function getAccessToken(code) {
  try {
    const response = await axios.post(
      SPOTIFY_TOKEN_URL,
      new URLSearchParams({
        grant_type: 'authorization_code',
        code: code,
        redirect_uri: REDIRECT_URI,
      }),
      {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Authorization: 'Basic ' + Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString('base64'),
        },
      }
    );
    return response.data.access_token;
  } catch (error) {
    console.error('❌ Error getting access token:', error.response?.data || error.message);
    throw error;
  }
}

/**
 * Fetch all liked songs with pagination
 */
async function fetchAllLikedSongs() {
  console.log('📥 Fetching all liked songs...');
  
  const allTracks = [];
  let offset = 0;
  const limit = 50;
  let hasMore = true;

  try {
    while (hasMore) {
      const response = await axios.get(`${SPOTIFY_API_BASE}/me/tracks`, {
        headers: { Authorization: `Bearer ${accessToken}` },
        params: { limit, offset },
      });

      const items = response.data.items;
      allTracks.push(...items);

      console.log(`   Fetched ${allTracks.length} songs so far...`);

      // Check if there are more tracks to fetch
      hasMore = response.data.next !== null;
      offset += limit;

      // Small delay to avoid rate limiting
      if (hasMore) {
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }

    console.log(`✅ Total liked songs found: ${allTracks.length}`);
    return allTracks;
  } catch (error) {
    console.error('❌ Error fetching liked songs:', error.response?.data || error.message);
    throw error;
  }
}

/**
 * Get current user's Spotify ID
 */
async function getCurrentUser() {
  try {
    const response = await axios.get(`${SPOTIFY_API_BASE}/me`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    return response.data.id;
  } catch (error) {
    console.error('❌ Error fetching current user:', error.response?.data || error.message);
    throw error;
  }
}

/**
 * Check if "Liked Songs Backup" playlist already exists
 */
async function findExistingPlaylist(userId) {
  console.log('🔍 Checking for existing "Liked Songs Backup" playlist...');
  
  try {
    let offset = 0;
    const limit = 50;
    let hasMore = true;

    while (hasMore) {
      const response = await axios.get(`${SPOTIFY_API_BASE}/me/playlists`, {
        headers: { Authorization: `Bearer ${accessToken}` },
        params: { limit, offset },
      });

      const playlist = response.data.items.find(p => p.name === 'Liked Songs Backup');
      if (playlist) {
        console.log(`✅ Found existing playlist: ${playlist.name} (ID: ${playlist.id})`);
        return playlist.id;
      }

      hasMore = response.data.next !== null;
      offset += limit;
    }

    console.log('   No existing playlist found.');
    return null;
  } catch (error) {
    console.error('❌ Error searching for playlist:', error.response?.data || error.message);
    throw error;
  }
}

/**
 * Create a new playlist
 */
async function createPlaylist(userId) {
  console.log('📝 Creating new "Liked Songs Backup" playlist...');
  
  try {
    const response = await axios.post(
      `${SPOTIFY_API_BASE}/users/${userId}/playlists`,
      {
        name: 'Liked Songs Backup',
        description: 'Backup of all liked songs - Created by spotify-liked-backup CLI',
        public: false,
      },
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      }
    );

    console.log(`✅ Playlist created successfully (ID: ${response.data.id})`);
    return response.data.id;
  } catch (error) {
    console.error('❌ Error creating playlist:', error.response?.data || error.message);
    throw error;
  }
}

/**
 * Clear all tracks from a playlist
 */
async function clearPlaylist(playlistId) {
  console.log('🗑️  Clearing existing tracks from playlist...');
  
  try {
    // First, get all tracks in the playlist
    let allPlaylistTracks = [];
    let offset = 0;
    const limit = 100;
    let hasMore = true;

    while (hasMore) {
      const response = await axios.get(`${SPOTIFY_API_BASE}/playlists/${playlistId}/tracks`, {
        headers: { Authorization: `Bearer ${accessToken}` },
        params: { limit, offset, fields: 'items(track(uri)),next' },
      });

      allPlaylistTracks.push(...response.data.items);
      hasMore = response.data.next !== null;
      offset += limit;
    }

    if (allPlaylistTracks.length === 0) {
      console.log('   Playlist is already empty.');
      return;
    }

    // Remove tracks in batches of 100
    const trackUris = allPlaylistTracks.map(item => ({ uri: item.track.uri }));
    for (let i = 0; i < trackUris.length; i += 100) {
      const batch = trackUris.slice(i, i + 100);
      await axios.delete(`${SPOTIFY_API_BASE}/playlists/${playlistId}/tracks`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        data: { tracks: batch },
      });

      await new Promise(resolve => setTimeout(resolve, 200));
    }

    console.log(`✅ Cleared ${allPlaylistTracks.length} existing tracks from playlist`);
  } catch (error) {
    console.error('❌ Error clearing playlist:', error.response?.data || error.message);
    throw error;
  }
}

/**
 * Add tracks to playlist in batches of 100
 */
async function addTracksToPlaylist(playlistId, tracks) {
  console.log(`📤 Adding ${tracks.length} tracks to playlist...`);
  
  // Extract track URIs
  const trackUris = tracks.map(item => item.track.uri);
  
  let addedCount = 0;
  
  try {
    // Add tracks in batches of 100 (Spotify API limit)
    for (let i = 0; i < trackUris.length; i += 100) {
      const batch = trackUris.slice(i, i + 100);
      
      await axios.post(
        `${SPOTIFY_API_BASE}/playlists/${playlistId}/tracks`,
        { uris: batch },
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
        }
      );

      addedCount += batch.length;
      console.log(`   Added ${addedCount}/${trackUris.length} tracks...`);

      // Small delay to avoid rate limiting
      if (i + 100 < trackUris.length) {
        await new Promise(resolve => setTimeout(resolve, 200));
      }
    }

    console.log(`✅ Successfully added all ${addedCount} tracks to playlist`);
    return addedCount;
  } catch (error) {
    console.error('❌ Error adding tracks to playlist:', error.response?.data || error.message);
    throw error;
  }
}

/**
 * Main backup process
 */
async function performBackup() {
  try {
    // Step 1: Fetch all liked songs
    const likedSongs = await fetchAllLikedSongs();

    if (likedSongs.length === 0) {
      console.log('⚠️  No liked songs found. Nothing to backup.');
      return;
    }

    // Step 2: Get current user
    const userId = await getCurrentUser();
    console.log(`👤 User ID: ${userId}`);

    // Step 3: Check if playlist exists, otherwise create it
    let playlistId = await findExistingPlaylist(userId);
    
    if (playlistId) {
      // Clear existing tracks if reusing playlist
      await clearPlaylist(playlistId);
    } else {
      // Create new playlist
      playlistId = await createPlaylist(userId);
    }

    // Step 4: Add all tracks to the playlist
    const addedCount = await addTracksToPlaylist(playlistId, likedSongs);

    // Success message
    console.log('\n' + '='.repeat(50));
    console.log('🎉 BACKUP COMPLETED SUCCESSFULLY!');
    console.log('='.repeat(50));
    console.log(`📊 Total songs backed up: ${addedCount}`);
    console.log(`🎵 Playlist: Liked Songs Backup`);
    console.log(`🔗 Playlist ID: ${playlistId}`);
    console.log('='.repeat(50) + '\n');

  } catch (error) {
    console.error('\n❌ Backup failed:', error.message);
    process.exit(1);
  } finally {
    // Close the server and exit
    if (server) {
      server.close(() => {
        console.log('🔒 Server closed. Exiting...\n');
        process.exit(0);
      });
    }
  }
}

/**
 * Start Express server and initiate OAuth flow
 */
function startServer() {
  // Validate environment variables
  if (!CLIENT_ID || !CLIENT_SECRET) {
    console.error('❌ Error: SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET must be set in .env file');
    process.exit(1);
  }

  const app = express();

  // OAuth callback endpoint
  app.get('/callback', async (req, res) => {
    const code = req.query.code;
    const error = req.query.error;

    if (error) {
      res.send('<h1>❌ Authorization failed</h1><p>You can close this window.</p>');
      console.error('❌ Authorization error:', error);
      process.exit(1);
      return;
    }

    if (!code) {
      res.send('<h1>❌ No authorization code received</h1><p>You can close this window.</p>');
      console.error('❌ No authorization code received');
      process.exit(1);
      return;
    }

    try {
      // Exchange code for access token
      accessToken = await getAccessToken(code);
      
      res.send(`
        <html>
          <head>
            <title>Authorization Successful</title>
            <style>
              body {
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
                display: flex;
                justify-content: center;
                align-items: center;
                height: 100vh;
                margin: 0;
                background: linear-gradient(135deg, #1db954 0%, #191414 100%);
              }
              .container {
                background: white;
                padding: 3rem;
                border-radius: 12px;
                box-shadow: 0 10px 40px rgba(0,0,0,0.3);
                text-align: center;
              }
              h1 { color: #1db954; margin: 0 0 1rem 0; }
              p { color: #666; margin: 0; }
            </style>
          </head>
          <body>
            <div class="container">
              <h1>✅ Authorization Successful!</h1>
              <p>Starting backup process...</p>
              <p style="margin-top: 1rem; font-size: 0.9rem;">You can close this window and check your terminal.</p>
            </div>
          </body>
        </html>
      `);

      console.log('✅ Authorization successful!');
      console.log('🚀 Starting backup process...\n');

      // Start the backup process
      setTimeout(() => performBackup(), 1000);

    } catch (error) {
      res.send('<h1>❌ Token exchange failed</h1><p>Check the console for details. You can close this window.</p>');
      console.error('❌ Token exchange failed');
      process.exit(1);
    }
  });

  // Start server
  server = app.listen(PORT, () => {
    console.log('='.repeat(50));
    console.log('🎵 Spotify Liked Songs Backup Tool');
    console.log('='.repeat(50));
    console.log(`✅ Server started on http://localhost:${PORT}`);
    console.log('🔐 Opening browser for Spotify authorization...\n');

    // Build authorization URL
    const state = generateRandomString(16);
    const authUrl = `${SPOTIFY_AUTH_URL}?${new URLSearchParams({
      response_type: 'code',
      client_id: CLIENT_ID,
      scope: SCOPES,
      redirect_uri: REDIRECT_URI,
      state: state,
    })}`;

    // Open browser for authorization
    open(authUrl);
  });
}

// Start the application
startServer();
