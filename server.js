require("dotenv").config();
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const path = require("path");

const apiRoutes = require("./src/routes/api");
const dashboardRoutes = require("./src/routes/dashboard");
const whatsapp = require("./src/whatsapp");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "public")));

// Routes
app.use("/api", apiRoutes);
app.use("/", dashboardRoutes);

// Socket.io injection
app.set("io", io);

// Start WhatsApp Service
whatsapp.init(io);

// Start Server
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`[Server] SWAG V2 is running on http://localhost:${PORT}`);
});
