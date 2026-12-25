const assert = require("assert");

const allocateSeats = require("../backend/utils/seating/allocateSeats");

const room3 = {
    _id: "ROOM001",
    roomNumber: "R101",
    rowsLeft: 2,
    rowsRight: 2,
    studentsPerBench: 3
};

const room2 = {
    _id: "ROOM002",
    roomNumber: "R102",
    rowsLeft: 2,
    rowsRight: 1,
    studentsPerBench: 2
};

const createStudent = (registerNumber, type, department, paperCode) => ({
    registerNumber,
    name: `Student ${registerNumber}`,
    studentType: type,
    department,
    semester: 5,
    batchName: "2024-27",
    paperCode,
    paperName: `Paper ${paperCode}`
});

const createGroup = (id, name, seat, students) => ({
    groupId: id,
    groupName: name,
    seat,
    students
});


// ==========================================
// TEST 1: THREE-SEAT BENCH PATTERN
// ==========================================

const test1 = () => {

    const groups = [
        createGroup("A1", "BCA Regular", "A", [
            createStudent("BCAR001", "Regular", "BCA", "BCA001"),
            createStudent("BCAR002", "Regular", "BCA", "BCA001"),
            createStudent("BCAR003", "Regular", "BCA", "BCA001"),
            createStudent("BCAR004", "Regular", "BCA", "BCA001")
        ]),

        createGroup("B1", "TTM Supplementary", "B", [
            createStudent("TTM001", "Supplementary", "TTM", "TTM001"),
            createStudent("TTM002", "Supplementary", "TTM", "TTM002"),
            createStudent("TTM003", "Supplementary", "TTM", "TTM003")
        ]),

        createGroup("C1", "Commerce Regular", "C", [
            createStudent("CCOR001", "Regular", "COMMERCE", "CCOR001"),
            createStudent("CCOR002", "Regular", "COMMERCE", "CCOR001"),
            createStudent("CCOR003", "Regular", "COMMERCE", "CCOR001"),
            createStudent("CCOR004", "Regular", "COMMERCE", "CCOR001")
        ])
    ];

    const result = allocateSeats({
        groups,
        room: room3
    });

    assert.strictEqual(result.allocations.length, 11);

    const bench4 = result.allocations.filter(
        student => student.bench === 4
    );

    assert.deepStrictEqual(
        bench4.map(student => student.seat),
        ["A", "C"]
    );

    assert.strictEqual(result.summary.unallocatedStudents, 0);

    console.log("PASS: Three-seat independent sequences");
};


// ==========================================
// TEST 2: TWO-SEAT BENCH
// ==========================================

const test2 = () => {

    const groups = [
        createGroup("A1", "Regular", "A", [
            createStudent("REG001", "Regular", "BCA", "PAPER1"),
            createStudent("REG002", "Regular", "BCA", "PAPER1"),
            createStudent("REG003", "Regular", "BCA", "PAPER1")
        ]),

        createGroup("B1", "Supplementary", "B", [
            createStudent("SUP001", "Supplementary", "TTM", "PAPER2"),
            createStudent("SUP002", "Supplementary", "TTM", "PAPER2")
        ])
    ];

    const result = allocateSeats({
        groups,
        room: room2
    });

    assert.strictEqual(result.allocations.length, 5);
    assert.strictEqual(result.summary.unallocatedStudents, 0);

    console.log("PASS: Two-seat bench allocation");
};


// ==========================================
// TEST 3: DYNAMIC SUPPLEMENTARY GROUPS
// ==========================================

const test3 = () => {

    const groups = [
        createGroup("A1", "Regular A", "A", [
            createStudent("REG001", "Regular", "BCA", "PAPER1"),
            createStudent("REG002", "Regular", "BCA", "PAPER1"),
            createStudent("REG003", "Regular", "BCA", "PAPER1"),
            createStudent("REG004", "Regular", "BCA", "PAPER1")
        ]),

        createGroup("B1", "TTM Supplementary", "B", [
            createStudent("TTM001", "Supplementary", "TTM", "PAPER2"),
            createStudent("TTM002", "Supplementary", "TTM", "PAPER2")
        ]),

        createGroup("B2", "Commerce Supplementary", "B", [
            createStudent("SUP001", "Supplementary", "COMMERCE", "PAPER3"),
            createStudent("SUP002", "Supplementary", "COMMERCE", "PAPER3")
        ]),

        createGroup("C1", "Regular C", "C", [
            createStudent("REGC001", "Regular", "BBA", "PAPER4"),
            createStudent("REGC002", "Regular", "BBA", "PAPER4"),
            createStudent("REGC003", "Regular", "BBA", "PAPER4"),
            createStudent("REGC004", "Regular", "BBA", "PAPER4")
        ])
    ];

    const result = allocateSeats({
        groups,
        room: room3
    });

    const seatB = result.allocations.filter(
        student => student.seat === "B"
    );

    assert.deepStrictEqual(
        seatB.map(student => student.registerNumber),
        ["TTM001", "TTM002", "SUP001", "SUP002"]
    );

    console.log("PASS: Dynamic supplementary groups");
};


// ==========================================
// RUN TESTS
// ==========================================

try {

    test1();
    test2();
    test3();

    console.log("\nALL ALLOCATION TESTS PASSED!");

} catch (error) {

    console.error("\nTEST FAILED:", error.message);

}