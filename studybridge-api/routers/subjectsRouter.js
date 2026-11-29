import express from "express";
import mongoose from "mongoose";
import TutorProfile from "../models/tutorProfile.js";
import Subject from "../models/subject.js";
import SessionBooking from "../models/sessionBooking.js";
import { verifyToken } from "../middleware/verifyToken.js";
import { requireRole } from "../middleware/requireRole.js";


const router = express.Router();

/** CREATE SUBJECT */
router.post(
    "/subjects",
    verifyToken,
    requireRole("admin"),
    async (req, res) => {
        try {
            const { name, category, description } = req.body ?? {};

            const existingSubject = await Subject.findOne({
                name: { $regex: `^${name}$`, $options: "i" }
            });

            if (existingSubject) {
                return res.status(409).json({
                    error: "A subject with this name already exists"
                });
            }

            const subject = await Subject.create({
                name: name,
                category: category,
                description: description
            });

            return res.status(201).json({ subject: subject });

        } catch (error) {
            if (error instanceof mongoose.Error.ValidationError) {
                return res.status(400).json({
                    error: error.message
                });
            }

            console.log("Create subject failed: ", error);
        }
    }
)

 /** EDIT SUBJECT */
router.put(
    "/subjects/:subjectId",
    verifyToken,
    requireRole("admin"),
    async (req, res) => {
        try {
            const { name, category, description } = req.body ?? {};

            const existingSubject = await Subject.findOne({
                name: { $regex: `^${name}$`, $options: "i" },
                _id: { $ne: req.params.subjectId } // Avoid reporting its own name as duplicate
            });

            if (existingSubject) {
                return res.status(409).json({
                    error: "A subject with this name already exists"
                });
            }

            const updatedSubject = await Subject.findByIdAndUpdate(
                req.params.subjectId,
                {
                    $set:
                    {
                        name: name,
                        category: category,
                        description: description
                    }
                },
                { new: true, runValidators: true }
            );

            if (!updatedSubject) {
                return res.status(404).json({ error: "No subject with this ID is found" });
            }

            // Upon Success
            return res.status(200).json({ subject: updatedSubject });


        } catch (error) {

            if (error instanceof mongoose.Error.ValidationError) {
                return res.status(400).json({
                    error: error.message
                });
            }
            
            console.log("Update subject failed: ", error);
        }

    }
)

/** DELETE SUBJECT */
router.delete(
    "/subjects/:subjectId",
    verifyToken,
    requireRole("admin"),
    async (req, res) => {

        try {
            const subjectId = req.params.subjectId;

            // Check reference from tutorProfile
            const tutorProfile = await TutorProfile.findOne({
                subjects: subjectId
            });

            // Check reference from sessionBooking
            const sessionBooking = await SessionBooking.findOne({
                subjectId: subjectId
            });

            if (tutorProfile || sessionBooking) {
                return res.status(409).json({
                    error: "Subject referenced by a TutorProfile or SessionBooking cannot be deleted."
                })
            }

            const subject = await Subject.findByIdAndDelete(subjectId);

            if (!subject) {
                return res.status(404).json({ error: "No subject with this ID is found" });
            }

            return res.status(200).json({ message: `${subject.name} is successfully deleted` });

        } catch (error) {
            console.log("Delete failed: ", error);
        }
    }
)

/** GET SUBJECTS */
router.get(
    "/subjects",
    verifyToken,
    async (req, res) => {

        try {
            const subjects = await Subject.find();
            return res.status(200).json({ subjects: subjects });

        } catch (error) {
            console.log("Get subjects failed: ", error);
        }
    }
)

/** GET SUBJECT */
router.get(
    "/subjects/:subjectId",
    verifyToken,
    async (req, res) => {

        try {
            const subject = await Subject.findById(req.params.subjectId);

            if (!subject) {
                return res.status(404).json({ error: "No subject with this ID is found" });
            }
            return res.status(200).json({ subject: subject });

        } catch (error) {
            console.log("Get subject failed: ", error);
        }
    }
)

export default router;