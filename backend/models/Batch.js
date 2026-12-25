const mongoose = require("mongoose");

const batchSchema = new mongoose.Schema(
    {
        batchName: {
            type: String,
            required: true,
            unique: true,
            trim: true
        },

        prefix: {
            type: String,
            required: true,
            unique: true,
            uppercase: true,
            trim: true
        },

        startYear: {
            type: Number,
            required: true
        },

        endYear: {
            type: Number,
            required: true
        },

        currentSemester: {
            type: Number,
            required: true,
            min: 1,
            max: 6
        },

        isActive: {
            type: Boolean,
            default: true
        },

        // SmartSeat 2.0: archival is separate from deletion.
        isArchived: {
            type: Boolean,
            default: false,
            index: true
        },

        archivedAt: {
            type: Date,
            default: null
        },

        archivedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Teacher",
            default: null
        }
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model("Batch", batchSchema);

