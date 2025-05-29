const express = require('express');
const cors = require('cors');
const path = require('path');
const messageRoutes = require('./routes/messageRoutes');
const WhatsAppService = require('./services/whatsapp'); // Import the class
const sessionManager = require('./services/sessionManager'); // Import sessionManager
require('dotenv').config();

const app = express();
const port = process.env.PORT || 3000;

// Global Variables
let activeSessionId = process.env.DEFAULT_SESSION_ID || 'default';
let whatsappService;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static files
app.use(express.static(path.join(__dirname, 'public')));

// Routes
app.use('/api', messageRoutes);

// Function to set active session
async function setActiveSession(newSessionId) {
  console.log(`Attempting to switch to session: ${newSessionId}`);

  if (!newSessionId || typeof newSessionId !== 'string' || newSessionId.trim() === '') {
    console.error('Invalid session ID provided.');
    return false;
  }

  try {
    sessionManager.createSession(newSessionId); // Ensure session directory exists

    if (whatsappService && whatsappService.sock) {
      console.log(`Closing existing WhatsApp connection for session: ${activeSessionId}`);
      try {
        // Attempt to gracefully close the connection
        // Baileys socket might not have a direct 'logout' or 'end' that works like this
        // when managed externally. Disconnecting by sending an error or nullifying might be options.
        // For now, we'll simulate a disconnect for session switching logic.
        // A more robust solution might involve a custom method in WhatsAppService to properly close and clean up.
        // await whatsappService.sock.ws.close(); // This is a more direct way to close the WebSocket
        // Alternatively, if Baileys provides a specific method:
        // await whatsappService.sock.logout();
        await whatsappService.sock.end(new Error('Switching sessions'));
      } catch (closeError) {
        console.error(`Error closing connection for session ${activeSessionId}:`, closeError);
        // Continue even if closing failed, to attempt initializing the new session
      }
      whatsappService.isConnected = false;
    }

    activeSessionId = newSessionId;
    whatsappService = new WhatsAppService(activeSessionId);
    await whatsappService.initialize();
    console.log(`WhatsApp service initialized for session: ${activeSessionId}`);
    return true;
  } catch (error) {
    console.error(`Error initializing WhatsApp for session ${activeSessionId}:`, error);
    whatsappService = null; // Or handle appropriately
    return false;
  }
}

// Initial Initialization
setActiveSession(activeSessionId).catch(console.error);

// Export for Controller Access
module.exports = {
  getWhatsAppService: () => whatsappService,
  setActiveSession,
  getActiveSessionId: () => activeSessionId
};

// Start server
app.listen(port, () => {
  console.log(`Server is running on port ${port}`);
});