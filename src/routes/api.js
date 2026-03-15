const express = require("express");
const router = express.Router();
const multer = require("multer");
const whatsapp = require("../whatsapp");
const auth = require("../middleware/auth");
const fs = require("fs");
const path = require("path");
const { randomUUID } = require("crypto");
const { URL } = require("url");

// Path file JSON untuk templates
const TEMPLATES_FILE = path.join(__dirname, "../../data/templates.json");

function readTemplates() {
    if (!fs.existsSync(TEMPLATES_FILE)) return [];
    try { return JSON.parse(fs.readFileSync(TEMPLATES_FILE, "utf-8")); }
    catch { return []; }
}

function writeTemplates(data) {
    const dir = path.dirname(TEMPLATES_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(TEMPLATES_FILE, JSON.stringify(data, null, 2));
}


// Multer: simpan file di memory (buffer), tidak ke disk
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 16 * 1024 * 1024 } // max 16MB
});

const MAX_MEDIA_SIZE = 16 * 1024 * 1024;

function isValidHttpUrl(value) {
    try {
        const parsed = new URL(value);
        return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
        return false;
    }
}

function extractBase64Payload(input) {
    if (!input || typeof input !== "string") return null;

    const trimmed = input.trim();
    const dataUriMatch = trimmed.match(/^data:(.+?);base64,(.+)$/);

    if (dataUriMatch) {
        return {
            mimetype: dataUriMatch[1],
            base64: dataUriMatch[2]
        };
    }

    return {
        mimetype: null,
        base64: trimmed
    };
}

async function resolveMediaPayload(req) {
    if (req.file) {
        return {
            buffer: req.file.buffer,
            mimetype: req.file.mimetype,
            filename: req.file.originalname || "upload"
        };
    }

    const { imageUrl, imageBase64, filename, mimetype } = req.body;

    if (imageUrl) {
        if (!isValidHttpUrl(imageUrl)) {
            throw new Error("imageUrl must be a valid http/https URL");
        }

        const response = await fetch(imageUrl);
        if (!response.ok) {
            throw new Error(`Failed to download imageUrl: ${response.status} ${response.statusText}`);
        }

        const contentType = response.headers.get("content-type") || mimetype || "application/octet-stream";
        if (!contentType.startsWith("image/")) {
            throw new Error("imageUrl must point to an image");
        }

        const arrayBuffer = await response.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);
        if (buffer.length > MAX_MEDIA_SIZE) {
            throw new Error("Image exceeds 16MB limit");
        }

        const safeFilename = filename || path.basename(new URL(imageUrl).pathname) || "image";
        return {
            buffer,
            mimetype: contentType,
            filename: safeFilename
        };
    }

    if (imageBase64) {
        const payload = extractBase64Payload(imageBase64);
        if (!payload) {
            throw new Error("imageBase64 is invalid");
        }

        const resolvedMimetype = mimetype || payload.mimetype || "image/jpeg";
        if (!resolvedMimetype.startsWith("image/")) {
            throw new Error("imageBase64 mimetype must be an image type");
        }

        const buffer = Buffer.from(payload.base64, "base64");
        if (!buffer.length) {
            throw new Error("imageBase64 is empty or invalid");
        }
        if (buffer.length > MAX_MEDIA_SIZE) {
            throw new Error("Image exceeds 16MB limit");
        }

        return {
            buffer,
            mimetype: resolvedMimetype,
            filename: filename || "image"
        };
    }

    return null;
}


router.post("/send", auth, async (req, res) => {
    try {
        const { phone, message } = req.body;

        if (!phone || !message) {
            return res.status(400).json({ status: false, message: "Phone and message are required" });
        }

        const status = whatsapp.getStatus();
        if (status !== "connected") {
            return res.status(503).json({ status: false, message: "WhatsApp is not connected" });
        }

        const result = await whatsapp.sendMessage(phone, message);
        res.json({ status: true, message: "Message sent", data: result });
    } catch (error) {
        res.status(500).json({ status: false, message: "Failed to send message", error: error.message });
    }
});

// Endpoint untuk dashboard UI agar tahu API key (tanpa auth — UI perlu ini sebelum bisa auth)
router.get("/config", (req, res) => {
    res.json({ apiKey: process.env.API_KEY });
});

router.post("/send-media", auth, upload.single("file"), async (req, res) => {
    try {
        const { phone, caption = "" } = req.body;

        if (!phone) {
            return res.status(400).json({ status: false, message: "Phone is required" });
        }

        const status = whatsapp.getStatus();
        if (status !== "connected") {
            return res.status(503).json({ status: false, message: "WhatsApp is not connected" });
        }

        const media = await resolveMediaPayload(req);
        if (!media) {
            return res.status(400).json({
                status: false,
                message: "File, imageUrl, or imageBase64 is required"
            });
        }

        const result = await whatsapp.sendMedia(
            phone,
            media.buffer,
            media.mimetype,
            media.filename,
            caption
        );
        res.json({ status: true, message: "Media sent", data: result });
    } catch (error) {
        res.status(500).json({ status: false, message: "Failed to send media", error: error.message });
    }
});


router.get("/status", auth, (req, res) => {
    res.json({ status: true, data: { connection: whatsapp.getStatus() } });
});

router.post("/logout", auth, async (req, res) => {
    try {
        await whatsapp.logout();
        res.json({ status: true, message: "Logged out successfully" });
    } catch (error) {
        res.status(500).json({ status: false, message: "Logout failed", error: error.message });
    }
});

// ─── Templates CRUD ──────────────────────────────────────────────────────────
router.get("/templates", auth, (req, res) => {
    res.json({ status: true, data: readTemplates() });
});

router.post("/templates", auth, (req, res) => {
    const { name, message } = req.body;
    if (!name || !message) {
        return res.status(400).json({ status: false, message: "Name and message are required" });
    }
    const templates = readTemplates();
    const newTemplate = { id: randomUUID(), name: name.trim(), message: message.trim(), createdAt: new Date().toISOString() };
    templates.push(newTemplate);
    writeTemplates(templates);
    res.json({ status: true, data: newTemplate });
});

router.put("/templates/:id", auth, (req, res) => {
    const { name, message } = req.body;
    if (!name || !message) {
        return res.status(400).json({ status: false, message: "Name and message are required" });
    }
    const templates = readTemplates();
    const idx = templates.findIndex(t => t.id === req.params.id);
    if (idx === -1) return res.status(404).json({ status: false, message: "Template not found" });
    templates[idx] = { ...templates[idx], name: name.trim(), message: message.trim(), updatedAt: new Date().toISOString() };
    writeTemplates(templates);
    res.json({ status: true, data: templates[idx] });
});

router.delete("/templates/:id", auth, (req, res) => {
    const templates = readTemplates();
    const filtered = templates.filter(t => t.id !== req.params.id);
    if (filtered.length === templates.length) {
        return res.status(404).json({ status: false, message: "Template not found" });
    }
    writeTemplates(filtered);
    res.json({ status: true, message: "Template deleted" });
});

module.exports = router;
