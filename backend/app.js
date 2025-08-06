const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");

const app = express();
app.use(cors());

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "http://localhost:5173",
    methods: ["GET", "POST"]
  }
});

io.on("connection", (socket) => {
  console.log(`User connected: ${socket.id}`);

  socket.on("join-room", (roomId) => {
    const previousRooms = Array.from(socket.rooms).filter(room => room !== socket.id);
    previousRooms.forEach(room => socket.leave(room));

    socket.join(roomId);
    console.log(`${socket.id} joined room ${roomId}`);

    const room = io.sockets.adapter.rooms.get(roomId);
    const userCount = room ? room.size : 0;

    console.log(`Room ${roomId} now has ${userCount} users`);
    
    if (userCount === 1) {
      socket.emit("waiting");
    } else if (userCount === 2) {
      const otherUsers = Array.from(room).filter(id => id !== socket.id);
      if (otherUsers.length > 0) {
        const firstUser = otherUsers[0];
        io.to(firstUser).emit("create-offer");
      }
    } else {
      socket.emit("room-full");
      socket.leave(roomId);
    }
  });

  socket.on("offer", ({ roomId, sdp }) => {
    socket.to(roomId).emit("offer", sdp);
  });

  socket.on("answer", ({ roomId, sdp }) => {
    socket.to(roomId).emit("answer", sdp);
  });

  socket.on("ice-candidate", ({ roomId, candidate }) => {
    socket.to(roomId).emit("ice-candidate", candidate);
  });

  socket.on("disconnect", () => {
    console.log(`User disconnected: ${socket.id}`);
    
    Array.from(socket.rooms)
      .filter(room => room !== socket.id) 
      .forEach(roomId => {
        const room = io.sockets.adapter.rooms.get(roomId);
        if (room && room.size === 1) {
          const remainingUser = Array.from(room)[0];
          io.to(remainingUser).emit("partner-disconnected");
        }
      });
  });
});

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => {
  console.log(`Signaling server running on port ${PORT}`);
});