import express from "express";
import TutorProfile from "../models/tutorProfile.js";
import SessionBooking from "../models/sessionBooking.js";
import { verifyToken } from "../middleware/verifyToken.js";
import { requireRole } from "../middleware/requireRole.js";

const router = express.Router();

/** GET TUTOR RECOMMENDATIONS FOR LEARNERS */
router.get(
    "/learners/me/recommendations",
    verifyToken,
    requireRole("learner"),
    async (req, res) => {

        try {

            const completedBookings = await SessionBooking.find({
                learnerId: req.user.userId,
                status: "completed"
            });

            const subjectIds = completedBookings.map(
                booking => booking.subjectId
            );

            const bookedBookings = await SessionBooking.find({
                learnerId: req.user.userId
            });

            const bookedTutorIds = bookedBookings.map(
                booking => booking.tutorId
            );

            let recommendations = [];

            if (subjectIds.length > 0) {
                recommendations = await TutorProfile.aggregate([

                    // Find tutors who teach at least one subject 
                    // from the user's completed bookings
                    {
                        $match: {
                            subjects: { $in: subjectIds },
                            userId: { $nin: bookedTutorIds }
                        }
                    },

                    // Join documents from another collection, Reviews
                    // Get reviews for each tutor
                    {
                        $lookup: {
                            from: "reviews",
                            localField: "userId",
                            foreignField: "tutorId",
                            as: "reviews"
                        }
                    },

                    // Calculate Live Average Rating and Review Count
                    {
                        $addFields: {
                            averageRating: {
                                $avg: "$reviews.rating"
                            },
                            reviewCount: {
                                $size: "$reviews"
                            }
                        }
                    },

                    // To get user details, including fullName
                    {
                        $lookup: {
                            from: "users",
                            localField: "userId",
                            foreignField: "_id",
                            as: "user"
                        }
                    },

                    { $unwind: "$user" },
                    { $sort: { averageRating: -1 } },
                    { $limit: 5 },
                    {
                        $project: {
                            _id: 0,
                            userId: 1,
                            fullName: "$user.fullName",
                            bio: 1,
                            hourlyRate: 1,
                            averageRating: 1,
                            reviewCount: 1

                        }
                    }
                ])
            };

            if (recommendations.length === 0) {
                recommendations = await TutorProfile.aggregate([
                    // Join documents from another collection, Reviews
                    // Get reviews for each tutor
                    {
                        $lookup: {
                            from: "reviews",
                            localField: "userId",
                            foreignField: "tutorId",
                            as: "reviews"
                        }
                    },

                    // Calculate Live Average Rating and Review Count
                    {
                        $addFields: {
                            averageRating: {
                                $avg: "$reviews.rating"
                            },
                            reviewCount: {
                                $size: "$reviews"
                            }
                        }
                    },

                    // To get user details, including fullName
                    {
                        $lookup: {
                            from: "users",
                            localField: "userId",
                            foreignField: "_id",
                            as: "user"
                        }
                    },

                    { $unwind: "$user" },
                    { $sort: { averageRating: -1 } },
                    { $limit: 5 },
                    {
                        $project: {
                            _id: 0,
                            userId: 1,
                            fullName: "$user.fullName",
                            bio: 1,
                            hourlyRate: 1,
                            averageRating: 1,
                            reviewCount: 1
                        }
                    }
                ])
            };

            return res.status(200).json({ recommendations: recommendations });

        } catch (error) {
            console.log("Get statistics failed: ", error);
        }

    }
)

export default router;
