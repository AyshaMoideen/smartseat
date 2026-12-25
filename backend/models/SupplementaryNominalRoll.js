const mongoose = require("mongoose");

const supplementaryNominalRollSchema = new mongoose.Schema(
    {
        // Examination information extracted from the PDF
        examination: {
            type: String,
            required: true,
            trim: true
        },

        semester: {
            type: String,
            required: true,
            trim: true,
            uppercase: true
        },

        admissionBatch: {
            type: String,
            required: true,
            trim: true
        },

        programme: {
            type: String,
            required: true,
            trim: true
        },

        // Department mapping can be confirmed by Admin
        department: {
            type: String,
            trim: true,
            uppercase: true,
            default: null
        },

        // Original uploaded PDF information
        sourceFile: {
            originalName: {
                type: String,
                required: true
            },

            mimeType: {
                type: String,
                default: "application/pdf"
            },

            storageKey: {
                type: String,
                required: true
            }
        },

        // Extracted student records awaiting Admin confirmation
extractedStudents: [
    {
        slNo: {
            type: Number
        },

        registerNumber: {
            type: String,
            trim: true,
            uppercase: true
        },

        name: {
            type: String,
            trim: true
        },

        papers: [
            {
                paperCode: {
                    type: String,
                    trim: true,
                    uppercase: true
                },

                paperName: {
                    type: String,
                    trim: true
                }
            }
        ],

        needsReview: {
            type: Boolean,
            default: false
        },

        reviewReasons: {
            type: [String],
            default: []
        }
    }
],

// Import workflow
status: {
    type: String,
    enum: ["Draft", "Reviewed", "Confirmed", "Archived"],
    default: "Draft"
},
        totalStudents: {
            type: Number,
            default: 0,
            min: 0
        },

        validStudents: {
            type: Number,
            default: 0,
            min: 0
        },

        flaggedStudents: {
            type: Number,
            default: 0,
            min: 0
        },

        uploadedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Teacher",
            required: true
        },

        confirmedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Teacher",
            default: null
        },

        confirmedAt: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
);

supplementaryNominalRollSchema.index({
    examination: 1,
    semester: 1,
    admissionBatch: 1,
    programme: 1
});

module.exports = mongoose.model(
    "SupplementaryNominalRoll",
    supplementaryNominalRollSchema
);