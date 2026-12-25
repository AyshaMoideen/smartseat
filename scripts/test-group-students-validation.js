const groupStudents = require("../backend/utils/seating/groupStudents");

const baseStudent = {
    registerNumber: "TEST001",
    name: "Test Student",
    department: "BCA",
    semester: 5,
    studentType: "Regular",
    batchName: "2024-27",
    paperCode: "BCA001"
};

const test = (name, callback) => {
    try {
        callback();
        console.log(`❌ FAIL: ${name}`);
    } catch (error) {
        console.log(`✅ PASS: ${name}`);
        console.log(`   Correctly rejected: ${error.message}`);
    }
};

// TEST 1: Duplicate assignment

test("Reject duplicate group assignment", () => {

    const groups = [
        {
            groupId: "G1",
            groupName: "Group 1",
            seat: "A",
            criteria: { studentType: "Regular" }
        },
        {
            groupId: "G2",
            groupName: "Group 2",
            seat: "B",
            criteria: { department: "BCA" }
        }
    ];

    groupStudents([baseStudent], groups);

});

// TEST 2: Unassigned student

try {

    const groups = [
        {
            groupId: "G1",
            groupName: "Group 1",
            seat: "A",
            criteria: { department: "COMMERCE" }
        }
    ];

    const result = groupStudents([baseStudent], groups);

    if (result.unassignedStudents.length === 1) {
        console.log("✅ PASS: Identify unassigned students");
    } else {
        console.log("❌ FAIL: Identify unassigned students");
    }

} catch (error) {
    console.log("❌ FAIL: Identify unassigned students");
}

// TEST 3: Invalid seat

test("Reject invalid seat position", () => {

    const groups = [
        {
            groupId: "G1",
            groupName: "Group 1",
            seat: "D",
            criteria: { studentType: "Regular" }
        }
    ];

    groupStudents([baseStudent], groups);

});