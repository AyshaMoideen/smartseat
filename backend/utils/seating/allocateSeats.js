// ==========================================
// SMARTSEAT 2.0
// PHYSICAL SEATING ALLOCATION ENGINE
// ==========================================

// ==========================================
// NORMALIZATION
// ==========================================

const normalizeValue = (value) =>
    String(value ?? "").trim().toUpperCase();

const normalizePaperCode = (paperCode) =>
    normalizeValue(paperCode);


// ==========================================
// PAPER CONFLICT CHECK
// ==========================================

const hasPaperConflict = (student, benchStudents) => {

    const currentPaper = normalizePaperCode(student.paperCode);

    return benchStudents.some(existingStudent =>
        normalizePaperCode(existingStudent.paperCode) === currentPaper
    );
};


// ==========================================
// MAIN ALLOCATION FUNCTION
// ==========================================

const allocateSeats = ({ groups, room }) => {

    if (!Array.isArray(groups)) {
        throw new Error("Groups must be an array.");
    }

    if (!room) {
        throw new Error("Room configuration is required.");
    }

    const studentsPerBench = Number(room.studentsPerBench);

    if (![2, 3].includes(studentsPerBench)) {
        throw new Error("Invalid students per bench.");
    }

    const rowsLeft = Number(room.rowsLeft);
    const rowsRight = Number(room.rowsRight);

    if (
        !Number.isInteger(rowsLeft) ||
        !Number.isInteger(rowsRight) ||
        rowsLeft < 0 ||
        rowsRight < 0 ||
        rowsLeft + rowsRight === 0
    ) {
        throw new Error("Invalid room bench configuration.");
    }


    // ======================================
    // PHYSICAL SEAT ORDER
    // ======================================

    const validSeats = studentsPerBench === 2
        ? ["A", "B"]
        : ["A", "C", "B"];


    // Each seat has a queue of group references.
    // A group may appear in multiple seat queues.
    // All references share the same currentIndex.

    const seatGroups = {
        A: [],
        B: [],
        C: []
    };


    const seenGroupIds = new Set();
    const seenStudents = new Set();


    // ======================================
    // VALIDATE GROUPS AND BUILD QUEUES
    // ======================================

    for (const group of groups) {

        if (
            !group.groupId ||
            !group.groupName ||
            !Array.isArray(group.students)
        ) {
            throw new Error("Invalid seat group configuration.");
        }

        const groupId = String(group.groupId);

        if (seenGroupIds.has(groupId)) {
            throw new Error(`Duplicate group ID: ${groupId}`);
        }

        seenGroupIds.add(groupId);


        // Support both new seats[] and old seat properties.
        let assignedSeats = Array.isArray(group.seats)
            ? group.seats
            : [group.seat];


        if (
            assignedSeats.length === 0 ||
            new Set(assignedSeats).size !== assignedSeats.length ||
            assignedSeats.some(seat =>
                !validSeats.includes(seat)
            )
        ) {
            throw new Error(
                `Invalid seat positions for group ${group.groupName}.`
            );
        }


        // Shared group object:
        // Multiple seat queues point to this same object.
        const groupQueue = {

            groupId,

            groupName: group.groupName,

            students: [...group.students].sort((a, b) =>
                String(a.registerNumber).localeCompare(
                    String(b.registerNumber),
                    undefined,
                    { numeric: true }
                )
            ),

            currentIndex: 0

        };


        // Validate student records.
        for (const student of groupQueue.students) {

            if (
                !student ||
                typeof student !== "object" ||
                !student.registerNumber ||
                !student.paperCode
            ) {
                throw new Error(
                    "Every student needs a register number and paper code."
                );
            }

            const registerNumber = normalizeValue(
                student.registerNumber
            );

            if (seenStudents.has(registerNumber)) {
                throw new Error(
                    `Duplicate student allocation: ${registerNumber}`
                );
            }

            seenStudents.add(registerNumber);
        }


        // Add the same group reference to every assigned seat.
        for (const seat of assignedSeats) {
            seatGroups[seat].push(groupQueue);
        }

    }


    // ======================================
    // TRACKING
    // ======================================

    const allocations = [];

    const allocatedStudents = new Set();

    const conflicts = [];

    const conflictHistory = new Map();


    // ======================================
    // GET NEXT STUDENT FOR A SEAT
    // ======================================

    const getNextStudent = (seat) => {

        const groupsForSeat = seatGroups[seat];

        while (groupsForSeat.length > 0) {

            const currentGroup = groupsForSeat[0];

            if (
                currentGroup.currentIndex >=
                currentGroup.students.length
            ) {
                groupsForSeat.shift();
                continue;
            }

            return {

                student: currentGroup.students[
                    currentGroup.currentIndex
                ],

                group: currentGroup

            };

        }

        return null;

    };


    // ======================================
    // BUILD PHYSICAL BENCH ORDER
    // ======================================

    const physicalBenches = [];

    const maximumRows = Math.max(rowsLeft, rowsRight);

    for (
        let benchNumber = 1;
        benchNumber <= maximumRows;
        benchNumber++
    ) {

        if (benchNumber <= rowsLeft) {

            physicalBenches.push({
                column: "A",
                bench: benchNumber
            });

        }

        if (benchNumber <= rowsRight) {

            physicalBenches.push({
                column: "B",
                bench: benchNumber
            });

        }

    }


    // ======================================
    // ALLOCATE PHYSICAL BENCHES
    // ======================================

    for (const physicalBench of physicalBenches) {

        const benchStudents = [];

        for (const seat of validSeats) {

            const next = getNextStudent(seat);

            if (!next) {
                continue;
            }

            const { student, group } = next;


            // ==================================
            // PAPER CONFLICT CHECK
            // ==================================

            const conflictingStudent = benchStudents.find(
                existingStudent =>
                    normalizePaperCode(existingStudent.paperCode) ===
                    normalizePaperCode(student.paperCode)
            );


            if (conflictingStudent) {

                const registerNumber = normalizeValue(
                    student.registerNumber
                );

                if (!conflictHistory.has(registerNumber)) {

                    conflictHistory.set(registerNumber, {
                        registerNumber: student.registerNumber,
                        name: student.name,
                        attempts: []
                    });

                }

                const conflictRecord = {

                    conflictingRegisterNumber:
                        conflictingStudent.registerNumber,

                    paperCode: student.paperCode,

                    bench: physicalBench.bench,

                    column: physicalBench.column,

                    seat,

                    reason:
                        "Same examination paper already exists on this bench."

                };

                conflictHistory.get(registerNumber).attempts.push(
                    conflictRecord
                );

                conflicts.push({

                    registerNumber: student.registerNumber,

                    ...conflictRecord

                });

                // Do not advance the shared group pointer.
                // The same student will be retried
                // at the next physical bench.

                continue;

            }


            // ==================================
            // SUCCESSFUL ALLOCATION
            // ==================================

            const allocation = {

                registerNumber: student.registerNumber,

                name: student.name,

                department: student.department || "",

                semester: student.semester ?? null,

                studentType: student.studentType,

                batchName: student.batchName || "",

                paperCode: student.paperCode,

                paperName: student.paperName || "",

                roomId: room._id,

                roomNumber: room.roomNumber,

                bench: physicalBench.bench,

                column: physicalBench.column,

                seat

            };


            allocations.push(allocation);

            benchStudents.push(allocation);

            allocatedStudents.add(
                normalizeValue(student.registerNumber)
            );


            // Advance the shared group pointer exactly once.
            group.currentIndex++;

        }

    }


    // ======================================
    // REPORT REMAINING STUDENTS
    // ======================================

    const unallocatedStudents = [];

    const reportedStudents = new Set();

    for (const seat of ["A", "B", "C"]) {

        for (const group of seatGroups[seat]) {

            while (
                group.currentIndex < group.students.length
            ) {

                const student =
                    group.students[group.currentIndex];

                const registerNumber = normalizeValue(
                    student.registerNumber
                );

                group.currentIndex++;

                // A group can appear in multiple seat queues.
                // Report each remaining student only once.
                if (reportedStudents.has(registerNumber)) {
                    continue;
                }

                reportedStudents.add(registerNumber);

                const previousConflicts =
                    conflictHistory.get(registerNumber);

                unallocatedStudents.push({

                    registerNumber: student.registerNumber,

                    name: student.name,

                    reason: previousConflicts
                        ? "Could not be allocated because of repeated paper conflicts."
                        : "Room capacity exhausted.",

                    conflictAttempts:
                        previousConflicts?.attempts || []

                });

            }

        }

    }


    // ======================================
    // FINAL SUMMARY
    // ======================================

    const totalBenches = physicalBenches.length;

    return {

        success: unallocatedStudents.length === 0,

        allocations,

        conflicts,

        summary: {

            totalBenches,

            leftBenches: rowsLeft,

            rightBenches: rowsRight,

            physicalCapacity:
                totalBenches * studentsPerBench,

            allocatedStudents:
                allocatedStudents.size,

            unallocatedStudents:
                unallocatedStudents.length,

            totalGroups:
                groups.length,

            totalConflicts:
                conflicts.length

        },

        unallocatedStudents

    };

};


module.exports = allocateSeats;
