const pool = require('../db/connection');
// const whatsappService = require('../services/whatsapp'); // Removed
const sessionManager = require('../services/sessionManager');
const { getWhatsAppService, setActiveSession, getActiveSessionId } = require('../index'); // Path to index.js
// const qrcode = require('qrcode'); // For generating QR data URL - Commented out due to install issues

const path = require('path');
const fs = require('fs');

// Create uploads directory if it doesn't exist
const uploadsDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Helper function for getting service
function getServiceInstance(res) {
  const service = getWhatsAppService();
  if (!service) {
    res.status(503).json({ success: false, message: 'WhatsApp service is not initialized or not available.' });
    return null;
  }
  return service;
}

class MessageController {
  async sendMessage(req, res) {
    try {
      const whatsappService = getServiceInstance(res);
      if (!whatsappService) return;

      const { receiver, message, isGroup } = req.body;
      let attachment = null;

      if (req.file) {
        const filePath = req.file.path;
        const filename = req.file.originalname;
        const mimetype = req.file.mimetype;
        
        // Determine attachment type
        let type;
        if (mimetype.startsWith('image/')) {
          type = 'image';
        } else if (mimetype.startsWith('video/')) {
          type = 'video';
        } else if (mimetype === 'text/vcard') {
          type = 'vcard';
        } else {
          type = 'document';
        }

        attachment = {
          type,
          path: filePath,
          filename,
          mimetype
        };
      }
      
      if (!receiver || (!message && !attachment)) {
        return res.status(400).json({
          success: false,
          message: 'Receiver and either message or attachment are required'
        });
      }

      const result = await whatsappService.sendMessage(receiver, message || '', isGroup, attachment);
      res.json(result);
    } catch (error) {
      console.error('Error sending message:', error);
      res.status(500).json({
        success: false,
        message: error.message || 'Failed to send message'
      });
    }
  }

  async getMessages(req, res) {
    try {
      const [messages] = await pool.execute(
        'SELECT * FROM messages ORDER BY sent_at DESC'
      );

      res.json({
        success: true,
        data: messages
      });
    } catch (error) {
      console.error('Error getting messages:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to get messages',
        error: error.message
      });
    }
  }
  
  async getAutoReplies(req, res) {
    try {
      const [autoReplies] = await pool.execute(
        'SELECT * FROM auto_replies ORDER BY id DESC'
      );

      res.json({
        success: true,
        data: autoReplies
      });
    } catch (error) {
      console.error('Error getting auto-replies:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to get auto-replies',
        error: error.message
      });
    }
  }

  async addAutoReply(req, res) {
    try {
      const { keyword, response } = req.body;

      if (!keyword || !response) {
        return res.status(400).json({
          success: false,
          message: 'Keyword and response are required'
        });
      }

      const [result] = await pool.execute(
        'INSERT INTO auto_replies (keyword, response) VALUES (?, ?)',
        [keyword, response]
      );

      res.json({
        success: true,
        message: 'Auto-reply rule added successfully',
        data: {
          id: result.insertId,
          keyword,
          response
        }
      });
    } catch (error) {
      console.error('Error adding auto-reply:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to add auto-reply rule',
        error: error.message
      });
    }
  }

  async deleteAutoReply(req, res) {
    try {
      const { id } = req.params;

      await pool.execute(
        'DELETE FROM auto_replies WHERE id = ?',
        [id]
      );

      res.json({
        success: true,
        message: 'Auto-reply rule deleted successfully'
      });
    } catch (error) {
      console.error('Error deleting auto-reply:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to delete auto-reply rule',
        error: error.message
      });
    }
  }

  // Get list of groups
  async getGroups(req, res) {
    try {
      const whatsappService = getServiceInstance(res);
      if (!whatsappService) return;

      const groups = await whatsappService.getGroups();
      res.json({
        success: true,
        data: groups
      });
    } catch (error) {
      console.error('Error getting groups:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to get groups'
      });
    }
  }

  // New Session Management Methods
  async listSessions(req, res) {
    try {
      const sessions = sessionManager.listSessions();
      const currentActiveSessionId = getActiveSessionId();
      const sessionDetails = sessions.map(id => ({
        id,
        isActive: id === currentActiveSessionId,
        // Status is 'unknown' unless it's the active session and we can check it.
        // This part can be enhanced later if needed.
      }));
      res.json({ success: true, data: sessionDetails });
    } catch (error) {
      console.error('Error listing sessions:', error);
      res.status(500).json({ success: false, message: 'Failed to list sessions' });
    }
  }

  async createSession(req, res) {
    try {
      const { sessionId } = req.body;
      if (!sessionId || typeof sessionId !== 'string' || sessionId.trim() === '') {
        return res.status(400).json({ success: false, message: 'Invalid sessionId provided.' });
      }
      sessionManager.createSession(sessionId.trim());
      // Optional: Switch to the new session immediately
      // await setActiveSession(sessionId.trim()); 
      // For now, creating without auto-switching to keep it simple. User can explicitly switch.
      res.json({ success: true, message: `Session ${sessionId.trim()} created.`, data: { sessionId: sessionId.trim() } });
    } catch (error) {
      console.error('Error creating session:', error);
      res.status(500).json({ success: false, message: 'Failed to create session.' });
    }
  }

  async getActiveSessionStatus(req, res) { // Replaces old getStatus
    try {
      const whatsappService = getServiceInstance(res);
      if (!whatsappService) return;

      const status = whatsappService.getConnectionStatus();
      if (status.qr) {
        // Convert QR to data URL for easy rendering on client-side
        // status.qrDataURL = await qrcode.toDataURL(status.qr); // Commented out due to qrcode install issue
        status.qrDataURL = null; // Placeholder
        console.log("QR code available, but qrcode.toDataURL is disabled due to installation issues.");
      }
      res.json({ success: true, data: status });
    } catch (error) {
      console.error('Error getting active session status:', error);
      res.status(500).json({ success: false, message: 'Failed to get active session status.', error: error.message });
    }
  }

  async setSessionActive(req, res) {
    try {
      const { sessionId } = req.params;
      if (!sessionId) {
        return res.status(400).json({ success: false, message: 'Session ID is required.' });
      }
      const success = await setActiveSession(sessionId);
      if (success) {
        const whatsappService = getServiceInstance(res);
        if (!whatsappService) return; // Should be available if setActiveSession succeeded
        
        const status = whatsappService.getConnectionStatus();
        if (status.qr) {
           // status.qrDataURL = await qrcode.toDataURL(status.qr); // Commented out
           status.qrDataURL = null; // Placeholder
           console.log("QR code available, but qrcode.toDataURL is disabled due to installation issues.");
        }
        res.json({ success: true, message: `Session ${sessionId} is now active.`, data: status });
      } else {
        res.status(500).json({ success: false, message: `Failed to activate session ${sessionId}.` });
      }
    } catch (error) {
      console.error(`Error activating session ${req.params.sessionId}:`, error);
      res.status(500).json({ success: false, message: 'Failed to activate session.' });
    }
  }

  async deleteSessionHandler(req, res) {
    try {
      const { sessionId } = req.params;
      if (!sessionId) {
        return res.status(400).json({ success: false, message: 'Session ID is required.' });
      }
      const currentActiveSessionId = getActiveSessionId();
      if (sessionId === currentActiveSessionId) {
        return res.status(400).json({ success: false, message: 'Cannot delete the currently active session. Switch to another session first.' });
      }
      const deleted = sessionManager.deleteSession(sessionId);
      if (deleted) {
        res.json({ success: true, message: `Session ${sessionId} deleted.` });
      } else {
        // deleteSession in sessionManager currently returns true even if dir doesn't exist.
        // This path might not be hit unless deleteSession is changed to be more strict.
        res.status(404).json({ success: false, message: `Session ${sessionId} not found or could not be deleted.` });
      }
    } catch (error) {
      console.error(`Error deleting session ${req.params.sessionId}:`, error);
      res.status(500).json({ success: false, message: 'Failed to delete session.' });
    }
  }
}

module.exports = new MessageController();