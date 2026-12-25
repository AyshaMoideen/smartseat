require("dotenv").config();

const mongoose = require("mongoose");

const Exam = require("../backend/models/Exam");

require("../backend/models/Batch");

const getExamStudents = require(
    "../backend/utils/getExamStudents"
);

const groupStudents = require(
    "../backend/utils/seating/groupStudents"
);

const verifySeatGroupAssignments = require(
    "../backend/utils/seating/verifySeatGroupAssignments"
);

const runTest = async () => {

    try {

        await mongoose.connect(process.env.MONGO_URI);

        console.log("MongoDB connected.\n");

        // ======================================
        // 1. RETRIEVE TEST EXAM
        // ======================================

        const examId = "6af8d1aa3c4bf38fe84dcf62";

        const exam = await Exam.findById(examId);

        if (!exam) {
            throw new Error("Test examination not found.");
        }

        console.log("EXAM:", exam.examName);

        const examStudents = await getExamStudents(exam);

        console.log(
            "TOTAL EXAM STUDENTS:",
            examStudents.length
        );


        // ======================================
        // 2. DEFINE ADMIN SEAT GROUPS
        // ======================================

        const seatGroups = [

            {
                groupId: "BCA_REGULAR",
                groupName: "BCA Regular",
                seat: "A",

                criteria: {
                    studentType: "Regular",
                    department: "BCA",
                    semester: 5,
                    batchName: "2024-27",
                    paperCode: "TEST001"
                }
            },

            {
                groupId: "COMMERCE_SUPP",
                groupName: "Commerce Supplementary",
                seat: "B",

                criteria: {
                    studentType: "Supplementary",
                    department: "COMMERCE",
                    semester: 5,
                    batchName: "2020-2023",
                    paperCode: "1.5B08COM"
                }
            }

        ];


        // ======================================
        // 3. GROUP STUDENTS
        // ======================================

        console.log("\nGROUPING STUDENTS...\n");

        const groupingResult = groupStudents(
            examStudents,
            seatGroups
        );

        console.log("GROUPING SUMMARY:");

        console.table(groupingResult.summary);

        for (const group of groupingResult.groups) {

            console.log(
                `\n${group.groupName} | Seat ${group.seat}`
            );

            console.log(
                "Students:",
                group.totalStudents
            );

            console.log(
                group.students.map(
                    student => student.registerNumber
                )
            );

        }


        // ======================================
        // 4. VERIFY ALL ASSIGNMENTS
        // ======================================

        console.log("\nVERIFYING PARTICIPANTS...\n");

        const verificationResult =
            verifySeatGroupAssignments({

                examStudents,

                groupingResult

            });

        console.log("VERIFICATION RESULT:");

        console.log(
            JSON.stringify(
                verificationResult,
                null,
                2
            )
        );


        // ======================================
        // 5. FINAL ASSERTIONS
        // ======================================

        const regularCount = examStudents.filter(
            student => student.studentType === "Regular"
        ).length;

        const supplementaryCount = examStudents.filter(
            student => student.studentType === "Supplementary"
        ).length;

        if (regularCount !== 25) {
            throw new Error(
                `Expected 25 regular students, received ${regularCount}.`
            );
        }

        if (supplementaryCount !== 1) {
            throw new Error(
                `Expected 1 supplementary student, received ${supplementaryCount}.`
            );
        }

        if (groupingResult.summary.assignedStudents !== 26) {
            throw new Error(
                "Not all 26 students were assigned to groups."
            );
        }

        if (groupingResult.summary.unassignedStudents !== 0) {
            throw new Error(
                "Some students remain unassigned."
            );
        }

        if (!verificationResult.success) {
            throw new Error(
                "Participant verification failed."
            );
        }

        if (
            verificationResult.summary.totalAssignedStudents !== 26
        ) {
            throw new Error(
                "Verified assignment count is incorrect."
            );
        }

        console.log("\n================================");
        console.log("COMPLETE STUDENT PIPELINE REPORT");
        console.log("================================");

        console.log("Regular students:", regularCount);

        console.log(
            "Supplementary students:",
            supplementaryCount
        );

        console.log(
            "Total participants:",
            examStudents.length
        );

        console.log(
            "Assigned students:",
            groupingResult.summary.assignedStudents
        );

        console.log(
            "Unassigned students:",
            groupingResult.summary.unassignedStudents
        );

        console.log(
            "Verification:",
            verificationResult.success ? "PASSED" : "FAILED"
        );

        console.log("================================");

        console.log(
            "COMPLETE STUDENT PIPELINE PASSED!"
        );

    } catch (error) {

        console.error(
            "\nPIPELINE TEST FAILED:",
            error.message
        );

        process.exitCode = 1;

    } finally {

        await mongoose.disconnect();

    }

};

runTest();