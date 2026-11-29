import express from "express";
import mongoose from "mongoose";
import User from "../models/user.js";
import Review from "../models/review.js";
import AvailabilitySlot from "../models/availabilitySlot.js";
import TutorProfile from "../models/tutorProfile.js";
import Subject from "../models/subject.js";
import { verifyToken } from "../middleware/verifyToken.js";
import { requireRole } from "../middleware/requireRole.js";


const router = express.Router();

/** CREATE TUTOR PROFILE */
router.post(
    "/tutors/profile",
    verifyToken,
    requireRole("tutor"),
    async (req, res) => {

        try {

            const existingTutorProfile = await TutorProfile.findOne({ userId: req.user.userId });

            // Existing Profile Exists
            if (existingTutorProfile) {
                return res.status(409).json({ error: "Tutor profile already exists" });
            }

            // Validate Hourly Rate
            if (req.body.hourlyRate < 5 || req.body.hourlyRate > 200) {
                return res.status(400).json({ error: "Hourly rate must be between 5 and 200" });
            }

            // Validate Subjects
            for (const subjectId of req.body.subjects) {
                const subject = await Subject.findById(subjectId);

                if (!subject) {
                    return res.status(400).json({ error: `Invalid subject: ${subjectId}` });
                }
            }

            // No existing profile and validation succeeds, create new authenticated tutor's profile
            const profile = await TutorProfile.create({
                userId: req.user.userId,
                bio: req.body.bio,
                hourlyRate: req.body.hourlyRate,
                subjects: req.body.subjects,
                photoUrl: req.body.photoUrl ?? ""
            })
            return res.status(201).json({ profile: profile });

        } catch (error) {
            console.log("Get tutor profile failed: ", error);
        }
    }
)

/** EDIT TUTOR PROFILE */
router.put(
    "/tutors/profile",
    verifyToken,
    requireRole("tutor"),
    async (req, res) => {

        try {
            const { bio, hourlyRate, subjects, photoUrl } = req.body ?? {};

            // Hourly Rate Validation
            if (hourlyRate === undefined) {
                return res.status(400).json({ error: "Hourly rate is required" });
            }

            if (hourlyRate < 5 || hourlyRate > 200) {
                return res.status(400).json({ error: "Hourly rate must be between 5 and 200" });
            }

            // Subjects Validation
            if (subjects === undefined) {
                return res.status(400).json({ error: "Subjects are required" });
            }

            for (const subjectId of subjects) {
                const subject = await Subject.findById(subjectId);

                if (!subject) {
                    return res.status(400).json({ error: `Invalid subject: ${subjectId}` });
                }
            }

            const profile = await TutorProfile.findOne({ userId: req.user.userId });

            if (!profile) {
                return res.status(404).json({ error: "Tutor has no profile yet" });
            }

            const updateFields = {
                bio: bio === undefined ? "" : bio,
                hourlyRate: hourlyRate,
                subjects: subjects
            };

            // Only update the photo if photoUrl was provided
            if (photoUrl !== undefined) {
                updateFields.photoUrl = photoUrl;
            }

            const updatedProfile = await TutorProfile.findByIdAndUpdate(
                profile._id,
                {
                    $set: updateFields
                },
                { new: true, runValidators: true }
            );

            return res.status(200).json({ profile: updatedProfile });

        } catch (error) {
            console.log("Update tutor profile failed: ", error);
        }
    }
)

/** SEARCH TUTOR */
router.get(
    "/tutors/search",
    verifyToken,
    async (req, res) => {

        try {
            const {
                subject,
                availableThisWeek,
                minPrice,
                maxPrice,
                minRating,
            } = req.query;

            const pipeline = [];

            // Get user information
            pipeline.push({
                $lookup: {
                    from: "users",
                    localField: "userId",
                    foreignField: "_id",
                    as: "user"
                }
            });
            pipeline.push({ $unwind: "$user" });

            // Get subject information
            pipeline.push({
                $lookup: {
                    from: "subjects",
                    localField: "subjects",
                    foreignField: "_id",
                    as: "subjectDetails"
                }
            });

            // Get reviews
            pipeline.push({
                $lookup: {
                    from: "reviews",
                    localField: "userId",
                    foreignField: "tutorId",
                    as: "reviews"
                }
            });

            // Subject Filter
            if (subject) {
                pipeline.push({
                    $match: { "subjectDetails.name": new RegExp(`^${subject}$`, "i") }
                })
            }

            // Price Range Filter
            const priceRange = {};
            if (!Number.isNaN(Number(minPrice))) {
                priceRange.$gte = Number(minPrice);
            }

            if (!Number.isNaN(Number(maxPrice))) {
                priceRange.$lte = Number(maxPrice);
            }

            if (Object.keys(priceRange).length > 0) {
                pipeline.push({
                    $match: { hourlyRate: priceRange }
                });
            }

            // Get Average Rating and Review Count
            pipeline.push({
                $addFields: {
                    averageRating: {
                        $avg: "$reviews.rating"
                    },
                    reviewCount: {
                        $size: "$reviews"
                    }
                }
            });

            // Minimum Rating Filter
            if (!Number.isNaN(Number(minRating))) {
                pipeline.push({
                    $match: { averageRating: { $gte: Number(minRating) } }
                });
            }

            // Available This Week Filter
            if (availableThisWeek === "true") {
                const now = new Date();
                const nextWeek = new Date();
                nextWeek.setDate(now.getDate() + 6);

                pipeline.push({
                    $lookup: {
                        from: "availabilityslots",
                        let: { tutorId: "$userId" },
                        pipeline: [{
                            $match: {
                                $expr: {
                                    $and: [
                                        { $eq: ["$tutorId", "$$tutorId"] },
                                        { $eq: ["$isBooked", false] },
                                        { $gte: ["$date", now] },
                                        { $lte: ["$date", nextWeek] }
                                    ]
                                }
                            }
                        }],
                        as: "availableSlots"
                    }
                });

                pipeline.push({
                    $match: {
                        "availableSlots.0": {
                            $exists: true
                        }
                    }
                });
            }

            // Sort by Highest Rating
            pipeline.push({
                $sort: {
                    averageRating: -1
                }
            });

            // Return Tutor Summaries
            pipeline.push({
                $project: {
                    _id: 0,
                    userId: 1,
                    fullName: "$user.fullName",
                    bio: 1,
                    hourlyRate: 1,
                    subjects: "$subjectDetails.name",
                    averageRating: 1,
                    reviewCount: 1,
                    photoUrl: 1
                }
            })

            const tutorSummaries = await TutorProfile.aggregate(pipeline);

            return res.status(200).json({
                tutors: tutorSummaries
            });

        } catch (error) {
            console.log("Search tutor failed: ", error);
        }
    }
)

/** Calculate average rating and review count */
async function getTutorRating(tutorId) {
    const [summary] = await Review.aggregate([
        { $match: { tutorId: new mongoose.Types.ObjectId(tutorId) } },
        {
            $group: {
                _id: "$tutorId",
                averageRating: { $avg: "$rating" },
                reviewCount: { $sum: 1 }
            }
        }
    ]);

    return {
        averageRating: summary ? summary.averageRating : null,
        reviewCount: summary ? summary.reviewCount : 0
    }
}

/** GET TUTOR */
router.get(
    "/tutors/:userId",
    verifyToken,
    async (req, res) => {
        try {
            const tutorId = req.params.userId;
            const tutor = await User.findById(tutorId);
            if (!tutor) {
                return res.status(404).json({ error: "Tutor not found" });
            }

            // Find tutor profile and populate subjects
            const profile = await TutorProfile.findOne({
                userId: tutorId
            }).populate("subjects", "name");

            if (!profile) {
                return res.status(404).json({ error: "Tutor has no profile yet" });
            }

            const { averageRating, reviewCount } = await getTutorRating(tutorId);

            // Get Tutor Availability Slots
            const availableSlots = await AvailabilitySlot.find({
                tutorId: tutorId,
                isBooked: false
            });

            // Get Tutor Review
            // Model.find(filter, projection)
            const tutorReview = await Review.find(
                { tutorId: tutorId },
                { _id: 0, rating: 1, comment: 1, createdDate: 1 }
            )

            // Tutor Public Profile
            const publicProfile = {
                profile: {
                    fullName: tutor.fullName,
                    bio: profile.bio,
                    hourlyRate: profile.hourlyRate,
                    subjects: profile.subjects.map(subject => subject.name),
                    photoUrl: profile.photoUrl
                },
                averageRating: averageRating,
                reviewCount: reviewCount,
                availableSlots: availableSlots,
                reviews: tutorReview
            }

            return res.status(200).json(publicProfile);

        } catch (error) {
            console.log("Update tutor profile failed: ", error);
        }
    }
)

export default router;



