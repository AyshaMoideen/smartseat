// ==========================================
// SMARTSEAT 2.0
// EXAM PARTICIPANT VERIFICATION
// ==========================================

const normalize = (value) =>
    String(value ?? "").trim().toUpperCase();

const verifySeatGroupAssignments = ({
    examStudents,
    groupingResult
}) => {

    const errors = [];

    // ======================================
    // 1. INPUT VALIDATION
    // ======================================

    if (!Array.isArray(examStudents)) {
        throw new Error("Exam students must be an array.");
    }

    if (
        !groupingResult ||
        !Array.isArray(groupingResult.groups)
    ) {
        throw new Error("Valid grouping result is required.");
    }

    // ======================================
    // 2. VALIDATE OFFICIAL EXAM STUDENTS
    // ======================================

    const examStudentMap = new Map();

    for (const student of examStudents) {

        if (!student.registerNumber) {

            errors.push({
                type: "MISSING_REGISTER_NUMBER",
                message: "Official exam student has no register number."
            });

            continue;
        }

        const registerNumber = normalize(
            student.registerNumber
        );

        if (examStudentMap.has(registerNumber)) {

            errors.push({
                type: "DUPLICATE_EXAM_STUDENT",
                registerNumber,
                message:
                    "Student appears more than once in examination participants."
            });

            continue;
        }

        if (!student.paperCode) {

            errors.push({
                type: "MISSING_PAPER_CODE",
                registerNumber,
                message:
                    "Official examination record has no paper code."
            });

        }

        if (!student.studentType) {

            errors.push({
                type: "MISSING_STUDENT_TYPE",
                registerNumber,
                message:
                    "Official examination record has no student type."
            });

        }

        examStudentMap.set(registerNumber, student);

    }

    // ======================================
    // 3. COLLECT ASSIGNED STUDENTS
    // ======================================

    const assignedStudentMap = new Map();

    for (const group of groupingResult.groups) {

        if (!Array.isArray(group.students)) {

            errors.push({
                type: "INVALID_GROUP",
                groupId: group.groupId,
                message: "Seat group has an invalid students list."
            });

            continue;
        }

        for (const student of group.students) {

            if (!student.registerNumber) {

                errors.push({
                    type: "MISSING_ASSIGNED_REGISTER_NUMBER",
                    groupId: group.groupId,
                    message:
                        "Assigned student has no register number."
                });

                continue;
            }

            const registerNumber = normalize(
                student.registerNumber
            );

            if (assignedStudentMap.has(registerNumber)) {

                errors.push({
                    type: "DUPLICATE_SEAT_ASSIGNMENT",
                    registerNumber,
                    message:
                        "Student is assigned to multiple seat groups."
                });

                continue;
            }

            assignedStudentMap.set(registerNumber, {
                student,
                groupId: group.groupId,
                groupName: group.groupName,
                seat: group.seat
            });

        }

    }

    // ======================================
    // 4. VERIFY OFFICIAL STUDENT DETAILS
    // ======================================

    for (const [registerNumber, assignment] of assignedStudentMap) {

        const officialStudent =
            examStudentMap.get(registerNumber);

        if (!officialStudent) {

            errors.push({
                type: "UNKNOWN_ASSIGNED_STUDENT",
                registerNumber,
                message:
                    "Assigned student is not part of this examination."
            });

            continue;
        }

        const assignedStudent = assignment.student;

        // PAPER CODE VERIFICATION

        if (
            normalize(assignedStudent.paperCode) !==
            normalize(officialStudent.paperCode)
        ) {

            errors.push({
                type: "PAPER_CODE_MISMATCH",
                registerNumber,

                officialPaperCode:
                    officialStudent.paperCode,

                assignedPaperCode:
                    assignedStudent.paperCode,

                message:
                    "Assigned paper code does not match the official examination record."
            });

        }

        // STUDENT TYPE VERIFICATION

        if (
            normalize(assignedStudent.studentType) !==
            normalize(officialStudent.studentType)
        ) {

            errors.push({
                type: "STUDENT_TYPE_MISMATCH",
                registerNumber,

                officialStudentType:
                    officialStudent.studentType,

                assignedStudentType:
                    assignedStudent.studentType,

                message:
                    "Assigned student type does not match the official examination record."
            });

        }

    }

    // ======================================
    // 5. FIND UNASSIGNED STUDENTS
    // ======================================

    const unassignedStudents = [];

    for (const [registerNumber, student] of examStudentMap) {

        if (!assignedStudentMap.has(registerNumber)) {

            unassignedStudents.push({

                registerNumber: student.registerNumber,

                name: student.name,

                department: student.department,

                studentType: student.studentType,

                paperCode: student.paperCode

            });

        }

    }

    // ======================================
    // 6. VERIFY COUNTS
    // ======================================

    const totalExamStudents = examStudentMap.size;

    const totalAssignedStudents =
        assignedStudentMap.size;

    const totalUnassignedStudents =
        unassignedStudents.length;

    // ======================================
    // 7. FINAL VERIFICATION
    // ======================================

    const success =
        errors.length === 0 &&
        totalUnassignedStudents === 0 &&
        totalAssignedStudents === totalExamStudents;

    return {

        success,

        message: success
            ? "All examination participants and their details are verified."
            : "Participant verification failed. Seating generation is blocked.",

        summary: {

            totalExamStudents,

            totalAssignedStudents,

            totalUnassignedStudents,

            totalGroups: groupingResult.groups.length,

            totalErrors: errors.length

        },

        unassignedStudents,

        errors

    };

};

module.exports = verifySeatGroupAssignments;