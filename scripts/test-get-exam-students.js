require("dotenv").config();

const mongoose = require("mongoose");
const Exam = require("../backend/models/Exam");
require("../backend/models/Batch");
const getExamStudents = require("../backend/utils/getExamStudents");

const runTest = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI);

        console.log("MongoDB connected.\n");

        const examId = "6af8d1aa3c4bf38fe84dcf62";

        const exam = await Exam.findById(examId);

        if (!exam) {
            throw new Error("Test examination not found.");
        }

        const students = await getExamStudents(exam);

        console.log("EXAM:", exam.examName);
        console.log("TOTAL STUDENTS:", students.length);

        console.log("\nSTUDENT DETAILS:\n");

        console.table(students);

        const regularCount = students.filter(
            student => student.studentType === "Regular"
        ).length;

        const supplementaryCount = students.filter(
            student => student.studentType === "Supplementary"
        ).length;

        console.log("\nSUMMARY");
        console.log("Regular:", regularCount);
        console.log("Supplementary:", supplementaryCount);

    } catch (error) {
        console.error("TEST FAILED:", error.message);

    } finally {
        await mongoose.disconnect();
    }
};

runTest();