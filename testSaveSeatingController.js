require("dotenv").config();

const mongoose = require("mongoose");

const connectDB = require("./backend/config/db");

const Exam = require("./backend/models/Exam");
const Seating = require("./backend/models/Seating");
const SeatingRevision = require("./backend/models/SeatingRevision");

require("./backend/models/Batch");

const getExamStudents = require("./backend/utils/getExamStudents");
const { saveSeating } = require("./backend/controllers/seatingController");


const createMockResponse = () => {
    return {
        statusCode: 200,
        body: null,

        status(code) {
            this.statusCode = code;
            return this;
        },

        json(data) {
            this.body = data;
            return this;
        }
    };
};


const callSaveSeating = async (examId, allocations, reason) => {

    const req = {
        body: {
            examId: String(examId),
            seating: allocations,
            reason
        },
        teacher: null
    };

    const res = createMockResponse();

    await saveSeating(req, res);

    return res;
};


const runTest = async () => {

    let temporaryExamId = null;

    try {

        await connectDB();

        console.log("\n========== CONTROLLER INTEGRATION TEST ==========\n");

        // 1. Find an existing completed test seating record.

        const originalSeating = await Seating.findOne({
            status: "Completed"
        }).sort({ updatedAt: -1 });

        if (!originalSeating) {
            throw new Error("No Completed seating record found.");
        }

        const originalExam = await Exam.findById(
            originalSeating.examId
        );

        if (!originalExam) {
            throw new Error("Original examination not found.");
        }

        // 2. Verify original allocations against official students.

        const officialStudents = await getExamStudents(originalExam);

        if (
            officialStudents.length !==
            originalSeating.allocations.length
        ) {
            throw new Error(
                "Original seating does not match the official participant count."
            );
        }

        console.log("Original examination verified.");
        console.log("Official participants:", officialStudents.length);

        // 3. Create a temporary copy of the examination.

        const examData = originalExam.toObject();

        delete examData._id;
        delete examData.__v;
        delete examData.createdAt;
        delete examData.updatedAt;

        examData.examName =
            "TEMPORARY CONTROLLER TRANSACTION TEST";

        const temporaryExam = await Exam.create(examData);

        temporaryExamId = temporaryExam._id;

        console.log("Temporary examination created:", temporaryExamId);

        const allocations = originalSeating.allocations.map(
            allocation => allocation.toObject()
        );

        // 4. TEST FIRST SAVE — VERSION 1.

        console.log("\nTEST 1: First save");

        const firstResponse = await callSaveSeating(
            temporaryExamId,
            allocations,
            "Integration test - Version 1"
        );

        console.log("Response:", firstResponse.statusCode);
        console.log(firstResponse.body);

        if (
            firstResponse.statusCode !== 201 ||
            firstResponse.body.version !== 1
        ) {
            throw new Error("First save failed.");
        }

        console.log("TEST 1 PASSED");

        // 5. TEST SECOND SAVE — VERSION 2.

        console.log("\nTEST 2: Second save");

        const secondResponse = await callSaveSeating(
            temporaryExamId,
            allocations,
            "Integration test - Version 2"
        );

        console.log("Response:", secondResponse.statusCode);
        console.log(secondResponse.body);

        if (
            secondResponse.statusCode !== 200 ||
            secondResponse.body.version !== 2
        ) {
            throw new Error("Second save failed.");
        }

        console.log("TEST 2 PASSED");

        // 6. VERIFY CURRENT SEATING.

        console.log("\nTEST 3: Verify current seating");

        const currentSeating = await Seating.findOne({
            examId: temporaryExamId
        });

        if (
            !currentSeating ||
            currentSeating.version !== 2 ||
            currentSeating.status !== "Draft"
        ) {
            throw new Error("Current seating verification failed.");
        }

        console.log("Current version:", currentSeating.version);
        console.log("Current status:", currentSeating.status);

        // 7. VERIFY REVISION HISTORY.

        console.log("\nTEST 4: Verify revision history");

        const revisions = await SeatingRevision.find({
            examId: temporaryExamId
        }).lean();

        if (
            revisions.length !== 1 ||
            revisions[0].version !== 1 ||
            revisions[0].snapshot.version !== 1
        ) {
            throw new Error("Revision history verification failed.");
        }

        console.log("Revision count:", revisions.length);
        console.log("Preserved version:", revisions[0].version);
        console.log("Snapshot version:", revisions[0].snapshot.version);

        console.log("TEST 4 PASSED");

        console.log("\n🎉 ALL CONTROLLER TESTS PASSED!");

    } catch (error) {

        console.error("\n❌ CONTROLLER TEST FAILED:");
        console.error(error.message);

    } finally {

        // Delete ONLY records belonging to this temporary examination.

        if (temporaryExamId) {

            await SeatingRevision.deleteMany({
                examId: temporaryExamId
            });

            await Seating.deleteOne({
                examId: temporaryExamId
            });

            await Exam.deleteOne({
                _id: temporaryExamId
            });

            console.log("\nTemporary test records cleaned up.");
        }

        await mongoose.disconnect();

        console.log("MongoDB disconnected.");
    }
};


runTest();