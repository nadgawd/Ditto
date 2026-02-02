const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
app.use(cors());

const server = http.createServer(app);

const io = new Server(server, {
    cors: {
        origin: "*", // Allow all origins for simplicity in dev
        methods: ["GET", "POST"]
    }
});

// Store waiting users per mode
const waitingUsers = {
    text: null,
    video: null
};
const partners = {}; // Map socket.id -> partner.id
const userModes = {}; // Map socket.id -> 'text' | 'video'

// Moderation Storage
const reports = {}; // Map IP -> { count: number, timestamp: number }
const bannedIPs = {}; // Map IP -> expiryTimestamp

const BAN_DURATION = 60 * 60 * 1000; // 1 hour
const REPORT_THRESHOLD = 3;
const REPORT_WINDOW = 10 * 60 * 1000; // 10 minutes

const broadcastUserCount = () => {
    // Count users in each mode
    let textCount = 0;
    let videoCount = 0;
    
    Object.values(userModes).forEach(mode => {
        if (mode === 'text') textCount++;
        if (mode === 'video') videoCount++;
    });

    io.emit('user-count', { text: textCount, video: videoCount });
};

io.on('connection', (socket) => {
    const ip = socket.handshake.address; 
    console.log(`User connected: ${socket.id} from ${ip}`);
    broadcastUserCount();

    // Check Ban Status
    if (bannedIPs[ip] && bannedIPs[ip] > Date.now()) {
        console.log(`Banned user tried to connect: ${ip}`);
        socket.emit('banned', { expiry: bannedIPs[ip] });
        socket.disconnect();
        return;
    }

    socket.on('join-queue', (mode = 'text') => {
        // Validate Mode
        if (mode !== 'text' && mode !== 'video') mode = 'text';
        
        // Track user mode
        userModes[socket.id] = mode;
        broadcastUserCount();

        if (waitingUsers[mode]) {
            // Match found in same mode!
            const partnerId = waitingUsers[mode].id;
            
            // Store relationship
            partners[socket.id] = partnerId;
            partners[partnerId] = socket.id;

            // Notify both users
            io.to(partnerId).emit('matched', { partnerId: socket.id, initiator: true });
            io.to(socket.id).emit('matched', { partnerId: waitingUsers[mode].id, initiator: false });
            
            console.log(`Matched [${mode}]: ${partnerId} & ${socket.id}`);
            waitingUsers[mode] = null;
        } else {
            // No one waiting in this mode, add to queue
            waitingUsers[mode] = socket;
            console.log(`User ${socket.id} added to ${mode} queue`);
        }
    });

    // Signaling handling
    socket.on('signal', (data) => {
        const { target, signal } = data;
        io.to(target).emit('signal', { sender: socket.id, signal });
    });

    socket.on('send-message', (data) => {
        const { target, message } = data;
        io.to(target).emit('receive-message', { sender: socket.id, message });
    });

    socket.on('skip', (targetId) => {
        // Only allow skipping if we are currently partnered with targetId
        if (partners[socket.id] !== targetId) {
            console.log(`Ignored skip request from ${socket.id} for non-partner ${targetId}`);
            // Still clean up self just in case? Or assume client state is wrong.
            // If client thinks it's partnered but server says no, maybe force clear client?
            // But let's just cleanup self from map if present.
            if (partners[socket.id]) delete partners[socket.id];
            return;
        }

        if (targetId) {
            io.to(targetId).emit('partner-disconnected');
            // Cleanup
            delete partners[targetId];
        }
        delete partners[socket.id];
    });

    socket.on('report-user', (targetId) => {
        if (!targetId) return;

        const targetSocket = io.sockets.sockets.get(targetId);
        if (!targetSocket) return;

        const targetIP = targetSocket.handshake.address;
        console.log(`Report received against ${targetIP}`);

        const now = Date.now();
        const record = reports[targetIP] || { count: 0, timestamp: now };

        if (now - record.timestamp > REPORT_WINDOW) {
            record.count = 0;
            record.timestamp = now;
        }

        record.count++;
        reports[targetIP] = record;

        console.log(`User ${targetIP} report count: ${record.count}`);

        if (record.count >= REPORT_THRESHOLD) {
            bannedIPs[targetIP] = now + BAN_DURATION;
            console.log(`BANNED IP: ${targetIP}`);
            
            io.to(targetId).emit('banned', { expiry: bannedIPs[targetIP] });
            targetSocket.disconnect();
        }
    });

    socket.on('disconnect', () => {
        console.log(`User disconnected: ${socket.id}`);
        
        // Remove from waiting queues
        if (waitingUsers.text === socket) waitingUsers.text = null;
        if (waitingUsers.video === socket) waitingUsers.video = null;
        
        // Remove from modes
        delete userModes[socket.id];
        broadcastUserCount();
        
        const partnerId = partners[socket.id];
        if (partnerId) {
            io.to(partnerId).emit('partner-disconnected');
            delete partners[partnerId];
        }
        delete partners[socket.id];
    });
});

const PORT = 5001;
server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
