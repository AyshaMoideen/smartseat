const allocateMultipleRooms = require(
    "../backend/utils/seating/allocateMultipleRooms"
);

const assert = require("assert");

// ==========================================
// TEST ROOMS
// ==========================================

const room2A = {
    _id: "ROOM001",
    roomNumber: "R101",
    rowsLeft: 1,
    rowsRight: 1,
    studentsPerBench: 2
};

const room2B = {
    _id: "ROOM002",
    roomNumber: "R102",
    rowsLeft: 1,
    rowsRight: 1,
    studentsPerBench: 2
};

const room3 = {
    _id: "ROOM003",
    roomNumber: "R103",
    rowsLeft: 1,
    rowsRight: 1,
    studentsPerBench: 3
};

// ==========================================
// HELPERS
// ==========================================

const student = (registerNumber, paperCode) => ({
    registerNumber,
    name: `Student ${registerNumber}`,
    department: "TEST",
    semester: 5,
    studentType: "Regular",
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
// ALLOCATION ACROSS MULTIPLE ROOMS
// ==========================================

test("Students allocated across multiple rooms", () => {

    const result = allocateMultipleRooms({

        rooms: [room2A, room2B],

        groups: [
            group("A", "A", [
                student("A001", "P1"),
                student("A002", "P1"),
                student("A003", "P1")
            ]),

            group("B", "B", [
                student("B001", "P2"),
                student("B002", "P2"),
                student("B003", "P2")
            ])
        ]

    });

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.allocations.length, 6);
    assert.strictEqual(result.roomReports.length, 2);
    assert.strictEqual(result.unallocatedStudents.length, 0);

});

// ==========================================
// TEST 2
// SEAT C WAITS FOR THREE-SEAT ROOM
// ==========================================

test("Seat C students wait for a three-seat room", () => {

    const result = allocateMultipleRooms({

        rooms: [room2A, room3],

        groups: [
            group("A", "A", [
                student("A001", "P1"),
                student("A002", "P1")
            ]),

            group("B", "B", [
                student("B001", "P2"),
                student("B002", "P2")
            ]),

            group("C", "C", [
                student("C001", "P3"),
                student("C002", "P3")
            ])
        ]

    });

    assert.strictEqual(result.success, true);

    const seatC = result.allocations.filter(
        item => item.seat === "C"
    );

    assert.strictEqual(seatC.length, 2);

    assert.ok(
        seatC.every(item => item.roomNumber === "R103")
    );

});

// ==========================================
// TEST 3
// GROUP SEQUENCE CONTINUES ACROSS ROOMS
// ==========================================

test("Group sequence continues across rooms", () => {

    const result = allocateMultipleRooms({

        rooms: [room2A, room2B],

        groups: [
            group("A", "A", [
                student("A001", "P1"),
                student("A002", "P1"),
                student("A003", "P1"),
                student("A004", "P1")
            ])
        ]

    });

    const seatA = result.allocations
        .filter(item => item.seat === "A")
        .sort((a, b) =>
            a.registerNumber.localeCompare(
                b.registerNumber,
                undefined,
                { numeric: true }
            )
        );

    assert.deepStrictEqual(
        seatA.map(item => item.registerNumber),
        ["A001", "A002", "A003", "A004"]
    );

    assert.strictEqual(result.success, true);

});

// ==========================================
// TEST 4
// PAPER CONFLICT RETRIES NEXT BENCH
// ==========================================

test("Paper conflict retries on next physical bench", () => {

    const result = allocateMultipleRooms({

        rooms: [{
            ...room3,
            rowsLeft: 2,
            rowsRight: 0
        }],

        groups: [
            group("A", "A", [
                student("A001", "P1")
            ]),

            group("C", "C", [
                student("C001", "P1")
            ])
        ]

    });

    assert.strictEqual(result.success, true);

    const studentC = result.allocations.find(
        item => item.registerNumber === "C001"
    );

    assert.strictEqual(studentC.bench, 2);
    assert.strictEqual(studentC.seat, "C");

});

// ==========================================
// TEST 5
// INSUFFICIENT TOTAL CAPACITY
// ==========================================

test("Insufficient capacity reports unallocated students", () => {

    const result = allocateMultipleRooms({

        rooms: [room2A],

        groups: [
            group("A", "A", [
                student("A001", "P1"),
                student("A002", "P1"),
                student("A003", "P1")
            ]),

            group("B", "B", [
                student("B001", "P2"),
                student("B002", "P2"),
                student("B003", "P2")
            ])
        ]

    });

    assert.strictEqual(result.success, false);
    assert.strictEqual(result.allocations.length, 4);
    assert.strictEqual(result.unallocatedStudents.length, 2);

});

// ==========================================
// TEST 6
// DUPLICATE STUDENTS REJECTED
// ==========================================

test("Duplicate students are rejected", () => {

    assert.throws(() => {

        allocateMultipleRooms({

            rooms: [room2A],

            groups: [
                group("A", "A", [
                    student("A001", "P1")
                ]),

                group("B", "B", [
                    student("A001", "P2")
                ])
            ]

        });

    }, /Duplicate student allocation/);

});

// ==========================================
// TEST 7
// DUPLICATE ROOMS REJECTED
// ==========================================

test("Duplicate rooms are rejected", () => {

    assert.throws(() => {

        allocateMultipleRooms({

            rooms: [room2A, room2A],

            groups: [
                group("A", "A", [
                    student("A001", "P1")
                ])
            ]

        });

    }, /Duplicate room selected/);

});

// ==========================================
// TEST 8
// ALL PARTICIPANTS ACCOUNTED FOR
// ==========================================

test("Every participant is accounted for", () => {

    const result = allocateMultipleRooms({

        rooms: [room2A, room2B],

        groups: [
            group("A", "A", [
                student("A001", "P1"),
                student("A002", "P1")
            ]),

            group("B", "B", [
                student("B001", "P2"),
                student("B002", "P2")
            ])
        ]

    });

    const totalAccountedFor =
        result.allocations.length +
        result.unallocatedStudents.length;

    assert.strictEqual(totalAccountedFor, 4);
    assert.strictEqual(result.success, true);

});

// ==========================================
// FINAL REPORT
// ==========================================

console.log("\n================================");
console.log("MULTI-ROOM ALLOCATION TEST REPORT");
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