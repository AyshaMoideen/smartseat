const Exam = require("../models/Exam");
const Batch = require("../models/Batch");
const SupplementaryStudent = require("../models/SupplementaryStudent");

// ==========================================
// VALIDATE PARTICIPATING SEMESTERS
// ==========================================

function validateParticipatingSemesters(data) {

    if (
        !Array.isArray(data) ||
        data.length === 0
    ) {
        return {
            valid: false,
            message:
                "Please select at least one batch and semester."
        };
    }

    const combinations = new Set();

    for (const item of data) {

        if (!item.batch) {
            return {
                valid: false,
                message:
                    "Every participating semester must have a batch."
            };
        }

        const semester = Number(item.semester);

        if (
            !Number.isInteger(semester) ||
            semester < 1 ||
            semester > 6
        ) {
            return {
                valid: false,
                message:
                    "Semester must be between 1 and 6."
            };
        }

        const key =
            `${item.batch}_${semester}`;

        if (combinations.has(key)) {
            return {
                valid: false,
                message:
                    "The same batch and semester has been added more than once."
            };
        }

        combinations.add(key);
    }

    return {
        valid: true
    };
}


// ==========================================
// VALIDATE SUBJECTS
// ==========================================

function validateSubjects(subjects, participatingSemesters) {

    if (
        !Array.isArray(subjects) ||
        subjects.length === 0
    ) {
        return {
            valid: false,
            message:
                "Please add at least one examination subject."
        };
    }

    const validCombinations =
        new Set(
            participatingSemesters.map(item =>
                `${item.batch}_${Number(item.semester)}`
            )
        );

    const subjectKeys = new Set();

    for (const subject of subjects) {

        const batch =
            String(subject.batch || "").trim();

        const semester =
            Number(subject.semester);

        const department =
            String(subject.department || "")
                .trim()
                .toUpperCase();

        const subjectName =
            String(subject.subjectName || "")
                .trim();

        const subjectCode =
            String(subject.subjectCode || "")
                .trim()
                .toUpperCase();


        if (!batch) {
            return {
                valid: false,
                message:
                    "Every subject must have a batch."
            };
        }


        if (
            !Number.isInteger(semester) ||
            semester < 1 ||
            semester > 6
        ) {
            return {
                valid: false,
                message:
                    "Every subject must have a valid semester."
            };
        }


        if (!department) {
            return {
                valid: false,
                message:
                    "Every subject must have a department."
            };
        }


        if (!subjectName) {
            return {
                valid: false,
                message:
                    `Please enter the subject name for ${department}.`
            };
        }


        // ----------------------------------
        // Subject must belong to a selected
        // batch + semester combination
        // ----------------------------------

        const combination =
            `${batch}_${semester}`;

        if (
            !validCombinations.has(combination)
        ) {
            return {
                valid: false,
                message:
                    `${department} Semester ${semester} subject belongs to a batch/semester that was not selected.`
            };
        }


        // ----------------------------------
        // Prevent duplicate subject entry
        // for same batch + semester +
        // department
        // ----------------------------------

        const subjectKey =
            `${batch}_${semester}_${department}`;

        if (
            subjectKeys.has(subjectKey)
        ) {
            return {
                valid: false,
                message:
                    `${department} already has a subject for this batch and semester.`
            };
        }

        subjectKeys.add(subjectKey);


        subject.batch = batch;
        subject.semester = semester;
        subject.department = department;
        subject.subjectCode = subjectCode;
        subject.subjectName = subjectName;
    }


    return {
        valid: true
    };
}

// ==========================================
// VALIDATE SUPPLEMENTARY PAPERS
// ==========================================

function normalizeSupplementaryPaperCode(code) {
    return String(code || "")
        .trim()
        .toUpperCase()
        .replace(/^\d+\./, "")
        .replace(/\s+/g, "");
}

function normalizeSemester(value) {
    const semesterMap = {
        I: 1,
        II: 2,
        III: 3,
        IV: 4,
        V: 5,
        VI: 6
    };

    const normalized = String(value).trim().toUpperCase();

    if (semesterMap[normalized]) {
        return semesterMap[normalized];
    }

    const number = Number(normalized);

    return Number.isInteger(number) && number >= 1 && number <= 6
        ? number
        : null;
}

async function validateSupplementaryPapers(papers) {
    if (papers === undefined) {
        return {
            valid: true,
            papers: []
        };
    }

    if (!Array.isArray(papers)) {
        return {
            valid: false,
            message: "Supplementary papers must be an array."
        };
    }

    const cleanedPapers = [];
    const seenCodes = new Set();

    for (const paper of papers) {
        const paperCode = String(paper.paperCode || "")
            .trim()
            .toUpperCase();

        const paperName = String(paper.paperName || "").trim();
        const department = String(paper.department || "")
            .trim()
            .toUpperCase();

        const semester = Number(paper.semester);

        if (!paperCode || !paperName || !department) {
            return {
                valid: false,
                message: "Every supplementary paper needs a code, name and department."
            };
        }

        if (!Number.isInteger(semester) || semester < 1 || semester > 6) {
            return {
                valid: false,
                message: `Invalid semester for supplementary paper ${paperCode}.`
            };
        }

        if (seenCodes.has(paperCode)) {
            return {
                valid: false,
                message: `Duplicate supplementary paper code: ${paperCode}.`
            };
        }

        seenCodes.add(paperCode);

const matchingStudents = await SupplementaryStudent.find({
    isActive: true,
    department
})
.populate({
    path: "nominalRollId",
    match: { status: "Confirmed" },
    select: "status"
})
.select("_id nominalRollId semester papers");

const eligibleStudents = matchingStudents.filter(student =>
    student.nominalRollId &&
    normalizeSemester(student.semester) === semester &&
    student.papers.some(studentPaper =>
        normalizeSupplementaryPaperCode(studentPaper.paperCode) ===
        normalizeSupplementaryPaperCode(paperCode)
    )
);
if (eligibleStudents.length === 0) {
    return {
        valid: false,
        message: `No confirmed supplementary students found for paper ${paperCode}, department ${department}, semester ${semester}.`
    };
}
        cleanedPapers.push({
            paperCode,
            paperName,
            department,
            semester
        });
    }

    return {
        valid: true,
        papers: cleanedPapers
    };
}

// ==========================================
// GET ELIGIBLE SUPPLEMENTARY STUDENTS
// ==========================================

exports.getEligibleSupplementaryStudents = async (req, res) => {
    try {
        const exam = await Exam.findById(req.params.id);

if (!exam) {
    return res.status(404).json({
        success: false,
        message: "Examination not found."
    });
}

if (exam.examType !== "Semester") {
    return res.status(400).json({
        success: false,
        message: "Supplementary students are available only for Semester examinations."
    });
}

        const students = await getEligibleStudentsForExam(exam);

        return res.json({
            success: true,
            examId: exam._id,
            examName: exam.examName,
            count: students.length,
            students
        });

    } catch (error) {
        console.error("Get Eligible Supplementary Students Error:", error);

        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// ==========================================
// GET ELIGIBLE STUDENTS FOR AN EXAM
// ==========================================

async function getEligibleStudentsForExam(exam) {

    if (
        !exam.supplementaryPapers ||
        exam.supplementaryPapers.length === 0
    ) {
        return [];
    }

    const students = await SupplementaryStudent.find({
    isActive: true
})
.populate({
    path: "nominalRollId",
    match: { status: "Confirmed" },
    select: "status"
})
.select(
    "registerNumber name department programme semester admissionBatch papers nominalRollId"
);

const eligible = [];

for (const student of students) {

    if (!student.nominalRollId) continue;

    const matchingPapers = student.papers.filter(studentPaper => {

        return exam.supplementaryPapers.some(examPaper =>

            normalizeSupplementaryPaperCode(studentPaper.paperCode) ===
                normalizeSupplementaryPaperCode(examPaper.paperCode) &&

            student.department === examPaper.department &&

            normalizeSemester(student.semester) === examPaper.semester

        );

    });

    if (matchingPapers.length === 0) continue;

    eligible.push({

        supplementaryStudentId: student._id,
        registerNumber: student.registerNumber,
        name: student.name,
        department: student.department,
        programme: student.programme,
        semester: student.semester,
        admissionBatch: student.admissionBatch,

        eligiblePapers: matchingPapers.map(paper => ({
            paperCode: normalizeSupplementaryPaperCode(paper.paperCode),
            paperName: paper.paperName
        }))

    });
}

return eligible;
}

// ==========================================
// SELECT SUPPLEMENTARY PARTICIPANTS
// ==========================================

exports.selectSupplementaryParticipants = async (req, res) => {

    console.log("RECEIVED REQUEST BODY:", JSON.stringify(req.body, null, 2));

    try {

        const exam = await Exam.findById(req.params.id);

        if (!exam) {
            return res.status(404).json({
                success: false,
                message: "Examination not found."
            });
        }

        if (exam.examType !== "Semester") {
            return res.status(400).json({
                success: false,
                message: "Supplementary participants cannot be selected for Internal examinations."
            });
        }

        const { participants } = req.body;

        if (!Array.isArray(participants)) {
            return res.status(400).json({
                success: false,
                message: "Participants must be an array."
            });
        }

        // Get the currently eligible students.
        const eligibleStudents =
            await getEligibleStudentsForExam(exam);

        const eligibleMap = new Map(
            eligibleStudents.map(student => [
                student.supplementaryStudentId.toString(),
                student
            ])
        );

        const selectedStudents = [];
        const seenStudents = new Set();

        for (const participant of participants) {

            const studentId = String(
                participant.supplementaryStudentId || ""
            );

            const paperCode = normalizeSupplementaryPaperCode(
    participant.paperCode
);

            if (!studentId || !paperCode) {
                return res.status(400).json({
                    success: false,
                    message: "Every participant needs a student ID and paper code."
                });
            }

            // Prevent selecting the same student twice.
            if (seenStudents.has(studentId)) {
                return res.status(400).json({
                    success: false,
                    message: `Student ${studentId} has been selected more than once.`
                });
            }

            const eligibleStudent = eligibleMap.get(studentId);

            if (!eligibleStudent) {
                return res.status(400).json({
                    success: false,
                    message: "One or more selected students are not eligible."
                });
            }

            // Verify that the selected paper belongs to this student.
            const selectedPaper = eligibleStudent.eligiblePapers.find(
                paper => paper.paperCode === paperCode
            );

            if (!selectedPaper) {
                return res.status(400).json({
                    success: false,
                    message:
                        `${eligibleStudent.registerNumber} is not eligible for paper ${paperCode}.`
                });
            }

            seenStudents.add(studentId);

            selectedStudents.push({

                supplementaryStudentId:
                    eligibleStudent.supplementaryStudentId,

                registerNumber:
                    eligibleStudent.registerNumber,

                name:
                    eligibleStudent.name,

                department:
                    eligibleStudent.department,

                programme:
                    eligibleStudent.programme,

                semester:
                    eligibleStudent.semester,

                admissionBatch:
                    eligibleStudent.admissionBatch,

                paperCode:
                    selectedPaper.paperCode,

                paperName:
                    selectedPaper.paperName,

                selectedBy:
                    req.teacher.id,

                selectedAt:
                    new Date()

            });
        }

        exam.supplementaryParticipants = selectedStudents;

        await exam.save();

        return res.json({
            success: true,
            message: "Supplementary participants selected successfully.",
            summary: {
                examId: exam._id,
                totalSelected: selectedStudents.length,
                participants: selectedStudents
            }
        });

    } catch (error) {

        console.error(
            "Select Supplementary Participants Error:",
            error
        );

        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};
// ==========================================
// ADD EXAM
// ==========================================

exports.addExam = async (req, res) => {

    try {

        const {
    examName,
    examType,
    examDate,
    session,
    startTime,
    endTime,
    participatingSemesters,
    subjects,
    supplementaryPapers,
    duration,
    status
} = req.body;


        // ----------------------------------
        // Common Details
        // ----------------------------------

        if (!examName || !String(examName).trim()) {

            return res.status(400).json({
                success: false,
                message: "Exam name is required."
            });

        }


        if (!examDate) {

            return res.status(400).json({
                success: false,
                message: "Exam date is required."
            });

        }


        if (!session) {

            return res.status(400).json({
                success: false,
                message: "Session is required."
            });

        }


        if (!startTime) {

            return res.status(400).json({
                success: false,
                message: "Start time is required."
            });

        }


        if (!endTime) {

            return res.status(400).json({
                success: false,
                message: "End time is required."
            });

        }


        if (endTime <= startTime) {

            return res.status(400).json({
                success: false,
                message:
                    "End time must be after start time."
            });

        }

        if (!["Internal", "Semester"].includes(examType)) {
    return res.status(400).json({
        success: false,
        message: "Exam type must be Internal or Semester."
    });
}


// ----------------------------------
// Validate Regular Examination Data
// ----------------------------------

const cleanParticipatingSemesters = Array.isArray(participatingSemesters)
    ? participatingSemesters
    : [];

const cleanSubjects = Array.isArray(subjects)
    ? subjects
    : [];

const hasRegularData =
    cleanParticipatingSemesters.length > 0 ||
    cleanSubjects.length > 0;

const hasSupplementaryData =
    Array.isArray(supplementaryPapers) &&
    supplementaryPapers.length > 0;


// Internal examinations require regular examination data.
if (examType === "Internal" && !hasRegularData) {
    return res.status(400).json({
        success: false,
        message: "Internal examinations require regular subjects and participating batches."
    });
}

// Regular data must contain BOTH participating semesters and subjects.
if (
    hasRegularData &&
    (
        cleanParticipatingSemesters.length === 0 ||
        cleanSubjects.length === 0
    )
) {
    return res.status(400).json({
        success: false,
        message: "Please provide both participating batches/semesters and regular subjects."
    });
}

// Semester examinations must contain regular subjects, supplementary papers, or both.
if (
    examType === "Semester" &&
    !hasRegularData &&
    !hasSupplementaryData
) {
    return res.status(400).json({
        success: false,
        message: "A Semester examination must contain regular subjects or supplementary papers."
    });
}

// ----------------------------------
// Prepare regular examination data
// ----------------------------------

const safeParticipatingSemesters =
    Array.isArray(participatingSemesters)
        ? participatingSemesters
        : [];

const safeSubjects =
    Array.isArray(subjects)
        ? subjects
        : [];

const hasRegularParticipants =
    safeParticipatingSemesters.length > 0;

const hasRegularSubjects =
    safeSubjects.length > 0;

let batches = [];
let finalParticipatingSemesters = [];
let finalSubjects = [];
// ----------------------------------
// Validate Participating Semesters
// ----------------------------------

if (hasRegularData) {

    const semesterValidation =
        validateParticipatingSemesters(safeParticipatingSemesters);

    if (!semesterValidation.valid) {
        return res.status(400).json({
            success: false,
            message: semesterValidation.message
        });
    }

    // Verify Batch IDs
    const batchIds = safeParticipatingSemesters.map(item => item.batch);

    batches = await Batch.find({
        _id: { $in: batchIds }
    });

    if (batches.length !== batchIds.length) {
        return res.status(400).json({
            success: false,
            message: "One or more selected batches could not be found."
        });
    }

    // Validate Subjects
    const subjectValidation =
        validateSubjects(safeSubjects, safeParticipatingSemesters);

    if (!subjectValidation.valid) {
        return res.status(400).json({
            success: false,
            message: subjectValidation.message
        });
    }

    // Create clean participating data
    finalParticipatingSemesters =
        safeParticipatingSemesters.map(item => {

            const batch = batches.find(
                b => b._id.toString() === item.batch.toString()
            );

            return {
                batch: batch._id,
                batchName: batch.batchName,
                semester: Number(item.semester)
            };
        });

    // Create clean subject data
    finalSubjects = safeSubjects.map(subject => {

        const batch = batches.find(
            b => b._id.toString() === subject.batch.toString()
        );

        return {
            batch: batch._id,
            batchName: batch.batchName,
            semester: Number(subject.semester),
            department: String(subject.department).trim().toUpperCase(),
            subjectCode: String(subject.subjectCode || "").trim().toUpperCase(),
            subjectName: String(subject.subjectName).trim()
        };
    });
}


// ----------------------------------
// Validate Supplementary Papers
// ----------------------------------

if (
    examType === "Internal" &&
    Array.isArray(supplementaryPapers) &&
    supplementaryPapers.length > 0
) {
    return res.status(400).json({
        success: false,
        message: "Internal examinations cannot include supplementary papers."
    });
}

const supplementaryValidation =
    await validateSupplementaryPapers(
        examType === "Semester" ? supplementaryPapers : []
    );

if (!supplementaryValidation.valid) {
    return res.status(400).json({
        success: false,
        message: supplementaryValidation.message
    });
}

        // ----------------------------------
        // Create Examination
        // ----------------------------------

        const exam =
            await Exam.create({

                examName:
                    String(examName).trim(),

                examDate:
                    new Date(examDate),

                session,

                startTime,

                endTime,

                examType,

semester:
    finalParticipatingSemesters[0]?.semester ||
    supplementaryValidation.papers[0]?.semester ||
    null,

supplementaryPapers: supplementaryValidation.papers,

supplementaryParticipants: [],

                participatingSemesters:
                    finalParticipatingSemesters,

                subjects:
                    finalSubjects,

                duration:
                    duration || "1 Hour",

                status:
                    status !== undefined
                        ? Boolean(status)
                        : true

            });


        return res.status(201).json({

            success: true,

            message:
                "Examination created successfully.",

            exam

        });

    }

    catch (error) {

        console.error(
            "Add Exam Error:",
            error
        );

        return res.status(500).json({

            success: false,

            message:
                error.message

        });

    }

};


// ==========================================
// GET ALL EXAMS
// ==========================================

exports.getExams = async (req, res) => {

    try {

        const exams =
            await Exam.find()
                .populate(
                    "participatingSemesters.batch",
                    "batchName prefix currentSemester"
                )
                .populate(
                    "subjects.batch",
                    "batchName prefix"
                )
                .sort({
                    examDate: 1,
                    startTime: 1
                });


        return res.json({

            success: true,

            count:
                exams.length,

            exams

        });

    }

    catch (error) {

        console.error(
            "Get Exams Error:",
            error
        );

        return res.status(500).json({

            success: false,

            message:
                error.message

        });

    }

};


// ==========================================
// GET SINGLE EXAM
// ==========================================

exports.getExamById = async (req, res) => {

    try {

        const exam =
            await Exam.findById(
                req.params.id
            )
            .populate(
                "participatingSemesters.batch",
                "batchName prefix currentSemester"
            )
            .populate(
                "subjects.batch",
                "batchName prefix"
            );


        if (!exam) {

            return res.status(404).json({

                success: false,

                message:
                    "Examination not found."

            });

        }


        return res.json({

            success: true,

            exam

        });

    }

    catch (error) {

        console.error(
            "Get Exam Error:",
            error
        );

        return res.status(500).json({

            success: false,

            message:
                error.message

        });

    }

};


// ==========================================
// UPDATE EXAM
// ==========================================

exports.updateExam = async (req, res) => {
    try {
        const exam = await Exam.findById(req.params.id);

        if (!exam) {
            return res.status(404).json({
                success: false,
                message: "Examination not found."
            });
        }

        // ==================================
        // COMMON FIELDS
        // ==================================

        if (req.body.examName !== undefined) {
            const examName = String(req.body.examName).trim();

            if (!examName) {
                return res.status(400).json({
                    success: false,
                    message: "Exam name is required."
                });
            }

            exam.examName = examName;
        }

// ==================================
// EXAM TYPE VALIDATION
// ==================================

const newExamType =
    req.body.examType !== undefined
        ? req.body.examType
        : exam.examType;

if (!["Internal", "Semester"].includes(newExamType)) {
    return res.status(400).json({
        success: false,
        message: "Exam type must be Internal or Semester."
    });
}

// Prevent converting an exam with selected
// supplementary participants into Internal.

if (
    newExamType === "Internal" &&
    exam.supplementaryParticipants.length > 0
) {
    return res.status(400).json({
        success: false,
        message:
            "Cannot convert this examination to Internal while supplementary participants are selected. Remove those participants first."
    });
}

// Internal examinations cannot retain supplementary papers.

if (newExamType === "Internal") {
    exam.supplementaryPapers = [];
}

exam.examType = newExamType;

        if (req.body.examDate !== undefined) {
            const examDate = new Date(req.body.examDate);

            if (Number.isNaN(examDate.getTime())) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid examination date."
                });
            }

            exam.examDate = examDate;
        }

        if (req.body.session !== undefined) {
            if (!["Morning", "Afternoon"].includes(req.body.session)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid examination session."
                });
            }

            exam.session = req.body.session;
        }

        if (req.body.startTime !== undefined) {
            exam.startTime = req.body.startTime;
        }

        if (req.body.endTime !== undefined) {
            exam.endTime = req.body.endTime;
        }

        if (req.body.duration !== undefined) {
            exam.duration = req.body.duration;
        }

        if (req.body.status !== undefined) {
            exam.status = Boolean(req.body.status);
        }

        // ==================================
        // PARTICIPATING SEMESTERS
        // ==================================

        if (req.body.participatingSemesters !== undefined) {
            const semesterValidation =
                validateParticipatingSemesters(
                    req.body.participatingSemesters
                );

            if (!semesterValidation.valid) {
                return res.status(400).json({
                    success: false,
                    message: semesterValidation.message
                });
            }

            const batchIds = req.body.participatingSemesters.map(
                item => item.batch
            );

            const batches = await Batch.find({
                _id: { $in: batchIds }
            });

            if (batches.length !== new Set(
                batchIds.map(id => id.toString())
            ).size) {
                return res.status(400).json({
                    success: false,
                    message: "One or more selected batches could not be found."
                });
            }

            exam.participatingSemesters =
                req.body.participatingSemesters.map(item => {
                    const batch = batches.find(
                        b => b._id.toString() === item.batch.toString()
                    );

                    return {
                        batch: batch._id,
                        batchName: batch.batchName,
                        semester: Number(item.semester)
                    };
                });

            exam.semester = exam.participatingSemesters[0].semester;
        }

        // ==================================
        // SUBJECTS
        // ==================================
if (
    req.body.subjects !== undefined ||
    req.body.participatingSemesters !== undefined
) {
            const subjectsToValidate =
    req.body.subjects !== undefined
        ? req.body.subjects
        : exam.subjects;

const subjectValidation = validateSubjects(
    subjectsToValidate,
    exam.participatingSemesters
);

            if (!subjectValidation.valid) {
                return res.status(400).json({
                    success: false,
                    message: subjectValidation.message
                });
            }

            const batchIds = subjectsToValidate.map(
    item => item.batch.toString()
);

            const uniqueBatchIds = [...new Set(batchIds)];

            const batches = await Batch.find({
                _id: { $in: uniqueBatchIds }
            });

            if (batches.length !== uniqueBatchIds.length) {
                return res.status(400).json({
                    success: false,
                    message: "One or more subject batches could not be found."
                });
            }

            exam.subjects = subjectsToValidate.map(subject => {
                const batch = batches.find(
                    b => b._id.toString() === subject.batch.toString()
                );

                return {
                    batch: batch._id,
                    batchName: batch.batchName,
                    semester: Number(subject.semester),
                    department: String(subject.department)
                        .trim()
                        .toUpperCase(),
                    subjectCode: String(subject.subjectCode || "")
                        .trim()
                        .toUpperCase(),
                    subjectName: String(subject.subjectName).trim()
                };
            });
        }

        // ==================================
        // SUPPLEMENTARY PAPERS
        // ==================================

        if (req.body.supplementaryPapers !== undefined) {
            if (
    exam.examType === "Internal" &&
    req.body.supplementaryPapers.length > 0
) {
    return res.status(400).json({
        success: false,
        message: "Internal examinations cannot include supplementary papers."
    });
}
            const supplementaryValidation =
                await validateSupplementaryPapers(
                    req.body.supplementaryPapers
                );

            if (!supplementaryValidation.valid) {
                return res.status(400).json({
                    success: false,
                    message: supplementaryValidation.message
                });
            }

            const newPapers = supplementaryValidation.papers;

            // Protect already-selected participants.
            // They must not be silently removed by an edit.

            if (exam.supplementaryParticipants.length > 0) {
                const oldCodes = exam.supplementaryPapers
                    .map(p => p.paperCode)
                    .sort();

                const newCodes = newPapers
                    .map(p => p.paperCode)
                    .sort();

                if (JSON.stringify(oldCodes) !== JSON.stringify(newCodes)) {
                    return res.status(400).json({
                        success: false,
                        message:
                            "Supplementary participants are already selected. " +
                            "Deselect them before changing the supplementary papers."
                    });
                }
            }

            exam.supplementaryPapers = newPapers;
        }

        // ==================================
        // TIME VALIDATION
        // ==================================

        if (
            !exam.startTime ||
            !exam.endTime ||
            exam.endTime <= exam.startTime
        ) {
            return res.status(400).json({
                success: false,
                message: "End time must be after start time."
            });
        }

        // ==================================
        // SAVE
        // ==================================

        await exam.save();

        return res.json({
            success: true,
            message: "Examination updated successfully.",
            exam
        });

    } catch (error) {
        console.error("Update Exam Error:", error);

        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// ==========================================
// DELETE EXAM
// ==========================================

exports.deleteExam = async (req, res) => {

    try {

        const exam =
            await Exam.findById(
                req.params.id
            );


        if (!exam) {

            return res.status(404).json({

                success: false,

                message:
                    "Examination not found."

            });

        }


        await Exam.findByIdAndDelete(
            req.params.id
        );


        return res.json({

            success: true,

            message:
                "Examination deleted successfully."

        });

    }

    catch (error) {

        console.error(
            "Delete Exam Error:",
            error
        );

        return res.status(500).json({

            success: false,

            message:
                error.message

        });

    }

};