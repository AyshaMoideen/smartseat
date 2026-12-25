const mongoose = require("mongoose");
const Batch = require("../models/Batch");
const Student = require("../models/Student");
const Exam = require("../models/Exam");
const RoomAllocationPlan = require("../models/RoomAllocationPlan");
const Seating = require("../models/Seating");

const addBatch = async (req, res) => {
    try {
        const { batchName, prefix, startYear, endYear, currentSemester, isActive } = req.body;
        if (!batchName || !prefix || !startYear || !endYear || !currentSemester) {
            return res.status(400).json({ success: false, message: "Please provide all required fields." });
        }
        const normalizedName = String(batchName).trim();
        const normalizedPrefix = String(prefix).trim().toUpperCase();
        const exists = await Batch.findOne({ $or: [{ batchName: normalizedName }, { prefix: normalizedPrefix }] });
        if (exists) return res.status(400).json({ success: false, message: "Batch name or prefix already exists." });
        const batch = await Batch.create({ batchName: normalizedName, prefix: normalizedPrefix, startYear, endYear, currentSemester, isActive: isActive !== undefined ? isActive : true, isArchived: false });
        return res.status(201).json({ success: true, message: "Batch added successfully.", batch });
    } catch (error) {
        console.error("Add batch error:", error);
        return res.status(500).json({ success: false, message: error.message });
    }
};

// Archived batches are opt-in so existing exam/student dropdowns never receive them.
const getBatches = async (req, res) => {
    try {
        const filter = req.query.archivedOnly === "true"
            ? { isArchived: true }
            : req.query.includeArchived === "true"
                ? {}
                : { isArchived: { $ne: true } };
        const batches = await Batch.find(filter).sort({ startYear: 1, batchName: 1 });
        return res.status(200).json({ success: true, count: batches.length, batches });
    } catch (error) {
        console.error("Get batches error:", error);
        return res.status(500).json({ success: false, message: error.message });
    }
};

const updateBatch = async (req, res) => {
    try {
        const batch = await Batch.findById(req.params.id);
        if (!batch) return res.status(404).json({ success: false, message: "Batch not found." });
        if (batch.isArchived) return res.status(409).json({ success: false, message: "Restore this batch before editing it." });
        const allowed = ["batchName", "prefix", "startYear", "endYear", "currentSemester", "isActive"];
        const updates = {};
        for (const key of allowed) if (req.body[key] !== undefined) updates[key] = req.body[key];
        if (updates.prefix) updates.prefix = String(updates.prefix).trim().toUpperCase();
        if (updates.batchName) updates.batchName = String(updates.batchName).trim();
        const updatedBatch = await Batch.findByIdAndUpdate(req.params.id, { $set: updates }, { new: true, runValidators: true });
        return res.status(200).json({ success: true, message: "Batch updated successfully.", batch: updatedBatch });
    } catch (error) {
        console.error("Update batch error:", error);
        return res.status(500).json({ success: false, message: error.message });
    }
};

const archiveBatch = async (req, res) => {
    try {
        const batch = await Batch.findById(req.params.id);
        if (!batch) return res.status(404).json({ success: false, message: "Batch not found." });
        if (batch.isArchived) return res.status(409).json({ success: false, message: "Batch is already archived." });
        batch.isArchived = true;
        batch.isActive = false;
        batch.archivedAt = new Date();
        batch.archivedBy = req.teacher?.id || req.teacher?._id || null;
        await batch.save();
        return res.status(200).json({ success: true, message: "Batch archived. Students and examination history have been preserved.", batch });
    } catch (error) {
        console.error("Archive batch error:", error);
        return res.status(500).json({ success: false, message: error.message });
    }
};

const restoreBatch = async (req, res) => {
    try {
        const batch = await Batch.findById(req.params.id);
        if (!batch) return res.status(404).json({ success: false, message: "Batch not found." });
        if (!batch.isArchived) return res.status(409).json({ success: false, message: "Batch is not archived." });
        batch.isArchived = false;
        batch.isActive = true;
        batch.archivedAt = null;
        batch.archivedBy = null;
        await batch.save();
        return res.status(200).json({ success: true, message: "Batch restored successfully.", batch });
    } catch (error) {
        console.error("Restore batch error:", error);
        return res.status(500).json({ success: false, message: error.message });
    }
};

// Hard delete is reserved for incorrectly uploaded batches. Exam and room-plan
// references are detached only after their human-readable batch snapshots exist.
// The transaction ensures a partial cleanup cannot leave half-deleted data.
const deleteBatch = async (req, res) => {
    const { id } = req.params;
    const confirmBatchName = String(req.body?.confirmBatchName || "").trim();
    if (!mongoose.isValidObjectId(id)) return res.status(400).json({ success: false, message: "Invalid batch ID." });
    const session = await mongoose.startSession();
    try {
        let result;
        await session.withTransaction(async () => {
            const batch = await Batch.findById(id).session(session);
            if (!batch) {
                const error = new Error("Batch not found."); error.status = 404; throw error;
            }
            if (confirmBatchName !== batch.batchName) {
                const error = new Error("Batch name confirmation does not match. No data was changed."); error.status = 400; throw error;
            }

            const batchId = batch._id;
            const batchName = batch.batchName;

            // Snapshot the batch label into saved seating allocations before
            // removing the live Student documents. Seating remains readable
            // even after the batch and its active students are deleted.
            const batchStudents = await Student.find({ batch: batchId }, "registerNumber").session(session);
            const registerNumbers = batchStudents.map(student => student.registerNumber);
            if (registerNumbers.length) {
                const seatingDocs = await Seating.find({ "allocations.registerNumber": { $in: registerNumbers } }).session(session);
                const registerSet = new Set(registerNumbers.map(value => String(value).trim().toUpperCase()));
                for (const seatingDoc of seatingDocs) {
                    let changed = false;
                    for (const allocation of seatingDoc.allocations || []) {
                        if (registerSet.has(String(allocation.registerNumber || "").trim().toUpperCase()) && !allocation.batchName) {
                            allocation.batchName = batchName;
                            changed = true;
                        }
                    }
                    if (changed) await seatingDoc.save({ session });
                }
            }

            // Keep exam records intact; detach the live Batch reference while
            // retaining the batchName snapshot in both embedded exam arrays.
            const exams = await Exam.find({
                $or: [
                    { "participatingSemesters.batch": batchId },
                    { "subjects.batch": batchId }
                ]
            }).session(session);
            for (const exam of exams) {
                for (const item of exam.participatingSemesters || []) {
                    if (item.batch && item.batch.equals(batchId)) {
                        item.batchName = item.batchName || batchName;
                        item.batch = null;
                    }
                }
                for (const subject of exam.subjects || []) {
                    if (subject.batch && subject.batch.equals(batchId)) {
                        subject.batchName = subject.batchName || batchName;
                        subject.batch = null;
                    }
                }
                await exam.save({ session });
            }

            // Preserve the batch label in any ungenerated room plan, but remove
            // the reference that would otherwise point to a deleted document.
            const plans = await RoomAllocationPlan.find({ "rooms.departmentSelections.batchId": batchId }).session(session);
            for (const plan of plans) {
                for (const room of plan.rooms || []) {
                    for (const selection of room.departmentSelections || []) {
                        if (selection.batchId && selection.batchId.equals(batchId)) {
                            selection.batchName = selection.batchName || batchName;
                            selection.batchId = null;
                        }
                    }
                }
                await plan.save({ session });
            }

            const studentResult = await Student.deleteMany({ batch: batchId }, { session });
            await Batch.deleteOne({ _id: batchId }, { session });
            result = { batchName, deletedStudents: studentResult.deletedCount || 0, detachedExams: exams.length, updatedRoomPlans: plans.length };
        });
        return res.status(200).json({ success: true, message: "Incorrect batch and its active student records were deleted. Examination snapshots and nominal-roll records were preserved.", ...result });
    } catch (error) {
        console.error("Delete batch transaction error:", error);
        const status = error.status || 500;
        const replicaSetHint = error.message && /transaction numbers are only allowed|replica set|mongos/i.test(error.message)
            ? " Safe batch deletion requires MongoDB transactions (replica set or MongoDB Atlas). No partial deletion was committed."
            : "";
        return res.status(status).json({ success: false, message: `${error.message}${replicaSetHint}` });
    } finally {
        await session.endSession();
    }
};

/* ======================================
   MOVE BATCH TO NEXT SEMESTER
====================================== */

const moveBatchToNextSemester = async (req, res) => {

    try {

        const batch = await Batch.findById(req.params.id);

        if (!batch) {

            return res.status(404).json({
                message: "Batch not found"
            });

        }

        if (batch.isArchived) {
            return res.status(409).json({ message: "Restore the batch before moving it to the next semester." });
        }

        /* ----------------------------------
           CHECK FINAL SEMESTER
        ---------------------------------- */

        if (batch.currentSemester >= 6) {

            return res.status(400).json({
                message:
                    "This batch has already completed Semester 6."
            });

        }


        const oldSemester =
            batch.currentSemester;

        const newSemester =
            oldSemester + 1;


        /* ----------------------------------
           UPDATE BATCH
        ---------------------------------- */

        batch.currentSemester =
            newSemester;

        await batch.save();


        /* ----------------------------------
           UPDATE STUDENTS
        ---------------------------------- */

        const Student =
            require("../models/Student");

        const studentResult =
            await Student.updateMany(
                {
                    batch: batch._id,
                    semester: oldSemester
                },
                {
                    $set: {
                        semester: newSemester
                    }
                }
            );


        return res.status(200).json({

            message:
                `Batch moved from Semester ${oldSemester} to Semester ${newSemester}.`,

            batch,

            studentsUpdated:
                studentResult.modifiedCount

        });

    } catch (error) {

        console.error(
            "Move batch semester error:",
            error
        );

        return res.status(500).json({
            message:
                "Failed to move batch to next semester.",
            error: error.message
        });

    }

};


module.exports = { addBatch, getBatches, updateBatch, archiveBatch, restoreBatch, deleteBatch, moveBatchToNextSemester };
