const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
app.use(cors());

// Free Server එක නිදාගන්න නොදී තියාගන්න Ping Route එක
app.get('/ping', (req, res) => {
    res.send('Server is awake!');
});

const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: "*", // ඕනෑම සයිට් එකකට කනෙක්ට් වෙන්න දෙනවා
        methods: ["GET", "POST"]
    }
});

// කවුරු කනෙක්ට් වෙලා ඉන්නවද කියලා මතක තියාගන්න
const activeUsers = {};

io.on('connection', (socket) => {
    console.log(`[+] New Connection: ${socket.id}`);

    // ඇප් එකක් මැච් එකට ජොයින් වෙද්දී
    socket.on('join-match', ({ matchId, appName }) => {
        socket.join(matchId);
        activeUsers[socket.id] = { matchId, appName };
        console.log(`[->] ${appName} joined match: ${matchId}`);
    });

    // සාමාන්‍ය ඩේටා පාස් කිරීම (Heartbeats, Scores, Updates)
    socket.on('broadcast', (data) => {
        const user = activeUsers[socket.id];
        if (user && user.matchId) {
            // තමන්ට ඇරෙන්න රූම් එකේ ඉන්න අනිත් අයට යවනවා
            socket.to(user.matchId).emit(data.event, data.payload);
        }
    });

    // යූසර් Tab එක Close කරපු ගමන් ක්ෂණිකව අල්ලගන්නවා (Instant Offline)
    socket.on('disconnect', () => {
        const user = activeUsers[socket.id];
        if (user) {
            console.log(`[-] ${user.appName} left match: ${user.matchId}`);
            
            // Updater එක හරි Admin එක හරි ගියා නම්, Monitor එකට ක්ෂණිකව කියනවා මෙයා ගියා කියලා
            socket.to(user.matchId).emit(`heartbeat_${user.appName}`, {
                app: user.appName,
                online: false,
                reason: 'Disconnected from Server'
            });
            delete activeUsers[socket.id];
        }
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});