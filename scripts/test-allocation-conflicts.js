const allocateSeats = require("../backend/utils/seating/allocateSeats");

const room = {
    _id: "ROOM001",
    roomNumber: "R101",
    rowsLeft: 1,
    rowsRight: 1,
    studentsPerBench: 2
};

const student = (registerNumber, paperCode) => ({
    registerNumber,
    name: `Student ${registerNumber}`,
    department: "TEST",
    semester: 5,
    studentType: "Regular",
    paperCode,
    paperName: "Test Paper"
});

const group = (groupId, seat, students) => ({
    groupId,
    groupName: groupId,
    seat,
    students
});

function test(name, callback) {
    try {
        callback();
        console.log(`PASS: ${name}`);
    } catch (error) {
        console.error(`FAIL: ${name}`);
        console.error(error.message);
    }
}

// TEST 1:
// Same paper on the first bench.
// The blocked student should get another chance on Bench 2.

test("Blocked student can be allocated on a later bench", () => {

    const result = allocateSeats({
        room,
        groups: [
            group("A", "A", [
                student("A001", "PAPER1"),
                student("A002", "PAPER2")
            ]),
            group("B", "B", [
                student("B001", "PAPER1")
            ])
        ]
    });

    const allocated = result.allocations.some(
        item => item.registerNumber === "B001"
    );

    if (!allocated) {
        throw new Error("B001 should be allocated on Bench 2.");
    }

    if (result.unallocatedStudents.some(
        item => item.registerNumber === "B001"
    )) {
        throw new Error("Allocated student is incorrectly reported unallocated.");
    }
});

// TEST 2:
// Same paper on every bench.
// The blocked student must be reported only once.

test("Permanently blocked student is reported once", () => {

    const result = allocateSeats({
        room,
        groups: [
            group("A", "A", [
                student("A001", "PAPER1"),
                student("A002", "PAPER1")
            ]),
            group("B", "B", [
                student("B001", "PAPER1")
            ])
        ]
    });

    const reports = result.unallocatedStudents.filter(
        item => item.registerNumber === "B001"
    );

    if (reports.length !== 1) {
        throw new Error(`Expected one report, received ${reports.length}.`);
    }
});

// TEST 3:
// Different papers should be allocated successfully.

test("Different papers can share a bench", () => {

    const result = allocateSeats({
        room,
        groups: [
            group("A", "A", [
                student("A001", "PAPER1")
            ]),
            group("B", "B", [
                student("B001", "PAPER2")
            ])
        ]
    });

    if (result.allocations.length !== 2) {
        throw new Error("Expected two successful allocations.");
    }

    if (!result.success) {
        throw new Error("Allocation should succeed.");
    }
});

console.log("\nConflict tests completed.");