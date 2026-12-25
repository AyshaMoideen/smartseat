// ==========================================
// ROOM-WISE STUDENT GROUPING ENGINE
// ==========================================

// Compare values consistently without fuzzy matching.
const normalizeValue = (value) => {
    return String(value ?? "").trim().toUpperCase();
};


// Supported student matching fields.
const allowedCriteria = [
    "studentType",
    "batchId",
    "department",
    "semester",
    "batchName",
    "programme",
    "paperCode"
];


// Check whether a student matches an admin-defined cohort.
const studentMatchesCohort = (student, criteria) => {

    for (const field of Object.keys(criteria)) {

        if (!allowedCriteria.includes(field)) {
            throw new Error(`Unsupported matching criteria: ${field}`);
        }

        if (
            normalizeValue(student[field]) !==
            normalizeValue(criteria[field])
        ) {
            return false;
        }
    }

    return true;
};


// Sort students by register number.
const sortStudents = (students) => {

    return [...students].sort((a, b) => {

        return String(a.registerNumber).localeCompare(
            String(b.registerNumber),
            undefined,
            { numeric: true }
        );

    });
};


// ==========================================
// MAIN ROOM-WISE GROUPING FUNCTION
// ==========================================

const groupStudents = (students, roomConfigurations) => {

    if (!Array.isArray(students)) {
        throw new Error("Students must be an array.");
    }

    if (!Array.isArray(roomConfigurations) || roomConfigurations.length === 0) {
        throw new Error("Room configurations must be a non-empty array.");
    }

    const officialStudents = new Set();

    for (const student of students) {

        if (!student.registerNumber) {
            throw new Error("A student is missing a register number.");
        }

        const registerNumber = normalizeValue(student.registerNumber);

        if (officialStudents.has(registerNumber)) {
            throw new Error(`Duplicate official student: ${registerNumber}`);
        }

        officialStudents.add(registerNumber);
    }


    const configuredRoomIds = new Set();
    const selectedAnywhere = new Set();

    const groupedRooms = [];


    // ======================================
    // PROCESS EACH ROOM
    // ======================================

    for (const roomConfiguration of roomConfigurations) {

        const { roomId, cohorts } = roomConfiguration;

        if (!roomId) {
            throw new Error("Every room configuration needs a room ID.");
        }

        const normalizedRoomId = String(roomId);

        if (configuredRoomIds.has(normalizedRoomId)) {
            throw new Error(`Duplicate room configuration: ${roomId}`);
        }

        configuredRoomIds.add(normalizedRoomId);

        if (!Array.isArray(cohorts) || cohorts.length === 0) {
            throw new Error(`No cohorts selected for room ${roomId}.`);
        }


        const selectedInThisRoom = new Map();
        const roomGroups = [];
        const cohortIds = new Set();


        // ==================================
        // PROCESS SELECTED COHORTS
        // ==================================

        for (const cohort of cohorts) {

            const { cohortId, criteria } = cohort;

            if (!cohortId) {
                throw new Error(
                    `A cohort in room ${roomId} is missing its cohort ID.`
                );
            }

            if (cohortIds.has(cohortId)) {
                throw new Error(
                    `Duplicate cohort ID ${cohortId} in room ${roomId}.`
                );
            }

            cohortIds.add(cohortId);

            if (
                !criteria ||
                typeof criteria !== "object" ||
                Array.isArray(criteria) ||
                Object.keys(criteria).length === 0
            ) {
                throw new Error(
                    `Invalid criteria for cohort ${cohortId}.`
                );
            }

            const groupStudentsList = [];


            for (const student of students) {

                if (!studentMatchesCohort(student, criteria)) {
                    continue;
                }

                const registerNumber = normalizeValue(
                    student.registerNumber
                );


                // A student cannot belong to two selected cohorts
                // in the same room.
                if (selectedInThisRoom.has(registerNumber)) {

                    throw new Error(
                        `Student ${registerNumber} matches multiple cohorts ` +
                        `in room ${roomId}: ` +
                        `${selectedInThisRoom.get(registerNumber)} and ${cohortId}.`
                    );

                }

                selectedInThisRoom.set(registerNumber, cohortId);

                selectedAnywhere.add(registerNumber);

                groupStudentsList.push(student);
            }


            if (groupStudentsList.length === 0) {
                throw new Error(
                    `Cohort ${cohortId} has no matching students in room ${roomId}.`
                );
            }


            roomGroups.push({

                groupId: cohortId,

                groupName: cohort.groupName || cohortId,

                department: criteria.department || null,

                criteria,

                students: sortStudents(groupStudentsList),

                totalStudents: groupStudentsList.length

            });

        }


        groupedRooms.push({

            roomId,

            groups: roomGroups,

            totalSelectedStudents: selectedInThisRoom.size,

            totalCohorts: roomGroups.length

        });

    }


    // ======================================
    // STUDENTS NOT SELECTED IN ANY ROOM
    // ======================================

    const unselectedStudents = students.filter(student => {

        return !selectedAnywhere.has(
            normalizeValue(student.registerNumber)
        );

    });


    // ======================================
    // RETURN RESULTS
    // ======================================

    return {

        success: true,

        roomConfigurations: groupedRooms,

        summary: {

            totalOfficialStudents: students.length,

            totalRoomsConfigured: groupedRooms.length,

            totalCohortsConfigured: groupedRooms.reduce(
                (total, room) => total + room.totalCohorts,
                0
            ),

            studentsSelectedInAtLeastOneRoom: selectedAnywhere.size,

            studentsNotSelectedInAnyRoom: unselectedStudents.length

        },

        unselectedStudents

    };

};


module.exports = groupStudents;