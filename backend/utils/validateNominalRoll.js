const validateNominalRoll = (nominalRoll) => {
    const issues = [];

    if (!nominalRoll || typeof nominalRoll !== "object") {
        throw new Error("Invalid nominal roll data.");
    }

    const { metadata, students } = nominalRoll;

    // 1. Validate examination metadata
    if (!metadata) {
        issues.push({
            type: "METADATA_ERROR",
            message: "Examination metadata is missing."
        });
    } else {
        if (!metadata.examination) {
            issues.push({
                type: "METADATA_ERROR",
                message: "Examination name is missing."
            });
        }

        if (!metadata.semester) {
            issues.push({
                type: "METADATA_ERROR",
                message: "Semester information is missing."
            });
        }

        if (!metadata.admissionBatch) {
            issues.push({
                type: "METADATA_ERROR",
                message: "Admission batch is missing."
            });
        }

        if (!metadata.programme) {
            issues.push({
                type: "METADATA_ERROR",
                message: "Programme name is missing."
            });
        }
    }

    // 2. Validate student collection
    if (!Array.isArray(students) || students.length === 0) {
        issues.push({
            type: "STUDENT_ERROR",
            message: "No students were detected in the nominal roll."
        });

        return {
            isValid: false,
            totalStudents: 0,
            validStudents: 0,
            flaggedStudents: 0,
            students: [],
            issues
        };
    }

    const registerNumbers = new Map();

    const validatedStudents = students.map((student, index) => {
        const studentIssues = [];

        const registerNumber = String(
            student.registerNumber || ""
        ).trim().toUpperCase();

        const name = String(student.name || "").trim();

        // 3. Check missing register number
        if (!registerNumber) {
            studentIssues.push("Register number is missing.");
        } else {
            // 4. Check duplicate register numbers
            if (registerNumbers.has(registerNumber)) {
                studentIssues.push(
                    `Duplicate register number. Also found at student ${registerNumbers.get(registerNumber)}.`
                );
            } else {
                registerNumbers.set(registerNumber, index + 1);
            }
        }

        // 5. Check missing student name
        if (!name) {
            studentIssues.push("Student name is missing.");
        }

        // 6. Check paper records
        if (!Array.isArray(student.papers) || student.papers.length === 0) {
            studentIssues.push("No supplementary papers detected.");
        } else {
            const paperCodes = new Set();

            student.papers.forEach((paper) => {
                const paperCode = String(
                    paper.paperCode || ""
                ).trim().toUpperCase();

                const paperName = String(
                    paper.paperName || ""
                ).trim();

                if (!paperCode) {
                    studentIssues.push("A paper code is missing.");
                } else if (paperCodes.has(paperCode)) {
                    studentIssues.push(
                        `Duplicate paper code: ${paperCode}`
                    );
                } else {
                    paperCodes.add(paperCode);
                }

                if (!paperName) {
                    studentIssues.push(
                        `Paper name is missing for code ${paperCode || "(unknown)"}.`
                    );
                }
            });
        }

        return {
            ...student,
            needsReview: studentIssues.length > 0,
            reviewReasons: studentIssues
        };
    });

    // 7. Calculate validation summary
    const flaggedStudents = validatedStudents.filter(
        student => student.needsReview
    ).length;

    const validStudents = validatedStudents.length - flaggedStudents;

    return {
        isValid: issues.length === 0 && flaggedStudents === 0,
        totalStudents: validatedStudents.length,
        validStudents,
        flaggedStudents,
        students: validatedStudents,
        issues
    };
};

module.exports = validateNominalRoll;