const mongoose = require("mongoose");

// ==========================================
// EXAM SUBJECT SCHEMA — REGULAR STUDENTS
// ==========================================

const examSubjectSchema = new mongoose.Schema(
    {
        batch: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Batch",
            default: null
        },

        batchName: {
            type: String,
            trim: true,
            default: ""
        },

        semester: {
            type: Number,
            required: true,
            min: 1,
            max: 6
        },

        department: {
            type: String,
            required: true,
            trim: true,
            uppercase: true
        },

        subjectCode: {
            type: String,
            trim: true,
            uppercase: true,
            default: ""
        },

        subjectName: {
            type: String,
            required: true,
            trim: true
        }
    },
    {
        _id: false
    }
);


// ==========================================
// PARTICIPATING BATCH / SEMESTER
// ==========================================

const participatingSemesterSchema = new mongoose.Schema(
    {
        batch: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Batch",
            default: null
        },

        batchName: {
            type: String,
            required: true,
            trim: true
        },

        semester: {
            type: Number,
            required: true,
            min: 1,
            max: 6
        }
    },
    {
        _id: false
    }
);


// ==========================================
// SUPPLEMENTARY PAPER SCHEMA
// ==========================================

const supplementaryPaperSchema = new mongoose.Schema(
    {
        paperCode: {
            type: String,
            required: true,
            trim: true,
            uppercase: true
        },

        paperName: {
            type: String,
            required: true,
            trim: true
        },

        department: {
            type: String,
            required: true,
            trim: true,
            uppercase: true
        },

        semester: {
            type: Number,
            required: true,
            min: 1,
            max: 6
        }
    },
    {
        _id: false
    }
);


// ==========================================
// SUPPLEMENTARY STUDENT SNAPSHOT
// ==========================================

const supplementaryParticipantSchema = new mongoose.Schema(
    {
        supplementaryStudentId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "SupplementaryStudent",
            required: true
        },

        registerNumber: {
            type: String,
            required: true,
            trim: true,
            uppercase: true
        },

        name: {
            type: String,
            required: true,
            trim: true
        },

        department: {
            type: String,
            required: true,
            trim: true,
            uppercase: true
        },

        programme: {
            type: String,
            required: true,
            trim: true
        },

        semester: {
            type: String,
            required: true,
            trim: true
        },

        admissionBatch: {
            type: String,
            required: true,
            trim: true
        },

        paperCode: {
            type: String,
            required: true,
            trim: true,
            uppercase: true
        },

        paperName: {
            type: String,
            required: true,
            trim: true
        },

        selectedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Teacher",
            default: null
        },

        selectedAt: {
            type: Date,
            default: Date.now
        }
    },
    {
        _id: false
    }
);


// ==========================================
// EXAM SCHEMA
// ==========================================

const examSchema = new mongoose.Schema(
    {
        // ----------------------------------
        // COMMON EXAMINATION DETAILS
        // ----------------------------------

        examName: {
            type: String,
            required: true,
            trim: true
        },

        examType: {
            type: String,
            enum: ["Internal", "Semester"],
            default: null
        },

        semester: {
            type: Number,
            min: 1,
            max: 6
        },

        examDate: {
            type: Date,
            required: true
        },

        session: {
            type: String,
            enum: ["Morning", "Afternoon"],
            required: true
        },

        startTime: {
            type: String,
            required: true
        },

        endTime: {
            type: String,
            required: true
        },


        // ----------------------------------
        // REGULAR PARTICIPANTS
        // ----------------------------------

        participatingSemesters: {
    type: [participatingSemesterSchema],
    default: [],

    validate: {
        validator: function (value) {
            const hasSupplementary =
                this.examType === "Semester" &&
                Array.isArray(this.supplementaryPapers) &&
                this.supplementaryPapers.length > 0;

            return (
                (Array.isArray(value) && value.length > 0) ||
                (hasSupplementary && Array.isArray(value) && value.length === 0)
            );
        },

        message:
            "At least one batch and semester must participate unless this is a supplementary-only examination."
    }
},

        // ----------------------------------
        // REGULAR EXAMINATION SUBJECTS
        // ----------------------------------

        subjects: {
    type: [examSubjectSchema],
    default: [],

    validate: {
        validator: function (value) {
            const hasSupplementary =
                this.examType === "Semester" &&
                Array.isArray(this.supplementaryPapers) &&
                this.supplementaryPapers.length > 0;

            return (
                (Array.isArray(value) && value.length > 0) ||
                (hasSupplementary && Array.isArray(value) && value.length === 0)
            );
        },

        message:
            "At least one regular examination subject is required unless this is a supplementary-only examination."
    }
},


        // ----------------------------------
        // SUPPLEMENTARY PAPER SELECTION
        // ----------------------------------

        supplementaryPapers: {
            type: [supplementaryPaperSchema],
            default: []
        },


        // ----------------------------------
        // ADMIN-APPROVED SUPPLEMENTARY STUDENTS
        // ----------------------------------

        supplementaryParticipants: {
            type: [supplementaryParticipantSchema],
            default: []
        },


        // ----------------------------------
        // DURATION
        // ----------------------------------

        duration: {
            type: String,
            default: "1 Hour"
        },


        // ----------------------------------
        // STATUS
        // ----------------------------------

        status: {
            type: Boolean,
            default: true
        }
    },

    {
        timestamps: true
    }
);


// ==========================================
// EXPORT MODEL
// ==========================================

module.exports = mongoose.model("Exam", examSchema);
