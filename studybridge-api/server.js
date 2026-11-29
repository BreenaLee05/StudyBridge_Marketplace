import express from "express";
import mongoose from "mongoose";
import http from "http";
import { Server } from "socket.io";
import cors from "cors";
import authRouter from "./routers/authRouter.js";
import tutorsRouter from "./routers/tutorsRouter.js";
import subjectsRouter from "./routers/subjectsRouter.js";
import slotsRouter from "./routers/slotsRouter.js";
import bookingsRouter from "./routers/bookingsRouter.js";
import learnersRouter from "./routers/learnersRouter.js";
import adminRouter from "./routers/adminRouter.js";
import waitlistRouter from "./routers/waitlistRouter.js";
import path from "path";
import { fileURLToPath } from "url";

const app = express();
const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Every REST route — GET/POST/PUT/DELETE/PATCH
app.use(cors({ origin: "http://localhost:4200"}));
app.use(express.json());

const PORT = process.env.PORT ?? 8080;

/** Socket.io setup */
// The Socket.io handshake only — nothing REST-related
const server = http.createServer(app);
const io = new Server(server, {
    cors: { origin: "http://localhost:4200" }
});

app.set("io", io)



/** Routes */
app.use("/api/34475699", authRouter);
app.use("/api/34475699", tutorsRouter);
app.use("/api/34475699", subjectsRouter);
app.use("/api/34475699", slotsRouter);
app.use("/api/34475699", bookingsRouter);
app.use("/api/34475699", learnersRouter);
app.use("/api/34475699", adminRouter);
app.use("/api/34475699", waitlistRouter);

/** Serve the Angular production build */
const angularDistPath = path.join(
    __dirname,
    "../studybridge-frontend/dist/studybridge-frontend/browser"
);

app.use(express.static(angularDistPath));

/** Handle Angular routes, including page refreshes */
app.use((req, res, next) => {
    if (req.method !== "GET" || req.path.startsWith("/api/")) {
        return next();
    }

    res.sendFile(path.join(angularDistPath, "index.html"));
});

/** Reject all invalid endpoints with 404 */
app.use((req, res) => {
    res.status(404).json({
        error: "Endpoint not found"
    });
})

/** Database Connection */
async function connectToDatabase() {
    await mongoose.connect(process.env.MONGODB_URI, { dbName: process.env.DB_NAME });
    console.log("Connected to MongoDB");
}

connectToDatabase()
    .then(() => server.listen(PORT, () => console.log(`Server running at http://localhost:${PORT}/api/34475699/`)))
    .catch((err) => {
    console.error("MongoDB connection failed:", err.message);
    process.exit(1);
});
