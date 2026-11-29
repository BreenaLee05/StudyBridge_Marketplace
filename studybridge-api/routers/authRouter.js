import express from "express";
import mongoose from "mongoose";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import User from "../models/user.js";
import SessionBooking from "../models/sessionBooking.js";
import { verifyToken } from "../middleware/verifyToken.js";


const router = express.Router();
const SALT_ROUNDS = 10;

async function getReliabilityScore(userId, role) {
    const matchField = role === "learner" ? "learnerId" : "tutorId";

    const [result] = await SessionBooking.aggregate([
        // [] means use the value stored inside matchField as the property name
        // Example: "tutorId": ...        
        { $match: { [matchField]: new mongoose.Types.ObjectId(userId) } },
        {
            $group: {
                _id: null,

                totalBookings: {
                    $sum: 1
                },

                cancelledByThisUser: {
                    $sum: {
                        $cond: [
                            {
                                $eq: ["$cancelledBy", role]
                            },
                            1,
                            0
                        ]
                    }
                }
            }
        },
        {
            $project: {
                _id: 0,

                reliabilityScore: {
                    $cond: [
                        { $eq: ["$totalBookings", 0] },
                        100,
                        {
                            // Round either up or down
                            $round: [
                                {
                                    $subtract: [
                                        100,
                                        {
                                            $multiply: [
                                                {
                                                    $divide: [
                                                        "$cancelledByThisUser",
                                                        "$totalBookings"
                                                    ]
                                                },
                                                100
                                            ]
                                        }
                                    ]
                                },
                                0 // Round to 0 decimal places (whole number)
                            ]
                        }
                    ]
                }
            }
        }
    ]);

    // Return 100 when result is not found, meaning zero booking
    return result ? result.reliabilityScore : 100;
}

/** REGISTER USER */
router.post("/auth/register", async (req, res) => {
    try {
        const { fullName, email, password, role } = req.body ?? {};

        // All Fields Validation
        if (!fullName) {
            return res.status(400).json({ error: "Full name is required." });
        }

        if (!email) {
            return res.status(400).json({ error: "Email is required." });
        }

        if (!password) {
            return res.status(400).json({ error: "Password is required." });
        }

        if (!role) {
            return res.status(400).json({ error: "Role is required." });
        } else if (role !== "learner" && role !== "tutor") {
            return res.status(400).json({ error: "Role must be a learner or a tutor. " });
        }

        // Password Complexity Validation
        function isPasswordComplex(password) {
            return (
                password.length >= 8 &&
                /[A-Z]/.test(password) &&
                /[a-z]/.test(password) &&
                /[0-9]/.test(password) &&
                /[^A-Za-z0-9]/.test(password)
            );
        }

        // Check password Complexity
        if (!isPasswordComplex(password)) {
            return res.status(400).json({
                error: "Password must be at least 8 characters and include an uppercase letter, a lowercase letter, a number, and a special character"
            });
        }

        // Reject Existing Email
        const existingUser = await User.findOne({ email });

        if (existingUser) {
            return res.status(409).json({ error: "Email has been registered." });
        }

        // Password Hash
        const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

        const user = await User.create({
            fullName: fullName,
            email: email,
            passwordHash: passwordHash,
            role: role
        });

        return res.status(201).json({
            user: {
                id: user._id,
                fullName: user.fullName,
                email: user.email,
                role: user.role,
                createdDate: user.createdDate
            }
        });

    } catch (error) {
        // Duplicate email
        if (error.code === 11000) {
            return res.status(409).json({
                message: "Email already exists"
            });
        }

        // Mongoose validation error
        if (error instanceof mongoose.Error.ValidationError) {
            return res.status(400).json({
                message: error.message
            });
        }

        console.log("Registration failed: ", error);
    }
})

/** LOGIN USER */
router.post("/auth/login", async (req, res) => {

    try {
        const { email, password } = req.body ?? {};

        // Field Validation
        if (!email || !password) {
            return res.status(401).json({ error: "invalid email or password" });
        }

        // Unknown Password
        const user = await User.findOne({ email });
        if (!user) {
            return res.status(401).json({ error: "invalid email or password" });
        }

        // Validate Password
        const validPassword = await bcrypt.compare(
            password, user.passwordHash
        );

        if (!validPassword) {
            return res.status(401).json({ error: "invalid email or password" });
        }

        // Upon Success
        // Issue Token (Login)
        const token = jwt.sign(
            { userId: user._id, role: user.role, tokenVersion: user.tokenVersion },
            process.env.JWT_SECRET,
            { expiresIn: "2h", algorithm: "HS256" }
        );

        return res.status(200).json({
            token: token
        });

    } catch (error) {
        console.log("Login failed: ", error);
    }
})

/** LOGOUT USER */
router.post("/auth/logout", verifyToken, async (req, res) => {
    try {
        const user = await User.findById(req.user.userId);
        if (!user) {
            return res.status(401).json({ error: "User not found" });
        }

        // Increment token
        user.tokenVersion += 1;
        await user.save();

        return res.status(200).json({ message: `${user.fullName} logged out successfully!` });

    } catch (error) {
        console.log("Logout failed: ", error);
    }
})

/** GET USER PROFILE */
router.get("/auth/me", verifyToken, async (req, res) => {
    try {
        const user = await User.findById(req.user.userId);
        if (!user) {
            return res.status(401).json({ error: "User not found" });
        }

        const reliabilityScore = await getReliabilityScore(req.user.userId, req.user.role);

        return res.status(200).json({
            userId: user._id,
            fullName: user.fullName,
            email: user.email,
            role: user.role,
            createdDate: user.createdDate,
            greeting: `Hello, ${user.fullName.split(" ")[0]}!`,
            reliabilityScore: reliabilityScore
        });

    } catch (error) {
        console.log("Get profile failed: ", error);
    }
})


export default router;