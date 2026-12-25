require("dotenv").config();

const mongoose = require("mongoose");
const connectDB = require("./backend/config/db");

const Exam = require("./backend/models/Exam");
const Seating = require("./backend/models/Seating");

require("./backend/models/Batch");

const getExamStudents = require(
    "./backend/utils/getExamStudents"
);

const runTest = async () => {

    let temporaryExamId = null;

    try {

        await connectDB();

        console.log("\n========== INTERNAL PARTICIPANT TEST ==========\n");

        // Find an existing completed examination.
        const seating = await Seating.findOne({
            status: "Completed"
        });

        if (!seating) {
            throw new Error("No completed examination found.");
        }

        const originalExam = await Exam.findById(
            seating.examId
        );

        if (!originalExam) {
            throw new Error("Original examination not found.");
        }

        // Create a temporary copy.
        const examData = originalExam.toObject();

        delete examData._id;
        delete examData.__v;
        delete examData.createdAt;
        delete examData.updatedAt;

        examData.examName = "TEMP INTERNAL PARTICIPANT TEST";
        examData.examType = "Internal";
        examData.supplementaryParticipants = [];
        examData.supplementaryPapers = [];

        const temporaryExam = await Exam.create(examData);

        temporaryExamId = temporaryExam._id;

        console.log("Temporary Internal examination created.");

        // TEST 1: Retrieve regular students.
        console.log("\nTEST 1: Regular participants only");

        const students = await getExamStudents(temporaryExam);

        const regularStudents = students.filter(
            student => student.studentType === "Regular"
        );

        const supplementaryStudents = students.filter(
            student => student.studentType === "Supplementary"
        );

        console.log("Total participants:", students.length);
        console.log("Regular students:", regularStudents.length);
        console.log("Supplementary students:", supplementaryStudents.length);

        if (
            students.length === 0 ||
            regularStudents.length !== students.length ||
            supplementaryStudents.length !== 0
        ) {
            throw new Error("Internal participant verification failed.");
        }

        console.log("TEST 1 PASSED");

        // TEST 2: Internal exam containing supplementary participants.
        console.log("\nTEST 2: Reject supplementary participants");

        temporaryExam.supplementaryParticipants =
            originalExam.supplementaryParticipants;

        if (temporaryExam.supplementaryParticipants.length === 0) {
            throw new Error(
                "Original examination has no supplementary participants for rejection test."
            );
        }

        let rejected = false;

        try {
            await getExamStudents(temporaryExam);
        } catch (error) {
            rejected = error.message.includes(
                "Internal examinations cannot include supplementary students."
            );

            if (rejected) {
                console.log("Expected rejection:", error.message);
            } else {
                throw error;
            }
        }

        if (!rejected) {
            throw new Error(
                "Internal examination incorrectly accepted supplementary participants."
            );
        }

        console.log("TEST 2 PASSED");

        console.log("\n🎉 ALL INTERNAL PARTICIPANT TESTS PASSED!");

    } catch (error) {

        console.error("\n❌ TEST FAILED:");
        console.error(error.message);

    } finally {

        if (temporaryExamId) {
            await Exam.deleteOne({
                _id: temporaryExamId
            });

            console.log("\nTemporary examination cleaned up.");
        }

        await mongoose.disconnect();

        console.log("MongoDB disconnected.");
    }
};

runTest();