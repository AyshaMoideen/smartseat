require("dotenv").config();

const mongoose = require("mongoose");
const Teacher = require("../backend/models/Teacher");

const promoteFirstAdmin = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI);

        console.log("MongoDB connected.");

        const email = "admin@smartseat.com";

        const teacher = await Teacher.findOne({
            email: email.toLowerCase()
        });

        if (!teacher) {
            throw new Error("Admin account not found.");
        }

        if (teacher.role === "Admin") {
            console.log("This account is already an Admin.");
            return;
        }

        if (teacher.role !== "Teacher") {
            throw new Error("Unexpected account role. No changes made.");
        }

        teacher.role = "Admin";
        await teacher.save();

        console.log("SUCCESS: Existing account promoted to Admin.");
        console.log("Account:", teacher.email);
        console.log("Role:", teacher.role);

    } catch (error) {
        console.error("Admin setup failed:", error.message);
        process.exitCode = 1;

    } finally {
        await mongoose.disconnect();
    }
};

promoteFirstAdmin();