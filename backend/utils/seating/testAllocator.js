const allocateMultipleRooms = require("./allocateMultipleRooms");

const cohortA = {
    cohortId: "BCA_BATCH_1",
    groupName: "BCA Batch 1",
    department: "BCA",
    criteria: {
        department: "BCA",
        batchName: "2024-2027",
        semester: 5,
        paperCode: "BCA101"
    },
    students: [
        {
            registerNumber: "A001",
            name: "BCA Student 1",
            department: "BCA",
            paperCode: "BCA101"
        }
    ]
};

const cohortB = {
    cohortId: "BCA_BATCH_2",
    groupName: "BCA Batch 2",
    department: "BCA",
    criteria: {
        department: "BCA",
        batchName: "2025-2028",
        semester: 5,
        paperCode: "BCA201"
    },
    students: [
        {
            registerNumber: "B001",
            name: "BCA Student 2",
            department: "BCA",
            paperCode: "BCA201"
        }
    ]
};

const cohortC = {
    cohortId: "COMMERCE_BATCH_1",
    groupName: "Commerce Batch 1",
    department: "COMMERCE",
    criteria: {
        department: "COMMERCE",
        batchName: "2024-2027",
        semester: 5,
        paperCode: "COM101"
    },
    students: [
        {
            registerNumber: "C001",
            name: "Commerce Student 1",
            department: "COMMERCE",
            paperCode: "COM101"
        }
    ]
};

const result = allocateMultipleRooms({
    roomConfigurations: [
        {
            roomId: "ROOM1",
            groups: [cohortA, cohortB, cohortC]
        }
    ],
    rooms: [
        {
            _id: "ROOM1",
            roomNumber: "1",
            rowsLeft: 1,
            rowsRight: 0,
            studentsPerBench: 3,
            maxCapacity: 3
        }
    ]
});

console.log("\n========== SEATING TEST ==========\n");

console.log("Success:", result.success);

result.allocations.forEach(student => {
    console.log(
        student.registerNumber,
        "|", student.department,
        "| Seat:", student.seat,
        "| Bench:", student.bench
    );
});

console.log("\nSummary:", result.summary);
console.log("\nUnallocated:", result.unallocatedStudents);

console.log("\n==================================\n");