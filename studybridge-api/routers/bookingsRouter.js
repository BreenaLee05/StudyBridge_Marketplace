import express from "express";
import Review from "../models/review.js";
import AvailabilitySlot from "../models/availabilitySlot.js";
import TutorProfile from "../models/tutorProfile.js";
import SessionBooking from "../models/sessionBooking.js";
import { verifyToken } from "../middleware/verifyToken.js";
import { requireRole } from "../middleware/requireRole.js";
import { GoogleGenAI } from "@google/genai";


const router = express.Router();

const ai = process.env.GEMINI_API_KEY
    ? new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
    : null;

/** CREATE BOOKING */
router.post(
    "/bookings",
    verifyToken,
    requireRole("learner"),
    async (req, res) => {
        const io = req.app.get("io");

        try {
            const { slotId, subjectId } = req.body;

            const slot = await AvailabilitySlot.findById(slotId);
            if (!slot) {
                return res.status(404).json({ error: "Slot not found" });
            }

            // Get Tutor Profile
            const tutorProfile = await TutorProfile.findOne({
                userId: slot.tutorId
            });
            if (!tutorProfile) {
                return res.status(404).json({ error: "Tutor profile not found" });
            }

            // Check only the subject to book belongs to the tutor of the slot
            const tutorSubjects = tutorProfile.subjects.some(
                id => id.toString() === subjectId
            );

            if (!tutorSubjects) {
                return res.status(400).json({ message: "This tutor does not teach this subject" });
            }

            const availableSlot = await AvailabilitySlot.findOneAndUpdate(
                { _id: slotId, isBooked: false },
                { $set: { isBooked: true } },
                { new: true }
            );

            if (!availableSlot) {
                return res.status(409).json({ error: "Slot no longer available" });
            }

            const sessionBooking = await SessionBooking.create({
                learnerId: req.user.userId,
                tutorId: availableSlot.tutorId,
                subjectId: subjectId,
                slotId: availableSlot._id,
                agreedRate: tutorProfile.hourlyRate,
                status: "requested"
            });

            io.emit("slot:booked", {
                slotId: String(availableSlot._id),
                tutorId: String(AvailabilitySlot.tutorId)
            });

            return res.status(201).json({ booking: sessionBooking });

        } catch (error) {
            if (error instanceof mongoose.Error.ValidationError) {
                return res.status(400).json({
                    error: error.message
                });
            }

            console.log("Booking failed: ", error);
        }

    }
)

/** GET MY BOOKINGS */
router.get(
    "/bookings/mine",
    verifyToken,
    requireRole("learner", "tutor"),
    async (req, res) => {

        try {

            let filter;

            if (req.user.role === "learner") {
                filter = { learnerId: req.user.userId };

            } else if (req.user.role === "tutor") {
                filter = { tutorId: req.user.userId }
            }

            const bookings = await SessionBooking.find(filter);

            return res.status(200).json(bookings);


        } catch (error) {
            console.log("Get bookings failed: ", error);

        }

    }
)

/** CONFIRM SCHEDULED BOOKING */
router.patch(
    "/bookings/:bookingId/confirm",
    verifyToken,
    requireRole("tutor"),
    async (req, res) => {

        try {

            const existingBooking = await SessionBooking.findById(req.params.bookingId);

            if (!existingBooking) {
                return res.status(404).json({
                    error: "Booking not found"
                });
            }

            if (!existingBooking.tutorId.equals(req.user.userId)) {
                return res.status(403).json({
                    error: "You are not authorized to confirm this booking"
                });
            }

            const booking = await SessionBooking.findOneAndUpdate(
                {
                    _id: req.params.bookingId,
                    tutorId: req.user.userId,
                    status: "requested"
                },
                { $set: { status: "confirmed" } },
                { new: true }
            );

            if (!booking) {
                return res.status(409).json({
                    error: `A confirmed booking cannot be confirmed. Current status: ${existingBooking.status}`
                });
            }

            return res.status(200).json({ confirmedBooking: booking });

        } catch (error) {
            console.log("Confirm booking failed: ", error);
        }
    }
)

/** COMPLETE CONFIRMED BOOKING */
router.patch(
    "/bookings/:bookingId/complete",
    verifyToken,
    requireRole("tutor"),
    async (req, res) => {

        try {

            const existingBooking = await SessionBooking.findById(req.params.bookingId);
            if (!existingBooking) {
                res.status(404).json({
                    error: "Booking not found"
                });
            }

            if (!existingBooking.tutorId.equals(req.user.userId)) {
                return res.status(403).json({
                    error: "You are not authorized to mark complete for this booking"
                });
            }

            const booking = await SessionBooking.findOneAndUpdate(
                {
                    _id: req.params.bookingId,
                    tutorId: req.user.userId,
                    status: "confirmed"
                },
                { $set: { status: "completed" } },
                { new: true }
            );

            if (!booking) {
                return res.status(409).json({
                    error: `A requested or cancelled booking cannot be mark completed. `
                        + `Current status: ${existingBooking.status}`
                });
            }

            return res.status(200).json({ completedBooking: booking });

        } catch (error) {
            console.log("Complete booking failed: ", error);
        }

    }
)

/** CANCEL BOOKING */
router.patch(
    "/bookings/:bookingId/cancel",
    verifyToken,
    requireRole("learner", "tutor"),
    async (req, res) => {
        const io = req.app.get("io");

        try {

            const existingBooking = await SessionBooking.findById(req.params.bookingId);
            if (!existingBooking) {
                res.status(404).json({
                    error: "Booking not found"
                });
            }

            if (!existingBooking.tutorId.equals(req.user.userId) &&
                !existingBooking.learnerId.equals(req.user.userId)) {
                return res.status(403).json({
                    error: "You are not authorized to cancel this booking"
                });
            }

            const booking = await SessionBooking.findOneAndUpdate(
                {
                    _id: req.params.bookingId,
                    $or: [
                        { tutorId: req.user.userId },
                        { learnerId: req.user.userId }
                    ],
                    status: { $in: ["requested", "confirmed"] }
                },
                { $set: { status: "cancelled", cancelledBy: req.user.role } },
                { new: true }
            );

            if (!booking) {
                return res.status(409).json({
                    error: `A completed booking cannot be cancelled. `
                        + `Current status: ${existingBooking.status}`
                });
            }

            // Free Availability Slot
            await AvailabilitySlot.findByIdAndUpdate(
                booking.slotId,
                {
                    $set: {
                        isBooked: false
                    }
                }
            );

            io.emit("slot:freed", {
                slotId: String(booking.slotId),
                tutorId: String(booking.tutorId)
            });

            return res.status(200).json({ cancelledBooking: booking });

        } catch (error) {
            console.log("Cancel booking failed: ", error);
        }

    }
)

/** CREATE REVIEW FOR BOOKING */
router.post(
    "/bookings/:bookingId/review",
    verifyToken,
    requireRole("learner"),
    async (req, res) => {

        try {

            const existingBooking = await SessionBooking.findById(req.params.bookingId);
            if (!existingBooking) {
                res.status(404).json({
                    error: "Booking not found"
                });
            }

            if (!existingBooking.learnerId.equals(req.user.userId)) {
                return res.status(403).json({
                    error: "You are not authorized to review for this booking"
                });
            }

            // Reject reviewing for an incomplete booking
            if (existingBooking.status !== "completed") {
                return res.status(403).json({
                    error: `Booking must be completed before submitting a review. `
                        + `Current status: ${existingBooking.status}`
                });
            }

            // Reject second review for the same booking id
            const existingReview = await Review.findOne({ bookingId: req.params.bookingId });
            if (existingReview) {
                return res.status(409).json({
                    error: "This booking has already been reviewed"
                });
            }

            const { rating, comment } = req.body;

            if (rating === undefined ||
                !Number.isInteger(rating) ||
                rating < 1 ||
                rating > 5
            ) {
                return res.status(400).json({
                    error: "Rating is required and must be an integer between 1 and 5"
                });
            }

            const review = await Review.create({
                bookingId: req.params.bookingId,
                learnerId: req.user.userId,
                tutorId: existingBooking.tutorId,
                rating: rating,
                comment: comment,
            })

            return res.status(200).json({ review: review });

        } catch (error) {
            console.log("Review failed: ", error);
        }
    }
)


router.post(
    "/bookings/:bookingId/recap",
    verifyToken,
    requireRole("tutor"),
    async (req, res) => {
        try {
            const booking = await SessionBooking.findById(req.params.bookingId);

            if (!booking) {
                return res.status(404).json({ error: "Booking not found" });
            }

            if (String(booking.tutorId) !== String(req.user.userId)) {
                return res.status(403).json({ error: "You do not own this booking" });
            }

            if (booking.status !== "completed") {
                return res.status(409).json({
                    error: "Only completed bookings can have a recap generated",
                });
            }

            const { notes } = req.body;

            if (typeof notes !== "string" || !notes.trim()) {
                return res.status(400).json({ error: "notes is required" });
            }

            if (!ai) {
                return res.status(503).json({
                    error: "Recap generation is not configured",
                });
            }

            const response = await ai.models.generateContent({
                model: "gemini-3.5-flash-lite",
                contents: `Write a short, professional 2-3 sentence recap of a tutoring 
                           session based only on the tutor's notes below. 
                           Keep it factual and do not invent details.

                           Tutor's notes:
                           ${notes.trim()}`,
            });

            const recap = response.text?.trim();

            if (!recap) {
                return res.status(502).json({
                    error: "Recap generation failed. Please try again.",
                });
            }
            return res.status(200).json({ recap });

        } catch (err) {
            console.error("Gemini request failed:", err.message);
            return res.status(502).json({
                error: "Recap generation failed. Please try again.",
            });
        }
    }
);

export default router;
