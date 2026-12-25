const allocateSeats = require("../backend/utils/seating/allocateSeats");

const assert = require("assert");

// ==========================================
// TEST ROOM CONFIGURATIONS
// ==========================================

const room2 = {
    _id: "ROOM001",
    roomNumber: "R101",
    rowsLeft: 2,
    rowsRight: 2,
    studentsPerBench: 2
};

const room3 = {
    _id: "ROOM002",
    roomNumber: "R102",
    rowsLeft: 2,
    rowsRight: 2,
    studentsPerBench: 3
};

// ==========================================
// TEST DATA HELPERS
// ==========================================

const student = (
    registerNumber,
    paperCode,
    studentType = "Regular"
) => ({
    registerNumber,
    name: `Student ${registerNumber}`,
    department: "TEST",
    semester: 5,
    studentType,
    batchName: "2024-2027",
    paperCode,
    paperName: "Test Paper"
});

const group = (groupId, seat, students) => ({
    groupId,
    groupName: groupId,
    seat,
    students
});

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
// TEST 1
// THREE-SEAT INDEPENDENT SEQUENCES
// ==========================================

test("Three-seat independent sequences", () => {

    const result = allocateSeats({
        room: room3,

        groups: [
            group("A", "A", [
                student("A001", "PAPER1"),
                student("A002", "PAPER1"),
                student("A003", "PAPER1"),
                student("A004", "PAPER1")
            ]),

            group("B", "B", [
                student("B001", "PAPER2"),
                student("B002", "PAPER2")
            ]),

            group("C", "C", [
                student("C001", "PAPER3"),
                student("C002", "PAPER3"),
                student("C003", "PAPER3"),
                student("C004", "PAPER3")
            ])
        ]
    });

    assert.strictEqual(result.allocations.length, 10);

    assert.strictEqual(result.success, true);

    const rightBench2 = result.allocations.filter(
        item => item.column === "B" && item.bench === 2
    );

    assert.deepStrictEqual(
        rightBench2.map(item => item.seat).sort(),
        ["A", "C"]
    );

});
// ==========================================
// TEST 2
// TWO-SEAT INDEPENDENT SEQUENCES
// ==========================================

test("Two-seat independent sequences", () => {

    const result = allocateSeats({
        room: room2,

        groups: [
            group("A", "A", [
                student("A001", "PAPER1"),
                student("A002", "PAPER1"),
                student("A003", "PAPER1")
            ]),

            group("B", "B", [
                student("B001", "PAPER2"),
                student("B002", "PAPER2")
            ])
        ]
    });

    assert.strictEqual(result.allocations.length, 5);

    assert.strictEqual(result.success, true);

});

// ==========================================
// TEST 3
// MULTIPLE GROUPS IN SAME SEAT
// ==========================================

test("Multiple groups continue in configured order", () => {

    const result = allocateSeats({
        room: room2,

        groups: [
            group("A1", "A", [
                student("A001", "PAPER1")
            ]),

            group("A2", "A", [
                student("A002", "PAPER1"),
                student("A003", "PAPER1")
            ]),

            group("B1", "B", [
                student("B001", "PAPER2")
            ])
        ]
    });

    const seatA = result.allocations
        .filter(item => item.seat === "A")
        .map(item => item.registerNumber);

    assert.deepStrictEqual(
        seatA,
        ["A001", "A002", "A003"]
    );

});

// ==========================================
// TEST 4
// REGULAR + SUPPLEMENTARY GROUPS
// ==========================================

test("Supplementary group continues after regular group", () => {

    const result = allocateSeats({
        room: room2,

        groups: [
            group("REGULAR", "A", [
                student("A001", "PAPER1"),
                student("A002", "PAPER1")
            ]),

            group("SUPPLEMENTARY", "A", [
                student("S001", "PAPER2", "Supplementary"),
                student("S002", "PAPER3", "Supplementary")
            ]),

            group("OTHER", "B", [
                student("B001", "PAPER4")
            ])
        ]
    });

    const seatA = result.allocations
        .filter(item => item.seat === "A")
        .map(item => item.registerNumber);

    assert.deepStrictEqual(
        seatA,
        ["A001", "A002", "S001", "S002"]
    );

});

// ==========================================
// TEST 5
// PAPER CONFLICT BETWEEN A AND C
// ==========================================

test("Paper conflict between Seat A and Seat C", () => {

    const result = allocateSeats({
        room: room3,

        groups: [
    group("A", "A", [
        student("A001", "PAPER1"),
        student("A002", "PAPER1"),
        student("A003", "PAPER1"),
        student("A004", "PAPER1")
    ]),

    group("B", "B", [
        student("B001", "PAPER2")
    ]),

    group("C", "C", [
        student("C001", "PAPER1")
    ])
]
    });

    assert.strictEqual(result.allocations.length, 5);

    assert.strictEqual(result.unallocatedStudents.length, 1);

    assert.strictEqual(
        result.unallocatedStudents[0].registerNumber,
        "C001"
    );

});

// ==========================================
// TEST 6
// PAPER CONFLICT BETWEEN B AND C
// ==========================================

test("Paper conflict between Seat B and Seat C", () => {

    const result = allocateSeats({
        room: room3,

        groups: [
    group("A", "A", [
        student("A001", "PAPER1")
    ]),

    group("B", "B", [
        student("B001", "PAPER2"),
        student("B002", "PAPER2"),
        student("B003", "PAPER2"),
        student("B004", "PAPER2")
    ]),

    group("C", "C", [
        student("C001", "PAPER2")
    ])
]
    });

    assert.strictEqual(result.allocations.length, 5);

    assert.strictEqual(
    result.unallocatedStudents[0].registerNumber,
    "B004"
);

});

// ==========================================
// TEST 7
// ROOM CAPACITY EXHAUSTION
// ==========================================

test("Room capacity exhaustion reports remaining students", () => {

    const result = allocateSeats({
        room: {
            ...room2,
            rowsLeft: 1,
            rowsRight: 1
        },

        groups: [
            group("A", "A", [
                student("A001", "PAPER1"),
                student("A002", "PAPER1"),
                student("A003", "PAPER1")
            ]),

            group("B", "B", [
                student("B001", "PAPER2"),
                student("B002", "PAPER2"),
                student("B003", "PAPER2")
            ])
        ]
    });

    assert.strictEqual(result.allocations.length, 4);

    assert.strictEqual(result.unallocatedStudents.length, 2);

    assert.strictEqual(result.success, false);

});

// ==========================================
// TEST 8
// DUPLICATE REGISTER NUMBERS
// ==========================================

test("Duplicate register numbers are rejected", () => {

    assert.throws(() => {

        allocateSeats({
            room: room2,

            groups: [
                group("A", "A", [
                    student("A001", "PAPER1")
                ]),

                group("B", "B", [
                    student("A001", "PAPER2")
                ])
            ]
        });

    }, /Duplicate student allocation/);

});

// ==========================================
// TEST 9
// MISSING PAPER CODE
// ==========================================

test("Missing paper code is rejected", () => {

    assert.throws(() => {

        allocateSeats({
            room: room2,

            groups: [
                group("A", "A", [
                    student("A001", "")
                ])
            ]
        });

    }, /paper code/);

});

// ==========================================
// TEST 10
// INVALID SEAT CONFIGURATION
// ==========================================

test("Invalid seat configuration is rejected", () => {

    assert.throws(() => {

        allocateSeats({
            room: room2,

            groups: [
                group("A", "C", [
                    student("A001", "PAPER1")
                ])
            ]
        });

    }, /Invalid seat group configuration/);

});

// ==========================================
// FINAL REPORT
// ==========================================

console.log("\n================================");
console.log("SMARTSEAT ALLOCATION TEST REPORT");
console.log("================================");

console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);

console.log("================================");

if (failed > 0) {

    console.log("SOME TESTS FAILED!");

    process.exitCode = 1;

} else {

    console.log("ALL 10 TESTS PASSED!");

}