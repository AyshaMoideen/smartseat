const verifySeatGroupAssignments = require(
    "../backend/utils/seating/verifySeatGroupAssignments"
);

const assert = require("assert");

// ==========================================
// SAMPLE EXAM STUDENTS
// ==========================================

const examStudents = [
    {
        registerNumber: "BCAR001",
        name: "Student One",
        department: "COMPUTER SCIENCE",
        studentType: "Regular",
        paperCode: "BCA101"
    },
    {
        registerNumber: "BCAR002",
        name: "Student Two",
        department: "COMPUTER SCIENCE",
        studentType: "Regular",
        paperCode: "BCA101"
    },
    {
        registerNumber: "TTM001",
        name: "Student Three",
        department: "TOURISM",
        studentType: "Supplementary",
        paperCode: "TTM201"
    }
];

// ==========================================
// TEST GROUPS
// ==========================================

const validGroups = [
    {
        groupId: "GROUP_A",
        groupName: "BCA Regular",
        seat: "A",
        students: [
            examStudents[0],
            examStudents[1]
        ]
    },
    {
        groupId: "GROUP_B",
        groupName: "TTM Supplementary",
        seat: "B",
        students: [
            examStudents[2]
        ]
    }
];

// ==========================================
// TEST RUNNER
// ==========================================

let passed = 0;
let failed = 0;

function test(name, callback) {

    try {
        callback();

        passed++;

        console.log(`PASS: ${name}`);

    } catch (error) {

        failed++;

        console.error(`FAIL: ${name}`);
        console.error(error.message);

    }

}

// ==========================================
// TEST 1: ALL STUDENTS ASSIGNED
// ==========================================

test("All examination students are assigned", () => {

    const result = verifySeatGroupAssignments({
        examStudents,
        groupingResult: {
            groups: validGroups
        }
    });

    assert.strictEqual(result.success, true);

    assert.strictEqual(
        result.summary.totalExamStudents,
        3
    );

    assert.strictEqual(
        result.summary.totalAssignedStudents,
        3
    );

    assert.strictEqual(
        result.summary.totalUnassignedStudents,
        0
    );

});

// ==========================================
// TEST 2: UNASSIGNED STUDENT
// ==========================================

test("Unassigned examination student blocks verification", () => {

    const result = verifySeatGroupAssignments({
        examStudents,
        groupingResult: {
            groups: [
                {
                    ...validGroups[0],
                    students: [examStudents[0], examStudents[1]]
                }
            ]
        }
    });

    assert.strictEqual(result.success, false);

    assert.strictEqual(
        result.summary.totalUnassignedStudents,
        1
    );

    assert.strictEqual(
        result.unassignedStudents[0].registerNumber,
        "TTM001"
    );

});

// ==========================================
// TEST 3: DUPLICATE SEAT ASSIGNMENT
// ==========================================

test("Duplicate seat assignment is rejected", () => {

    const result = verifySeatGroupAssignments({
        examStudents,
        groupingResult: {
            groups: [
                {
                    ...validGroups[0],
                    students: [examStudents[0], examStudents[1]]
                },
                {
                    groupId: "GROUP_B",
                    groupName: "Another Group",
                    seat: "B",
                    students: [examStudents[0], examStudents[2]]
                }
            ]
        }
    });

    assert.strictEqual(result.success, false);

    assert(
        result.errors.some(
            error => error.type === "DUPLICATE_SEAT_ASSIGNMENT"
        )
    );

});

// ==========================================
// TEST 4: UNKNOWN STUDENT
// ==========================================

test("Unknown student cannot be assigned", () => {

    const unknownStudent = {
        registerNumber: "UNKNOWN001",
        name: "Unknown Student",
        paperCode: "PAPER999"
    };

    const result = verifySeatGroupAssignments({
        examStudents,
        groupingResult: {
            groups: [
                {
                    ...validGroups[0],
                    students: [examStudents[0], examStudents[1]]
                },
                {
                    ...validGroups[1],
                    students: [examStudents[2], unknownStudent]
                }
            ]
        }
    });

    assert.strictEqual(result.success, false);

    assert(
        result.errors.some(
            error => error.type === "UNKNOWN_ASSIGNED_STUDENT"
        )
    );

});

// ==========================================
// TEST 5: DUPLICATE EXAM PARTICIPANT
// ==========================================

test("Duplicate examination participant is rejected", () => {

    const result = verifySeatGroupAssignments({
        examStudents: [
            ...examStudents,
            examStudents[0]
        ],

        groupingResult: {
            groups: validGroups
        }
    });

    assert.strictEqual(result.success, false);

    assert(
        result.errors.some(
            error => error.type === "DUPLICATE_EXAM_STUDENT"
        )
    );

});

// ==========================================
// TEST 6: MISSING PAPER CODE
// ==========================================

test("Missing paper code blocks verification", () => {

    const invalidStudents = [
        {
            registerNumber: "TEST001",
            name: "Test Student",
            studentType: "Regular",
            paperCode: ""
        }
    ];

    const result = verifySeatGroupAssignments({
        examStudents: invalidStudents,

        groupingResult: {
            groups: [
                {
                    groupId: "GROUP_A",
                    groupName: "Test Group",
                    seat: "A",
                    students: invalidStudents
                }
            ]
        }
    });

    assert.strictEqual(result.success, false);

    assert(
        result.errors.some(
            error => error.type === "MISSING_PAPER_CODE"
        )
    );

});

test("Incorrect paper code is rejected", () => {

    const incorrectStudent = {
        ...examStudents[0],
        paperCode: "WRONG101"
    };

    const result = verifySeatGroupAssignments({
        examStudents,

        groupingResult: {
            groups: [
                {
                    groupId: "GROUP_A",
                    groupName: "BCA Regular",
                    seat: "A",
                    students: [
                        incorrectStudent,
                        examStudents[1]
                    ]
                },
                validGroups[1]
            ]
        }
    });

    assert.strictEqual(result.success, false);

    assert(
        result.errors.some(
            error => error.type === "PAPER_CODE_MISMATCH"
        )
    );

});

test("Incorrect student type is rejected", () => {

    const incorrectStudent = {
        ...examStudents[0],
        studentType: "Supplementary"
    };

    const result = verifySeatGroupAssignments({
        examStudents,

        groupingResult: {
            groups: [
                {
                    groupId: "GROUP_A",
                    groupName: "BCA Regular",
                    seat: "A",
                    students: [
                        incorrectStudent,
                        examStudents[1]
                    ]
                },
                validGroups[1]
            ]
        }
    });

    assert.strictEqual(result.success, false);

    assert(
        result.errors.some(
            error => error.type === "STUDENT_TYPE_MISMATCH"
        )
    );

});
// ==========================================
// FINAL REPORT
// ==========================================

console.log("\n================================");
console.log("SEAT GROUP VERIFICATION REPORT");
console.log("================================");

console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);

console.log("================================");

if (failed > 0) {

    console.log("SOME TESTS FAILED!");

    process.exitCode = 1;

} else {

    console.log("ALL 8 TESTS PASSED!");

}