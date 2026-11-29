import express from "express";
import SessionBooking from "../models/sessionBooking.js";
import { verifyToken } from "../middleware/verifyToken.js";
import { requireRole } from "../middleware/requireRole.js";

const router = express.Router();

/** GET ADMIN ANALYTICS */
router.get(
    "/admin/analytics",
    verifyToken,
    requireRole("admin"),
    async (req, res) => {

        try {

            const [analytics] = await SessionBooking.aggregate([
                {
                    $facet: {

                        topSubjects: [
                            { $group: { _id: "$subjectId", bookingCount: { $sum: 1 } } },
                            { $sort: { bookingCount: -1 } },
                            { $limit: 5 },
                        ],

                        topTutors: [
                            { $match: { status: "completed" } },
                            { $group: { _id: "$tutorId", completedBookingCount: { $sum: 1 } } },
                            { $sort: { bookingCount: -1 } },
                            { $limit: 5 },
                        ],

                        rates: [
                            { $match: { status: { $ne: "requested" } } },
                            {
                                $group: {
                                    _id: null,
                                    completedCount: {
                                        $sum: {
                                            $cond: [
                                                { $eq: ["$status", "completed"] },
                                                1,
                                                0
                                            ]
                                        }
                                    },

                                    cancelledCount: {
                                        $sum: {
                                            $cond: [
                                                { $eq: ["$status", "cancelled"] },
                                                1,
                                                0
                                            ]
                                        }
                                    },

                                    total: { $sum: 1 }
                                }
                            },
                            {
                                $project: {
                                    _id: 0,

                                    completionRate: {
                                        $cond: [
                                            { $eq: ["$total", 0] },
                                            0,
                                            {
                                                $multiply: [
                                                    {
                                                        $divide: [
                                                            "$completedCount",
                                                            "$total"
                                                        ]
                                                    },
                                                    100
                                                ]
                                            }
                                        ]
                                    },

                                    cancellationRate: {
                                        $cond: [
                                            { $eq: ["$total", 0] },
                                            0,
                                            {
                                                $multiply: [
                                                    {
                                                        $divide: [
                                                            "$cancelledCount",
                                                            "$total"
                                                        ]
                                                    },
                                                    100
                                                ]
                                            }
                                        ]
                                    }
                                }
                            }
                        ],

                        estimatedRevenue: [
                            { $match: { status: "completed" } },
                            {
                                $lookup: {
                                    from: "availabilityslots",
                                    localField: "slotId",
                                    foreignField: "_id",
                                    as: "slot"
                                }
                            },
                            // Creates one separate document for each object
                            // Needed here because calculation needs to access the actual 
                            // slot instead of an array
                            { $unwind: "$slot" },
                            {
                                $group: {
                                    _id: null,
                                    total: {
                                        $sum: {
                                            $multiply: [
                                                "$agreedRate",
                                                {
                                                    $divide: [
                                                        "$slot.durationMinutes",
                                                        60
                                                    ]
                                                }
                                            ]
                                        }
                                    }
                                }
                            }
                        ]
                    }
                }
            ]);

            return res.status(200).json({
                topSubjects: analytics.topSubjects,
                topTutors: analytics.topTutors,
                completionRate: analytics.rates[0]?.completionRate || 0,
                cancellationRate: analytics.rates[0]?.cancellationRate || 0,
                estimatedRevenue: analytics.estimatedRevenue[0]?.total || 0
            });

        } catch (error) {
            console.log("Get statistics failed: ", error);
        }
    }
)

export default router;
