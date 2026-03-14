const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } = require("@whiskeysockets/baileys");
const pino = require("pino");
const fs = require("fs");
const fsp = fs.promises;
const path = require("path");

let sock = null;
let io = null;
let status = "disconnected"; // disconnected, qr, connected
let lastQr = null;

async function init(socketIo) {
    io = socketIo;
    await connectToWhatsApp();

    // Listen for client requests via socket
    io.on("connection", (socket) => {
        socket.emit("status", status);
        if (status === "connected" && sock?.user) {
            socket.emit("user", sock.user);
        }
        // Kirim ulang QR ke client yang baru connect jika QR sedang aktif
        if (status === "qr" && lastQr) {
            socket.emit("qr", lastQr);
        }
    });
}

function emitLog(message, type = "info") {
    console.log(`[WhatsApp] ${message}`);
    if (io) io.emit("log", { message, type, time: new Date().toISOString() });
}

async function connectToWhatsApp() {
    const { state, saveCreds } = await useMultiFileAuthState('sessions');
    const { version, isLatest } = await fetchLatestBaileysVersion();

    emitLog(`Using WA v${version.join('.')}, isLatest: ${isLatest}`);

    sock = makeWASocket({
        version,
        logger: pino({ level: 'silent' }),
        printQRInTerminal: false,
        auth: state,
        browser: ['SWAG V2', 'Chrome', '1.0.0']
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect, qr } = update;

        if (qr) {
            status = "qr";
            lastQr = qr; // simpan QR terakhir untuk client yang terlambat connect
            emitLog("QR Code received, please scan");
            if (io) io.emit("qr", qr);
            if (io) io.emit("status", status);
        }

        if (connection === 'close') {
            const shouldReconnect = (lastDisconnect.error)?.output?.statusCode !== DisconnectReason.loggedOut;
            emitLog(`Connection closed. Reconnecting: ${shouldReconnect}`, "error");

            if (shouldReconnect) {
                status = "disconnected";
                if (io) io.emit("status", status);
                connectToWhatsApp();
            } else {
                status = "disconnected";
                emitLog("Logged out from WhatsApp", "error");
                await deleteSession();
                if (io) io.emit("status", status);
            }
        } else if (connection === 'open') {
            status = "connected";
            lastQr = null; // reset QR setelah berhasil connect
            emitLog("Connected to WhatsApp successfully!", "success");
            if (io) {
                io.emit("status", status);
                io.emit("user", sock.user);
            }
        }
    });
}

async function sendMessage(phoneNumber, message) {
    if (!sock || status !== "connected") {
        throw new Error("WhatsApp is not connected");
    }

    let formattedPhone = phoneNumber.replace(/\D/g, '');
    if (!formattedPhone.endsWith('@s.whatsapp.net')) {
        formattedPhone = `${formattedPhone}@s.whatsapp.net`;
    }

    // Check if number exists on WA
    const [result] = await sock.onWhatsApp(formattedPhone);
    if (!result || !result.exists) {
        throw new Error("Number is not registered on WhatsApp");
    }

    const jid = result.jid;
    const sentMsg = await sock.sendMessage(jid, { text: message });
    emitLog(`Message sent to ${phoneNumber}`);
    return sentMsg;
}

async function sendMedia(phoneNumber, fileBuffer, mimetype, filename, caption = "") {
    if (!sock || status !== "connected") {
        throw new Error("WhatsApp is not connected");
    }

    let formattedPhone = phoneNumber.replace(/\D/g, '');
    if (!formattedPhone.endsWith('@s.whatsapp.net')) {
        formattedPhone = `${formattedPhone}@s.whatsapp.net`;
    }

    const [result] = await sock.onWhatsApp(formattedPhone);
    if (!result || !result.exists) {
        throw new Error("Number is not registered on WhatsApp");
    }

    const jid = result.jid;
    let msgContent;

    if (mimetype.startsWith('image/')) {
        msgContent = { image: fileBuffer, caption, mimetype };
    } else if (mimetype.startsWith('video/')) {
        msgContent = { video: fileBuffer, caption, mimetype };
    } else if (mimetype.startsWith('audio/')) {
        msgContent = { audio: fileBuffer, mimetype, ptt: false };
    } else {
        msgContent = { document: fileBuffer, mimetype, fileName: filename, caption };
    }

    const sentMsg = await sock.sendMessage(jid, msgContent);
    emitLog(`Media sent to ${phoneNumber} [${filename}]`);
    return sentMsg;
}

async function logout() {
    if (sock) {
        await sock.logout();
    }
    await deleteSession();
    status = "disconnected";
    if (io) io.emit("status", status);
}

async function deleteSession() {
    const sessionPath = path.join(__dirname, '..', 'sessions');
    try {
        if (fs.existsSync(sessionPath)) {
            await fsp.rm(sessionPath, { recursive: true, force: true });
            emitLog("Session data deleted");
        }
    } catch (err) {
        emitLog(`Failed to delete session: ${err.message}`, "error");
    }
}

function getStatus() {
    return status;
}

module.exports = {
    init,
    sendMessage,
    sendMedia,
    getStatus,
    logout
};
