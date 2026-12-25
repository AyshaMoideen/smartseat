const mongoose = require("mongoose");

// Individual supplementary paper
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
        }
    },
    {
        _id: false
    }
);

// Supplementary student
const supplementaryStudentSchema = new mongoose.Schema(
    {
        // Parent nominal roll document
        nominalRollId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "SupplementaryNominalRoll",
            required: true,
            index: true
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

        // Academic information stored as snapshots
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
            trim: true,
            uppercase: true
        },

        admissionBatch: {
            type: String,
            required: true,
            trim: true
        },

        // A student can have multiple supplementary papers
        papers: {
            type: [supplementaryPaperSchema],
            required: true,
            validate: {
                validator: function (papers) {
                    return papers.length > 0;
                },
                message: "A supplementary student must have at least one paper."
            }
        },

        isActive: {
            type: Boolean,
            default: true,
            index: true
        }
    },
    {
        timestamps: true
    }
);

// Prevent duplicate register numbers within the same nominal roll
supplementaryStudentSchema.index(
    {
        nominalRollId: 1,
        registerNumber: 1
    },
    {
        unique: true
    }
);

module.exports = mongoose.model(
    "SupplementaryStudent",
    supplementaryStudentSchema
);