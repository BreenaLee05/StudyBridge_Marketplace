import mongoose from "mongoose";
import bcrypt from "bcrypt";
import User from "./models/user.js";
import Subject from "./models/subject.js";

const SALT_ROUNDS = 10;

async function seed() {
    try {
        await mongoose.connect(process.env.MONGODB_URI, { dbName: process.env.DB_NAME });
        console.log("Connected to MongoDB");

        /** Successful Connection */ 

        // Create Admin User
        const adminEmail = "admin11@studybridge.com";
        const adminPassword = "Admin11111";

        const existingAdmin = await User.findOne({ email: adminEmail });

        if (!existingAdmin) {
            const passwordHash = await bcrypt.hash(adminPassword, SALT_ROUNDS);

            await User.create({
                fullName: "Studybridge Admin",
                email: adminEmail,
                passwordHash: passwordHash,
                role: "admin"
            });

            console.log("Admin user created successfully.");

        } else {
            console.log("Admin user already exists.");

        }

        // Create subjects
        const subjects = [
            {
                "name": "Linear Algebra",
                "category": "Mathematics",
                "description": "Introduction to Vectors and Matrices",
            },
            {
                "name": "Introduction to Algorithms and Data Structures",
                "category": "Computer Science",
                "description": "Sorting algorithms, graphs, networks",
            },
            {
                "name": "Business Analytics",
                "category": "Business",
                "description": "Data analysis and identifying patterns for business",
            },
            {
                "subjectId": "SUB-00004",
                "name": "Japanese Introductory 1",
                "category": "Languages",
                "description": "Basic conversations and sentence structures",
            },
            {
                "subjectId": "SUB-00005",
                "name": "Physics",
                "category": "Science",
                "description": "Vectors and planes",
            },
        ]

        for (const subject of subjects) {
            const existingSubject = await Subject.findOne({
                name: new RegExp("^" + subject.name + "$", "i")
            });

            if (!existingSubject) {
                await Subject.create(subject);
            }
        }


    } catch (error) {
        console.log("Seeding failed: ", error);

    } finally {
        await mongoose.disconnect();
        console.log("Disconnected from MongoDB");
    }


}

seed();
