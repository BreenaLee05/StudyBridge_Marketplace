import User from "../models/user.js";
import jwt from "jsonwebtoken";

export async function verifyToken(req, res, next) {
    const authHeader = req.headers.authorization;

    // Missing Header
    if (!authHeader) {
        return res.status(401).json({ error: "Missing authorization header" });
    }

    // Malformed Header
    if (!authHeader.startsWith("Bearer ")) {
        return res.status(401).json({ error: "Malformed authorization header" });
    }

    const token = authHeader.split(" ")[1];

    // Missing token
    if (!token) {
        return res.status(401).json({ error: "Missing bearer token" });
    }

    try {
        // JWT Signature Verification
        const decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
        const user = await User.findById(decoded.userId);

        if (!user) {
            return res.status(401).json({ error: "User not found" });
        }

        // Mismatch tokenVersion
        if (user.tokenVersion !== decoded.tokenVersion) {
            return res.status(401).json({ error: "Session has been invalidated, please log in again" });
        }

        // Upon Success
        req.user = {
            userId: user._id,
            role: user.role,
            fullName: user.fullName
        };

        next();

    } catch (error) {

        console.log("ERROR NAME:", error.name);
        console.log("ERROR MESSAGE:", error.message);
        console.log("FULL ERROR:", error);
        if (error.name === "TokenExpiredError") {
            return res.status(401).json({ error: "Token has expired, please log in again" });
        }
        if (error.name === "JsonWebTokenError") {
            return res.status(401).json({ error: "Invalid token signature" });
        }
        return res.status(401).json({ error: "Invalid token" });
    }
}