import express from "express";
import mongoose from "mongoose";
import AvailabilitySlot from "../models/availabilitySlot.js";
import TutorProfile from "../models/tutorProfile.js";
import WaitlistEntry from "../models/waitlistEntry.js";
import Subject from "../models/subject.js";
import { verifyToken } from "../middleware/verifyToken.js";
import { requireRole } from "../middleware/requireRole.js";


const router = express.Router();

function isOverlapping(startTime, durationMinutes, existingSlot) {
    const [hours, minutes] = startTime.split(":").map(Number);
    const start = hours * 60 + minutes;
    const end = start + durationMinutes;

    const [existingHours, existingMinutes] = existingSlot.startTime.split(":").map(Number);
    const existingStart = existingHours * 60 + existingMinutes;
    const existingEnd = existingStart + existingSlot.durationMinutes;

    return (start < existingEnd && end > existingStart);
}

/** CREATE SLOT */
router.post(
    "/slots",
    verifyToken,
    requireRole("tutor"),
    async (req, res) => {

        try {
            const tutorId = req.user.userId;

            const tutorProfile = await TutorProfile.findOne({
                userId: tutorId
            });

            if (!tutorProfile) {
                return res.status(409).json({
                    error: "Tutor must have a Tutor Profile before creating availablity slots"
                });
            }

            const { date, startTime, durationMinutes } = req.body ?? {};

            // Fing existing slots of this tutor on the same date
            const existingSlots = await AvailabilitySlot.find({
                tutorId: tutorId,
                date: new Date(date)
            });

            for (const existingSlot of existingSlots) {
                if (isOverlapping(startTime, durationMinutes, existingSlot)) {
                    return res.status(409).json({
                        error: `New slot overlaps with existing slot at ${existingSlot.startTime}`
                    });
                }
            }

            const slot = await AvailabilitySlot.create({
                tutorId: tutorId,
                date: new Date(date),
                startTime: startTime,
                durationMinutes: durationMinutes
            })


            const waitlistEntries = await WaitlistEntry.find({
                matchFound: false
            });

            for (const entry of waitlistEntries) {
                let matched = false;

                // Case 1: TutorId matches with the slot
                if (entry.tutorId && !entry.subjectId) {
                    if (entry.tutorId.equals(slot.tutorId)) {
                        matched = true;
                    }

                    // Case 2: SubjectId matches with the slot
                } else if (entry.subjectId && !entry.tutorId) {
                    const matchSubject = tutorProfile.subjects.some(
                        subjectId => subjectId.equals(entry.subjectId)
                    );

                    if (matchSubject) {
                        matched = true;
                    }

                    // Case 3: Both TutorId and SubjectId matches with the slot    
                } else if (entry.subjectId && entry.subjectId) {

                    const matchTutor = entry.tutorId.equals(slot.tutorId);
                    const matchSubject = tutorProfile.subjects.some(
                        subjectId => subjectId.equals(entry.subjectId)
                    );

                    if (matchTutor && matchSubject) {
                        matched = true;
                    }
                }

                if (matched) {
                    entry.matchFound = true;
                    // save can be used directly because each entry is already a Mongoose document
                    await entry.save();
                }
            }

            return res.status(201).json({ "Slot created successfully: ": slot });


        } catch (error) {
            if (error instanceof mongoose.Error.ValidationError) {
                return res.status(400).json({
                    error: error.message
                });
            }

            console.log("Create slot failed: ", error);
        }
    }
)


/** GET MY SLOTS */
router.get(
    "/slots/mine",
    verifyToken,
    requireRole("tutor"),
    async (req, res) => {

        try {
            const tutorId = req.user.userId;

            const mySlot = await AvailabilitySlot.find({
                tutorId: tutorId
            });

            if (mySlot.length === 0) {
                return res.status(200).json({ message: "You have no availability slots" });
            } else {
                return res.status(200).json({ "available slots: ": mySlot });
            }

        } catch (error) {
            console.log("Get slots failed: ", error);
        }
    }
)

/** DELETE SLOT */
router.delete(
    "/slots/:slotId",
    verifyToken,
    requireRole("tutor"),
    async (req, res) => {

        try {
            const tutorId = req.user.userId;
            const slotId = req.params.slotId;

            // Find slot with this ID that is belong to this tutor
            const slot = await AvailabilitySlot.findOne({
                _id: slotId,
                tutorId: tutorId
            });

            if (!slot) {
                return res.status(404).json({ error: "No slot with this ID is found" });
            }

            if (slot.isBooked) {
                return res.status(409).json({
                    error: "A booked slot cannot be deleted"
                });
            }

            await AvailabilitySlot.findByIdAndDelete(slotId);

            return res.status(200).json({ messsage: "Slot is successfully deleted" });

        } catch (error) {
            console.log("Delete slot failed: ", error);
        }
    }
)

export default router;