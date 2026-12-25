const assert = require("assert");

const getExamStudents = require(
    "../backend/utils/getExamStudents"
);

async function runTests() {

    console.log("\nMULTIPLE SUBJECT PROTECTION TESTS\n");

    let passed = 0;
    let failed = 0;

    async function test(name, callback) {

        try {
            await callback();
            passed++;
            console.log(`PASS: ${name}`);

        } catch (error) {
            failed++;
            console.error(`FAIL: ${name}`);
            console.error(error.message);
        }

    }

    const batchId = "6ae0e94b84995278b459f169";

    // TEST 1: Same cohort, different papers.

    await test(
        "Different papers for the same cohort are rejected",
        async () => {

            const exam = {

                subjects: [

                    {
                        batch: batchId,
                        semester: 5,
                        department: "BCA",
                        subjectCode: "JAVA101",
                        subjectName: "Java Programming"
                    },

                    {
                        batch: batchId,
                        semester: 5,
                        department: "BCA",
                        subjectCode: "PYTHON101",
                        subjectName: "Python Programming"
                    }

                ],

                supplementaryParticipants: []

            };

            await assert.rejects(
                () => getExamStudents(exam),
                /Multiple examination papers found/
            );

        }
    );

    // TEST 2: Missing subject information.

    await test(
        "Missing subject information is rejected",
        async () => {

            const exam = {

                subjects: [
                    {
                        batch: batchId,
                        semester: 5,
                        department: "BCA",
                        subjectCode: "",
                        subjectName: "Test Subject"
                    }
                ],

                supplementaryParticipants: []

            };

            await assert.rejects(
                () => getExamStudents(exam),
                /missing required information/
            );

        }
    );

    console.log("\n================================");
    console.log("MULTIPLE SUBJECT TEST REPORT");
    console.log("================================");

    console.log(`Passed: ${passed}`);
    console.log(`Failed: ${failed}`);

    if (failed > 0) {
        process.exitCode = 1;
        console.log("SOME TESTS FAILED!");
    } else {
        console.log("ALL 2 TESTS PASSED!");
    }

}

runTests().catch(error => {
    console.error(error);
    process.exitCode = 1;
});