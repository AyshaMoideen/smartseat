const mongoose = require("mongoose");

const roomDepartmentSelectionSchema = new mongoose.Schema(
    {
        department: {
            type: String,
            required: true,
            trim: true,
            uppercase: true
        },

        // Optional because Internal exams may combine multiple batches,
        // while Semester exams have exactly one regular batch.
        batchId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Batch",
            default: null
        },

        batchName: {
            type: String,
            default: ""
        },

        // Null means the engine calculates the count from remaining capacity.
        requestedCount: {
            type: Number,
            min: 0,
            default: null
        }
    },
    { _id: false }
);

const roomPlanSchema = new mongoose.Schema(
    {
        roomId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Room",
            required: true
        },

        roomNumber: {
            type: String,
            required: true,
            trim: true
        },

        order: {
            type: Number,
            required: true,
            min: 1
        },

        departmentSelections: {
            type: [roomDepartmentSelectionSchema],
            validate: {
                validator: value => Array.isArray(value) && value.length > 0,
                message: "Select at least one department for each configured room."
            }
        }
    },
    { _id: false }
);

const roomAllocationPlanSchema = new mongoose.Schema(
    {
        examId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Exam",
            required: true,
            unique: true
        },

        examType: {
            type: String,
            enum: ["Internal", "Semester"],
            required: true
        },

        rooms: {
            type: [roomPlanSchema],
            default: []
        },

        status: {
            type: String,
            enum: ["Draft", "Confirmed", "Generated"],
            default: "Draft"
        },

        updatedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Teacher",
            default: null
        }
    },
    { timestamps: true }
);

module.exports = mongoose.model(
    "RoomAllocationPlan",
    roomAllocationPlanSchema
);
