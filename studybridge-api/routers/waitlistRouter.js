import express from "express";
import TutorProfile from "../models/tutorProfile.js";
import WaitlistEntry from "../models/waitlistEntry.js";
import Subject from "../models/subject.js";
import { verifyToken } from "../middleware/verifyToken.js";
import { requireRole } from "../middleware/requireRole.js";

const router = express.Router();

/** CREATE WAITLIST ENTRY */
router.post(
    "/waitlist",
    verifyToken,
    requireRole("learner"),
    async (req, res) => {

        try {
            const learnerId = req.user.userId;

            const { tutorId, subjectId } = req.body ?? {};

            // At least one of tutorId/subjectId required
            if (!tutorId && !subjectId) {
                return res(400).json({
                    error: "At least one of tutorId/subjectId required"
                });
            }

            if (tutorId) {
                const tutorProfile = await TutorProfile.findOne({
                    userId: tutorId
                });

                if (!tutorProfile) {
                    return res.status(404).json({
                        error: "Only tutor with tutor profile can be selected"
                    });
                }
            }

            if (subjectId) {
                const subject = await Subject.findById(subjectId);

                if (!subject) {
                    return res.status(404).json({
                        error: "Subject not found"
                    });
                }
            }

            const waitlistEntry = await WaitlistEntry.create({
                learnerId: learnerId,
                tutorId: tutorId,
                subjectId: subjectId
            })

            return res.status(200).json({ waitlistEntry: waitlistEntry });

        } catch (error) {
            console.log("Get waitlist failed: ", error);

        }
    }

)

/** GET MY WAITLISTS */
router.get(
    "/waitlist/mine",
    verifyToken,
    requireRole("learner"),
    async (req, res) => {

        try {
            const learnerId = req.user.userId;

            const waitlist = await WaitlistEntry.find({
                learnerId: learnerId
            });

            return res.status(200).json({ waitlistEntries: waitlist });

        } catch (error) {
            console.log("Get waitlist failed: ", error);

        }
    }
)

export default router;