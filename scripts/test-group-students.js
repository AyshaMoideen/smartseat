const groupStudents = require("../backend/utils/seating/groupStudents");

// Sample students for testing only.
// These are NOT production student records.

const students = [
    {
        registerNumber: "MD24BCAR003",
        name: "Student Three",
        department: "BCA",
        semester: 5,
        studentType: "Regular",
        batchName: "2024-27",
        paperCode: "BCA001"
    },
    {
        registerNumber: "MD24BCAR001",
        name: "Student One",
        department: "BCA",
        semester: 5,
        studentType: "Regular",
        batchName: "2024-27",
        paperCode: "BCA001"
    },
    {
        registerNumber: "MD22BR001",
        name: "Supplementary One",
        department: "COMMERCE",
        semester: 5,
        studentType: "Supplementary",
        batchName: "2020-2023",
        paperCode: "COM001"
    },
    {
        registerNumber: "MD24BCAR002",
        name: "Student Two",
        department: "BCA",
        semester: 5,
        studentType: "Regular",
        batchName: "2024-27",
        paperCode: "BCA001"
    }
];

const seatGroups = [
    {
        groupId: "group-1",
        groupName: "Regular BCA",
        seat: "A",
        criteria: {
            studentType: "Regular",
            department: "BCA",
            semester: 5,
            batchName: "2024-27"
        }
    },
    {
        groupId: "group-2",
        groupName: "Commerce Supplementary",
        seat: "B",
        criteria: {
            studentType: "Supplementary",
            department: "COMMERCE",
            semester: 5
        }
    }
];

try {

    const result = groupStudents(students, seatGroups);

    console.log("\nGROUPING RESULTS\n");

    for (const group of result.groups) {

        console.log(`\n${group.groupName} - Seat ${group.seat}`);

        console.table(group.students);

    }

    console.log("\nSUMMARY");

    console.table(result.summary);

    console.log("\nUNASSIGNED STUDENTS");

    console.table(result.unassignedStudents);

} catch (error) {

    console.error("TEST FAILED:", error.message);

}