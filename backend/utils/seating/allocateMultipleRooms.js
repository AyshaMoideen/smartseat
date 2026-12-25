// ==========================================
// SMARTSEAT 2.0
// DYNAMIC MULTI-ROOM SEATING ENGINE
// ==========================================

const normalizeValue = (value) =>
    String(value ?? "").trim().toUpperCase();

const normalizePaperCode = (value) =>
    String(value ?? "").trim().toUpperCase();

const sortStudents = (students) =>
    [...students].sort((a, b) =>
        String(a.registerNumber).localeCompare(
            String(b.registerNumber),
            undefined,
            { numeric: true }
        )
    );


// ==========================================
// STABLE COHORT IDENTITY
// ==========================================

const getCohortKey = (group) => {

    const criteria = group.criteria;

    if (
        !criteria ||
        typeof criteria !== "object" ||
        Array.isArray(criteria)
    ) {
        throw new Error(
            `Invalid criteria for cohort ${group.groupId}.`
        );
    }

    const normalizedCriteria = {};

    for (const key of Object.keys(criteria).sort()) {
        normalizedCriteria[key] = normalizeValue(criteria[key]);
    }

    return JSON.stringify(normalizedCriteria);
};


// ==========================================
// VALIDATE ROOM
// ==========================================

const validateRoom = (room) => {

    const studentsPerBench = Number(room.studentsPerBench);
    const rowsLeft = Number(room.rowsLeft);
    const rowsRight = Number(room.rowsRight);

    if (![2, 3].includes(studentsPerBench)) {
        throw new Error(
            `Invalid studentsPerBench in room ${room.roomNumber}.`
        );
    }

    if (
        !Number.isInteger(rowsLeft) ||
        !Number.isInteger(rowsRight) ||
        rowsLeft < 0 ||
        rowsRight < 0 ||
        rowsLeft + rowsRight === 0
    ) {
        throw new Error(
            `Invalid physical configuration in room ${room.roomNumber}.`
        );
    }

    const physicalCapacity =
        (rowsLeft + rowsRight) * studentsPerBench;

    if (physicalCapacity !== Number(room.maxCapacity)) {
        throw new Error(
            `Physical capacity mismatch in room ${room.roomNumber}.`
        );
    }

    return {
        studentsPerBench,
        rowsLeft,
        rowsRight
    };
};


// ==========================================
// BUILD PHYSICAL BENCH ORDER
// ==========================================

const buildPhysicalBenches = (rowsLeft, rowsRight) => {

    const benches = [];

    const maximumRows = Math.max(rowsLeft, rowsRight);

    for (let bench = 1; bench <= maximumRows; bench++) {

        if (bench <= rowsLeft) {
            benches.push({
                column: "A",
                bench
            });
        }

        if (bench <= rowsRight) {
            benches.push({
                column: "B",
                bench
            });
        }
    }

    return benches;
};


// ==========================================
// PAPER CONFLICT CHECK
// ==========================================

const hasPaperConflict = (student, benchStudents) => {

    const paperCode = normalizePaperCode(student.paperCode);

    return benchStudents.some(existing =>
        normalizePaperCode(existing.paperCode) === paperCode
    );
};


// ==========================================
// VALIDATE STUDENT
// ==========================================

const validateStudent = (student) => {

    if (!student || typeof student !== "object") {
        throw new Error("Invalid student record.");
    }

    const registerNumber = normalizeValue(student.registerNumber);

    if (!registerNumber) {
        throw new Error("Student register number is missing.");
    }

    if (!normalizePaperCode(student.paperCode)) {
        throw new Error(
            `Student ${registerNumber} is missing a paper code.`
        );
    }
};


// ==========================================
// BUILD PERSISTENT COHORT QUEUES
// ==========================================

const buildCohortQueues = (roomConfigurations) => {

    const cohortQueues = new Map();
    const officialStudents = new Map();
    const selectedAnywhere = new Set();

    for (const roomConfig of roomConfigurations) {

        if (
            !Array.isArray(roomConfig.groups) ||
            roomConfig.groups.length === 0
        ) {
            throw new Error(
                `No cohorts selected for room ${roomConfig.roomId}.`
            );
        }

        const roomGroupKeys = new Set();
        const roomStudentRegisters = new Set();

        for (const group of roomConfig.groups) {

            const cohortKey = getCohortKey(group);

            if (roomGroupKeys.has(cohortKey)) {
                throw new Error(
                    `Duplicate cohort in room ${roomConfig.roomId}.`
                );
            }

            roomGroupKeys.add(cohortKey);

            if (!Array.isArray(group.students)) {
                throw new Error(
                    `Invalid students list for cohort ${group.groupId}.`
                );
            }

            const students = sortStudents(group.students);

            if (students.length === 0) {
                throw new Error(
                    `Cohort ${group.groupId} has no students.`
                );
            }

            for (const student of students) {

                validateStudent(student);

                const registerNumber = normalizeValue(
                    student.registerNumber
                );

                if (roomStudentRegisters.has(registerNumber)) {
                    throw new Error(
                        `Student ${registerNumber} belongs to multiple cohorts in room ${roomConfig.roomId}.`
                    );
                }

                roomStudentRegisters.add(registerNumber);
                selectedAnywhere.add(registerNumber);

                if (officialStudents.has(registerNumber)) {

                    const existing = officialStudents.get(registerNumber);

                    if (
                        normalizePaperCode(existing.paperCode) !==
                        normalizePaperCode(student.paperCode)
                    ) {
                        throw new Error(
                            `Inconsistent paper code for ${registerNumber}.`
                        );
                    }

                } else {

                    officialStudents.set(registerNumber, student);
                }
            }

            if (!cohortQueues.has(cohortKey)) {

                cohortQueues.set(cohortKey, {

                    cohortKey,

                    groupId: group.groupId,

                    groupName: group.groupName || group.groupId,

                    department:
                        group.department ||
                        group.criteria?.department ||
                        students[0]?.department ||
                        "",

                    criteria: group.criteria,

                    students,

                    cursor: 0

                });

            } else {

                const existingQueue = cohortQueues.get(cohortKey);

                const previousRegisters = existingQueue.students.map(
                    student => normalizeValue(student.registerNumber)
                );

                const currentRegisters = students.map(
                    student => normalizeValue(student.registerNumber)
                );

                if (
                    JSON.stringify(previousRegisters) !==
                    JSON.stringify(currentRegisters)
                ) {
                    throw new Error(
                        `Inconsistent student sequence for repeated cohort ${group.groupId}.`
                    );
                }
            }
        }
    }

    return {
        cohortQueues,
        officialStudents,
        selectedAnywhere
    };
};


// ==========================================
// GET NEXT AVAILABLE STUDENT
// ==========================================

const getNextStudent = (queue, allocatedStudents) => {

    while (
        queue.cursor < queue.students.length &&
        allocatedStudents.has(
            normalizeValue(
                queue.students[queue.cursor].registerNumber
            )
        )
    ) {
        queue.cursor++;
    }

    if (queue.cursor >= queue.students.length) {
        return null;
    }

    return queue.students[queue.cursor];
};


// ==========================================
// DEPARTMENT-AWARE SEAT PRIORITY
// ==========================================

const buildSeatQueueOrder = (activeQueues, startIndex) => {

    const rotatedQueues = activeQueues.map((_, index) =>
        activeQueues[
            (startIndex + index) % activeQueues.length
        ]
    );

    // Find two cohorts from the same department
    // and one cohort from another department.

    for (let i = 0; i < rotatedQueues.length; i++) {

        for (let j = i + 1; j < rotatedQueues.length; j++) {

            const departmentA = normalizeValue(
                rotatedQueues[i].department
            );

            const departmentB = normalizeValue(
                rotatedQueues[j].department
            );

            if (
                !departmentA ||
                departmentA !== departmentB
            ) {
                continue;
            }

            for (let k = 0; k < rotatedQueues.length; k++) {

                if (k === i || k === j) {
                    continue;
                }

                const otherDepartment = normalizeValue(
                    rotatedQueues[k].department
                );

                if (
                    otherDepartment &&
                    otherDepartment !== departmentA
                ) {

                    const remainingQueues = rotatedQueues.filter(
                        (_, index) =>
                            index !== i &&
                            index !== j &&
                            index !== k
                    );

                    return {

                        A: [
                            rotatedQueues[i],
                            ...remainingQueues,
                            rotatedQueues[j],
                            rotatedQueues[k]
                        ],

                        B: [
                            rotatedQueues[j],
                            ...remainingQueues,
                            rotatedQueues[i],
                            rotatedQueues[k]
                        ],

                        C: [
                            rotatedQueues[k],
                            ...remainingQueues,
                            rotatedQueues[i],
                            rotatedQueues[j]
                        ]

                    };
                }
            }
        }
    }

    // No special department combination:
    // use normal rotated cohort priority.

    return {
        A: rotatedQueues,
        B: rotatedQueues,
        C: rotatedQueues
    };
};


// ==========================================
// MAIN MULTI-ROOM ALLOCATOR
// ==========================================

const allocateMultipleRooms = ({
    roomConfigurations,
    rooms
}) => {

    if (
        !Array.isArray(roomConfigurations) ||
        roomConfigurations.length === 0
    ) {
        throw new Error("Room configurations are required.");
    }

    if (!Array.isArray(rooms) || rooms.length === 0) {
        throw new Error("At least one room is required.");
    }

    const roomMap = new Map(
        rooms.map(room => [String(room._id), room])
    );

    const {
        cohortQueues,
        officialStudents,
        selectedAnywhere
    } = buildCohortQueues(roomConfigurations);

    const allocatedStudents = new Set();

    const allocations = [];
    const conflicts = [];
    const roomReports = [];

    // Preserve administrator's room order.

    for (const roomConfig of roomConfigurations) {

        const room = roomMap.get(String(roomConfig.roomId));

        if (!room) {
            throw new Error(
                `Room ${roomConfig.roomId} was not found.`
            );
        }

        const {
            studentsPerBench,
            rowsLeft,
            rowsRight
        } = validateRoom(room);

        const activeQueues = roomConfig.groups.map(group =>
            cohortQueues.get(getCohortKey(group))
        );

        const physicalBenches = buildPhysicalBenches(
            rowsLeft,
            rowsRight
        );

        const roomAllocations = [];
        const roomConflicts = [];

        let roomPriorityOffset = 0;

// ==================================
// PROCESS PHYSICAL BENCHES
// ==================================

for (const physicalBench of physicalBenches) {

    const benchStudents = [];

    // A first, B second, C last.
    const seatOrder = studentsPerBench === 2
        ? ["A", "B"]
        : ["A", "B", "C"];

    const startIndex = activeQueues.length
        ? roomPriorityOffset % activeQueues.length
        : 0;

    const seatQueueOrder = buildSeatQueueOrder(
        activeQueues,
        startIndex
    );

    const attemptedCohorts = new Set();

    // ==================================
    // PROCESS A, THEN B, THEN C
    // ==================================

    for (const seat of seatOrder) {

        const preferredQueues = seatQueueOrder[seat];

        let allocatedAtThisSeat = false;

        for (const queue of preferredQueues) {

            if (attemptedCohorts.has(queue.cohortKey)) {
                continue;
            }

            attemptedCohorts.add(queue.cohortKey);

            const student = getNextStudent(
                queue,
                allocatedStudents
            );

            if (!student) {
                continue;
            }

            // PAPER CONFLICT CHECK

            if (hasPaperConflict(student, benchStudents)) {

                const conflictingStudent = benchStudents.find(
                    existing =>
                        normalizePaperCode(existing.paperCode) ===
                        normalizePaperCode(student.paperCode)
                );

                const conflictRecord = {

                    registerNumber: student.registerNumber,

                    name: student.name,

                    conflictingRegisterNumber:
                        conflictingStudent.registerNumber,

                    paperCode: normalizePaperCode(student.paperCode),

                    roomId: room._id,

                    roomNumber: room.roomNumber,

                    bench: physicalBench.bench,

                    column: physicalBench.column,

                    seat,

                    reason:
                        "Same examination paper already exists on this physical bench."

                };

                roomConflicts.push(conflictRecord);
                conflicts.push(conflictRecord);

                continue;
            }

            // SUCCESSFUL ALLOCATION

            const allocation = {

                registerNumber: student.registerNumber,

                name: student.name,

                department:
                    student.department || queue.department || "",

                semester: student.semester ?? null,

                studentType: student.studentType || "Regular",

                batchName: student.batchName || "",

                paperCode: normalizePaperCode(student.paperCode),

                paperName: student.paperName || "",

                roomId: room._id,

                roomNumber: room.roomNumber,

                bench: physicalBench.bench,

                column: physicalBench.column,

                seat

            };

            roomAllocations.push(allocation);
            allocations.push(allocation);
            benchStudents.push(allocation);

            allocatedStudents.add(
                normalizeValue(student.registerNumber)
            );

            queue.cursor++;

            allocatedAtThisSeat = true;

            break;
        }

        // Never skip an empty position.

        if (!allocatedAtThisSeat) {
            break;
        }
    }

    roomPriorityOffset++;
}

// ==================================
// ROOM REPORT
// ==================================

const remainingInSelectedCohorts = activeQueues.reduce(
    (total, queue) =>
        total + (queue.students.length - queue.cursor),
    0
);

roomReports.push({

    roomId: room._id,

    roomNumber: room.roomNumber,

    totalBenches: physicalBenches.length,

    leftBenches: rowsLeft,

    rightBenches: rowsRight,

    physicalCapacity:
        physicalBenches.length * studentsPerBench,

    allocatedStudents: roomAllocations.length,

    remainingInSelectedCohorts,

    totalConflicts: roomConflicts.length,

    conflicts: roomConflicts

});

} // END ROOM CONFIGURATION LOOP
    // ==================================
    // FINAL UNALLOCATED STUDENTS
    // ==================================

    const unallocatedStudents = [];

    for (const [registerNumber, student] of officialStudents) {

        if (allocatedStudents.has(registerNumber)) {
            continue;
        }

        unallocatedStudents.push({

            ...student,

            reason: selectedAnywhere.has(registerNumber)
                ? "Not allocated: insufficient compatible seating capacity in the selected rooms."
                : "Student was not selected in any room configuration."

        });
    }

    // ==================================
    // FINAL VERIFICATION
    // ==================================

    const totalSelectedStudents = officialStudents.size;

    const totalAllocated = allocatedStudents.size;

    const totalUnallocated = unallocatedStudents.length;

    const success =
        totalAllocated === totalSelectedStudents &&
        totalUnallocated === 0;

    return {

        success,

        allocations,

        conflicts,

        roomReports,

        unallocatedStudents,

        summary: {

            totalStudents: totalSelectedStudents,

            totalRooms: roomConfigurations.length,

            roomsUsed: roomReports.filter(
                report => report.allocatedStudents > 0
            ).length,

            totalAllocated,

            totalUnallocated,

            totalConflicts: conflicts.length

        }

    };
};


module.exports = allocateMultipleRooms;
