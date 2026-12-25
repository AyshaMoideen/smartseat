const validateNominalRoll = require("../backend/utils/validateNominalRoll");

const testCases = [
    {
        name: "Valid student",
        data: {
            metadata: {
                examination: "November 2026",
                semester: "V",
                admissionBatch: "2020-2023",
                programme: "Bachelor of Commerce"
            },
            students: [
                {
                    registerNumber: "MD23BCAR26",
                    name: "ABDUL RAHMAN",
                    papers: [
                        {
                            paperCode: "1.5B13BCA",
                            paperName: "Enterprise Java Programming"
                        }
                    ]
                }
            ]
        },
        expectedFlagged: 0
    },

    {
        name: "Duplicate register number",
        data: {
            metadata: {
                examination: "November 2026",
                semester: "V",
                admissionBatch: "2020-2023",
                programme: "BCA"
            },
            students: [
                {
                    registerNumber: "MD23BCAR26",
                    name: "STUDENT ONE",
                    papers: [{ paperCode: "P01", paperName: "Java" }]
                },
                {
                    registerNumber: "MD23BCAR26",
                    name: "STUDENT TWO",
                    papers: [{ paperCode: "P02", paperName: "Python" }]
                }
            ]
        },
        expectedFlagged: 1
    },

    {
        name: "Missing student name",
        data: {
            metadata: {
                examination: "November 2026",
                semester: "V",
                admissionBatch: "2020-2023",
                programme: "BCA"
            },
            students: [
                {
                    registerNumber: "MD23BCAR26",
                    name: "",
                    papers: [{ paperCode: "P01", paperName: "Java" }]
                }
            ]
        },
        expectedFlagged: 1
    },

    {
        name: "Missing paper name",
        data: {
            metadata: {
                examination: "November 2026",
                semester: "V",
                admissionBatch: "2020-2023",
                programme: "BCA"
            },
            students: [
                {
                    registerNumber: "MD23BCAR26",
                    name: "STUDENT ONE",
                    papers: [{ paperCode: "P01", paperName: "" }]
                }
            ]
        },
        expectedFlagged: 1
    },

    {
        name: "Duplicate paper code",
        data: {
            metadata: {
                examination: "November 2026",
                semester: "V",
                admissionBatch: "2020-2023",
                programme: "BCA"
            },
            students: [
                {
                    registerNumber: "MD23BCAR26",
                    name: "STUDENT ONE",
                    papers: [
                        { paperCode: "P01", paperName: "Java" },
                        { paperCode: "P01", paperName: "Python" }
                    ]
                }
            ]
        },
        expectedFlagged: 1
    },

    {
        name: "Student without papers",
        data: {
            metadata: {
                examination: "November 2026",
                semester: "V",
                admissionBatch: "2020-2023",
                programme: "BCA"
            },
            students: [
                {
                    registerNumber: "MD23BCAR26",
                    name: "STUDENT ONE",
                    papers: []
                }
            ]
        },
        expectedFlagged: 1
    }
];

console.log("\n========== VALIDATION ERROR TESTS ==========\n");

let passed = 0;

testCases.forEach((test, index) => {
    const result = validateNominalRoll(test.data);

    const success = result.flaggedStudents === test.expectedFlagged;

    if (success) passed++;

    console.log(
        `${index + 1}. ${test.name}: ${success ? "PASSED" : "FAILED"}`
    );

    console.log("   Expected flagged:", test.expectedFlagged);
    console.log("   Actual flagged:", result.flaggedStudents);
});

console.log("\n============================================");
console.log(`RESULT: ${passed}/${testCases.length} TESTS PASSED`);
console.log("============================================\n");

if (passed !== testCases.length) {
    process.exitCode = 1;
}
