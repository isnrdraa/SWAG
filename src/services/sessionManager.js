const fs = require('fs');
const path = require('path');

const SESSIONS_BASE_PATH = process.env.SESSIONS_BASE_PATH || './sessions';

// Ensure the base sessions directory exists
if (!fs.existsSync(SESSIONS_BASE_PATH)) {
  fs.mkdirSync(SESSIONS_BASE_PATH, { recursive: true });
}

const sessionManager = {
  listSessions() {
    if (!fs.existsSync(SESSIONS_BASE_PATH)) {
      return [];
    }
    const entries = fs.readdirSync(SESSIONS_BASE_PATH);
    const directories = entries.filter(entry => {
      const entryPath = path.join(SESSIONS_BASE_PATH, entry);
      try {
        return fs.statSync(entryPath).isDirectory();
      } catch (error) {
        // Handle cases where statSync might fail (e.g. permission issues, broken symlinks)
        console.error(`Error stating file or directory ${entryPath}:`, error);
        return false;
      }
    });
    return directories;
  },

  createSession(sessionId) {
    if (!sessionId || typeof sessionId !== 'string' || sessionId.trim() === '') {
      throw new Error('Session ID must be a non-empty string.');
    }
    const sessionPath = path.join(SESSIONS_BASE_PATH, sessionId);
    if (!fs.existsSync(sessionPath)) {
      fs.mkdirSync(sessionPath, { recursive: true });
    }
    return sessionId;
  },

  getSessionPath(sessionId) {
    if (!sessionId || typeof sessionId !== 'string' || sessionId.trim() === '') {
      throw new Error('Session ID must be a non-empty string.');
    }
    return path.join(SESSIONS_BASE_PATH, sessionId);
  },

  deleteSession(sessionId) {
    if (!sessionId || typeof sessionId !== 'string' || sessionId.trim() === '') {
      throw new Error('Session ID must be a non-empty string.');
    }
    const sessionPath = path.join(SESSIONS_BASE_PATH, sessionId);
    if (fs.existsSync(sessionPath)) {
      try {
        fs.rmSync(sessionPath, { recursive: true, force: true });
        return true;
      } catch (error) {
        console.error(`Error deleting session directory ${sessionPath}:`, error);
        return false;
      }
    }
    return false; // Directory didn't exist
  }
};

module.exports = sessionManager;
