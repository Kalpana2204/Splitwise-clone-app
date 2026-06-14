require("dotenv").config();
const express = require("express");
const http = require("http");
const cors = require("cors");
const { Server } = require("socket.io");

// Import routes
const authRoutes = require("./routes/auth");
const groupRoutes = require("./routes/groups");
const expenseRoutes = require("./routes/expenses");
const settlementRoutes = require("./routes/settlements");
const balanceRoutes = require("./routes/balances");

const app = express();
const server = http.createServer(app);

// Configure CORS
const corsOptions = {
  origin: "*", // Adjust for production deployment
  methods: ["GET", "POST", "PUT", "DELETE"],
  credentials: true
};

app.use(cors(corsOptions));
app.use(express.json());

// Initialize Socket.io
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// Middleware to expose Socket.io server to routers
app.use((req, res, next) => {
  req.io = io;
  next();
});

// Health check endpoint
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", time: new Date() });
});

// Mount routes
app.use("/api/auth", authRoutes);
app.use("/api/groups", groupRoutes);
app.use("/api/expenses", expenseRoutes);
app.use("/api/settlements", settlementRoutes);
app.use("/api/balances", balanceRoutes);

// Socket.io Events
io.on("connection", (socket) => {
  console.log("Client connected:", socket.id);

  // Client joins an expense chat room
  socket.on("join_expense", ({ expenseId }) => {
    socket.join(`expense:${expenseId}`);
    console.log(`Socket ${socket.id} joined room expense:${expenseId}`);
  });

  // Client leaves an expense chat room
  socket.on("leave_expense", ({ expenseId }) => {
    socket.leave(`expense:${expenseId}`);
    console.log(`Socket ${socket.id} left room expense:${expenseId}`);
  });

  socket.on("disconnect", () => {
    console.log("Client disconnected:", socket.id);
  });
});

// Start listening
const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`Server running in ${process.env.NODE_ENV || "development"} mode on port ${PORT}`);
});
