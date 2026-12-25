const Student = require("../models/Student");

// ==========================================
// NORMALIZE SEMESTER
// ==========================================

const normalizeSemester = (value) => {

    const semesters = {
        I: 1,
        II: 2,
        III: 3,
        IV: 4,
        V: 5,
        VI: 6
    };

    if (typeof value === "number") {
        return value;
    }

    const normalized = String(value || "")
        .trim()
        .toUpperCase();

    return semesters[normalized] || Number(normalized) || null;

};


// ==========================================
// NORMALIZE REGISTER NUMBER
// ==========================================

const normalizeRegisterNumber = (value) => {

    return String(value || "")
        .trim()
        .toUpperCase();

};


// ==========================================
// GET EXAM STUDENTS
// ==========================================

const getExamStudents = async (exam) => {

    if (!exam) {
        throw new Error("Exam information is required.");
    }

    if (!Array.isArray(exam.subjects)) {
        throw new Error("Exam subjects must be an array.");
    }

    const normalizedStudents = [];

    const seenStudents = new Map();

    const cohortSubjects = new Map();


    // ======================================
    // 1. VALIDATE AND GROUP SUBJECTS
    // ======================================

    for (const subject of exam.subjects) {

        if (
            !subject.batch ||
            !subject.department ||
            !subject.semester ||
            !subject.subjectCode ||
            !subject.subjectName
        ) {

            throw new Error(
                "An examination subject has missing required information."
            );

        }

        const batchId = String(subject.batch?._id || subject.batch);

        const semester = normalizeSemester(
            subject.semester
        );

        if (!semester) {

            throw new Error(
                `Invalid semester for subject ${subject.subjectCode}.`
            );

        }

        const department = String(
            subject.department
        ).trim().toUpperCase();

        const paperCode = String(
            subject.subjectCode
        ).trim().toUpperCase();

        const cohortKey = [
            batchId,
            semester,
            department
        ].join("_");

        if (!cohortSubjects.has(cohortKey)) {

            cohortSubjects.set(cohortKey, {
    batchId,
    semester,
    department,
    paperCode,
    paperName: subject.subjectName
});

        } else {

            const existing = cohortSubjects.get(cohortKey);

            if (existing.paperCode !== paperCode) {

                throw new Error(
                    `Multiple examination papers found for the same cohort: ${department}, Semester ${semester}. ` +
                    `Paper codes: ${existing.paperCode} and ${paperCode}. ` +
                    `Individual student-paper assignments must be defined before retrieval.`
                );

            }

        }

    }


    // ======================================
    // 2. RETRIEVE REGULAR STUDENTS
    // ======================================

    for (const subject of cohortSubjects.values()) {

        const students = await Student.find({

    batch: subject.batchId,

    semester: subject.semester,

    department: subject.department

})
            .populate("batch", "batchName")
            .lean();


        for (const student of students) {

            const registerNumber =
                normalizeRegisterNumber(
                    student.registerNumber
                );

            if (!registerNumber) {

                throw new Error(
                    "A regular examination student has no register number."
                );

            }

            if (seenStudents.has(registerNumber)) {

                throw new Error(
                    `Duplicate examination participant detected: ${registerNumber}`
                );

            }

            if (!subject.paperCode) {

                throw new Error(
                    `Missing paper code for student ${registerNumber}.`
                );

            }

const normalizedStudent = {
    registerNumber: student.registerNumber,
    name: student.name,
    department: student.department,
    semester: student.semester,
    studentType: "Regular",

    batchId: subject.batchId,

    batchName: student.batch?.batchName || "",

    paperCode: subject.paperCode,
    paperName: subject.paperName
};

            seenStudents.set(
                registerNumber,
                "Regular"
            );

            normalizedStudents.push(
                normalizedStudent
            );

        }

    }

// ======================================
// 3. RETRIEVE SELECTED SUPPLEMENTARY
// SEMESTER EXAMS ONLY
// ======================================

const supplementaryParticipants =
    exam.supplementaryParticipants || [];

// Internal exams must never contain supplementary participants.
if (
    exam.examType === "Internal" &&
    supplementaryParticipants.length > 0
) {
    throw new Error(
        "Internal examinations cannot include supplementary students."
    );
}

// Only Semester examinations can include selected supplementary students.
if (exam.examType === "Semester") {

    for (const participant of supplementaryParticipants) {

        const registerNumber =
            normalizeRegisterNumber(
                participant.registerNumber
            );

        if (!registerNumber) {
            throw new Error(
                "A supplementary examination participant has no register number."
            );
        }

        if (seenStudents.has(registerNumber)) {
            throw new Error(
                `Duplicate examination participant detected: ${registerNumber}`
            );
        }

        if (
            !participant.paperCode ||
            !participant.paperName
        ) {
            throw new Error(
                `Missing examination paper information for supplementary student ${registerNumber}.`
            );
        }

        const normalizedStudent = {

            registerNumber: participant.registerNumber,

            name: participant.name,

            department: participant.department,

            semester: normalizeSemester(
                participant.semester
            ),

            studentType: "Supplementary",

            batchName: participant.admissionBatch || "",

            paperCode: String(
                participant.paperCode
            ).trim().toUpperCase(),

            paperName: participant.paperName

        };

        seenStudents.set(
            registerNumber,
            "Supplementary"
        );

        normalizedStudents.push(normalizedStudent);

    }
}

    // ======================================
    // 4. SORT BY REGISTER NUMBER
    // ======================================

    normalizedStudents.sort((a, b) => {

        return a.registerNumber.localeCompare(
            b.registerNumber,
            undefined,
            { numeric: true }
        );

    });


    // ======================================
    // 5. RETURN NORMALIZED STUDENTS
    // ======================================

    return normalizedStudents;

};

module.exports = getExamStudents;