const mongoose = require("mongoose");

const seatingRevisionSchema = new mongoose.Schema(
    {
        seatingId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Seating",
            required: true,
            index: true
        },

        examId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Exam",
            required: true,
            index: true
        },

        version: {
            type: Number,
            required: true,
            min: 1
        },

        snapshot: {
            type: mongoose.Schema.Types.Mixed,
            required: true
        },

        reason: {
            type: String,
            trim: true,
            default: ""
        },

        savedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Teacher",
            default: null
        }
    },
    { timestamps: true }
);

seatingRevisionSchema.index(
    { examId: 1, version: 1 },
    { unique: true }
);

module.exports = mongoose.model(
    "SeatingRevision",
    seatingRevisionSchema
);
