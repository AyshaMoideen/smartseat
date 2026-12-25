const SeatingRevision = require("../models/SeatingRevision");
const mongoose = require("mongoose");
const Room = require("../models/Room");

const getExamStudents = require("../utils/getExamStudents");
const groupStudents = require("../utils/seating/groupStudents");

const verifySeatGroupAssignments = require(
    "../utils/seating/verifySeatGroupAssignments"
);

const allocateMultipleRooms = require(
    "../utils/seating/allocateMultipleRooms"
);
const Seating = require("../models/Seating");
const Exam = require("../models/Exam");

// ==========================================
// GENERATE SEATING PREVIEW
// NO DATABASE WRITES
// ==========================================

const generateSeating = async (req, res) => {

    try {

        const { examId, roomConfigurations } = req.body;

        // ==================================
        // 1. VALIDATE INPUT
        // ==================================

        if (!mongoose.isValidObjectId(examId)) {
            return res.status(400).json({
                success: false,
                message: "Valid examination ID is required."
            });
        }

        if (
            !Array.isArray(roomConfigurations) ||
            roomConfigurations.length === 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Configure at least one examination room."
            });
        }

        const normalizedRoomIds = roomConfigurations.map(
            config => String(config.roomId || "")
        );

        if (
            normalizedRoomIds.some(
                id => !mongoose.isValidObjectId(id)
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "One or more room IDs are invalid."
            });
        }

        if (
            new Set(normalizedRoomIds).size !==
            normalizedRoomIds.length
        ) {
            return res.status(400).json({
                success: false,
                message: "Duplicate room configurations are not allowed."
            });
        }


        // ==================================
        // 2. RETRIEVE EXAMINATION
        // ==================================

        const exam = await Exam.findById(examId);

        if (!exam) {
            return res.status(404).json({
                success: false,
                message: "Examination not found."
            });
        }


        // ==================================
        // 3. RETRIEVE OFFICIAL PARTICIPANTS
        // ==================================

        const examStudents = await getExamStudents(exam);

        if (examStudents.length === 0) {
            return res.status(400).json({
                success: false,
                message: "No examination participants found."
            });
        }


        // ==================================
        // 4. GROUP STUDENTS ROOM-WISE
        // ==================================

        const groupingResult = groupStudents(
            examStudents,
            roomConfigurations
        );


        // ==================================
        // 5. RETRIEVE SELECTED ACTIVE ROOMS
        // ==================================

        const foundRooms = await Room.find({
            _id: { $in: normalizedRoomIds },
            isActive: true
        }).lean();

        if (foundRooms.length !== normalizedRoomIds.length) {
            return res.status(400).json({
                success: false,
                message:
                    "One or more selected rooms do not exist or are inactive."
            });
        }

        // Preserve administrator's selected room order.
        const roomMap = new Map(
            foundRooms.map(room => [
                String(room._id),
                room
            ])
        );

        const selectedRooms = normalizedRoomIds.map(
            id => roomMap.get(id)
        );


        // ==================================
        // 6. VALIDATE PHYSICAL ROOM CAPACITY
        // ==================================

        for (const room of selectedRooms) {

            const rowsLeft = Number(room.rowsLeft);
            const rowsRight = Number(room.rowsRight);

            const studentsPerBench = Number(
                room.studentsPerBench
            );

            if (
                !Number.isInteger(rowsLeft) ||
                !Number.isInteger(rowsRight) ||
                rowsLeft < 0 ||
                rowsRight < 0 ||
                rowsLeft + rowsRight === 0 ||
                ![2, 3].includes(studentsPerBench)
            ) {
                return res.status(400).json({
                    success: false,
                    message:
                        `Invalid physical configuration for room ${room.roomNumber}.`
                });
            }

            const physicalCapacity =
                (rowsLeft + rowsRight) * studentsPerBench;

            if (
                physicalCapacity !== Number(room.maxCapacity)
            ) {
                return res.status(400).json({
                    success: false,
                    message:
                        `Configured capacity does not match physical capacity for room ${room.roomNumber}.`,
                    roomNumber: room.roomNumber,
                    physicalCapacity,
                    configuredCapacity: room.maxCapacity
                });
            }
        }


        // ==================================
        // 7. RUN ROOM-WISE ALLOCATION
        // ==================================

        const allocationResult = allocateMultipleRooms({

            roomConfigurations:
                groupingResult.roomConfigurations,

            rooms:
                selectedRooms

        });


        // ==================================
        // 8. VERIFY FINAL ALLOCATION
        // ==================================

        const normalizeRegister = value =>
            String(value || "").trim().toUpperCase();

        const allocatedRegisterNumbers = new Set(
            allocationResult.allocations.map(student =>
                normalizeRegister(student.registerNumber)
            )
        );

        const officialRegisterNumbers = new Set(
            examStudents.map(student =>
                normalizeRegister(student.registerNumber)
            )
        );

        const unknownAllocations = [
            ...allocatedRegisterNumbers
        ].filter(registerNumber =>
            !officialRegisterNumbers.has(registerNumber)
        );

        const missingAllocations = [
            ...officialRegisterNumbers
        ].filter(registerNumber =>
            !allocatedRegisterNumbers.has(registerNumber)
        );

        const finalSuccess =
            allocationResult.success &&
            allocatedRegisterNumbers.size === examStudents.length &&
            unknownAllocations.length === 0 &&
            missingAllocations.length === 0;

        if (!finalSuccess) {

            return res.status(422).json({

                success: false,

                message:
                    "Seating generation incomplete. Every official participant must be allocated exactly once.",

                summary: {
                    ...allocationResult.summary,
                    totalOfficialStudents: examStudents.length,
                    totalAllocatedOfficialStudents:
                        allocatedRegisterNumbers.size
                },

                unallocatedStudents:
                    allocationResult.unallocatedStudents,

                unknownAllocations,

                missingAllocations,

                studentsNotSelectedInAnyRoom:
                    groupingResult.unselectedStudents,

                roomReports:
                    allocationResult.roomReports

            });
        }


        // ==================================
        // 9. RETURN PREVIEW
        // ==================================

        return res.status(200).json({

            success: true,

            message:
                "Room-wise seating preview generated and verified successfully.",

            exam: {

                examId: exam._id,

                examName: exam.examName,

                examDate: exam.examDate,

                session: exam.session,

                examType: exam.examType

            },

            summary: allocationResult.summary,

            roomReports:
                allocationResult.roomReports,

            allocations:
                allocationResult.allocations,

            conflicts:
                allocationResult.conflicts,

            verification: {

                success: true,

                totalExamStudents:
                    examStudents.length,

                totalAllocatedStudents:
                    allocatedRegisterNumbers.size

            }

        });

    } catch (error) {

        console.error(
            "Seating generation error:",
            error
        );

        return res.status(500).json({

            success: false,

            message:
                "Failed to generate seating preview.",

            error:
                error.message

        });

    }

};

// ==========================================
// SAVE GENERATED SEATING WITH TRANSACTIONS
// VERSION HISTORY PRESERVED
// ==========================================

const saveSeating = async (req, res) => {
    let session;

    try {
        session = await mongoose.startSession();

        const { examId, seating, reason = "" } = req.body;
        // ==================================
        // 1. VALIDATE INPUT
        // ==================================

        if (!mongoose.isValidObjectId(examId)) {
            return res.status(400).json({
                success: false,
                message: "Valid examination ID is required."
            });
        }

        if (!Array.isArray(seating) || seating.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Seating allocation is empty."
            });
        }

        // ==================================
        // 2. RETRIEVE EXAMINATION
        // ==================================

        const exam = await Exam.findById(examId);

        if (!exam) {
            return res.status(404).json({
                success: false,
                message: "Examination not found."
            });
        }

        // ==================================
        // 3. RETRIEVE OFFICIAL PARTICIPANTS
        // ==================================

        const officialStudents = await getExamStudents(exam);

        const normalize = value =>
            String(value ?? "").trim().toUpperCase();

        const officialMap = new Map(
            officialStudents.map(student => [
                normalize(student.registerNumber),
                student
            ])
        );

        // ==================================
        // 4. VALIDATE ALLOCATIONS
        // ==================================

        const seenStudents = new Set();
        const seenSeats = new Set();
        const benchPaperCodes = new Map();

        const roomIds = [
            ...new Set(seating.map(student =>
                String(student.roomId || "")
            ))
        ];

        if (roomIds.some(id => !mongoose.isValidObjectId(id))) {
            return res.status(400).json({
                success: false,
                message: "One or more room IDs are invalid."
            });
        }

        const rooms = await Room.find({
            _id: { $in: roomIds },
            isActive: true
        }).lean();

        if (rooms.length !== roomIds.length) {
            return res.status(400).json({
                success: false,
                message: "One or more rooms do not exist or are inactive."
            });
        }

        const roomMap = new Map(
            rooms.map(room => [String(room._id), room])
        );

        const allocations = [];

        for (const student of seating) {
            const registerNumber = normalize(student.registerNumber);

            if (!registerNumber || !officialMap.has(registerNumber)) {
                return res.status(400).json({
                    success: false,
                    message: `Unknown examination participant: ${registerNumber}`
                });
            }

            if (seenStudents.has(registerNumber)) {
                return res.status(400).json({
                    success: false,
                    message: `Duplicate student allocation: ${registerNumber}`
                });
            }

            seenStudents.add(registerNumber);

            const officialStudent = officialMap.get(registerNumber);

            const roomId = String(student.roomId);
            const room = roomMap.get(roomId);

            const bench = Number(student.bench);
            const seat = String(student.seat || "").toUpperCase();
            const column = String(student.column || "").toUpperCase();

            if (
                !Number.isInteger(bench) ||
                bench < 1 ||
                !["A", "B"].includes(column) ||
                !["A", "B", "C"].includes(seat)
            ) {
                return res.status(400).json({
                    success: false,
                    message: `Invalid seat configuration for ${registerNumber}.`
                });
            }

            if (
                Number(room.studentsPerBench) === 2 &&
                seat === "C"
            ) {
                return res.status(400).json({
                    success: false,
                    message: `Seat C is not available in room ${room.roomNumber}.`
                });
            }

            const availableBenches =
                column === "A"
                    ? Number(room.rowsLeft)
                    : Number(room.rowsRight);

            if (bench > availableBenches) {
                return res.status(400).json({
                    success: false,
                    message: `Invalid bench number for ${registerNumber}.`
                });
            }

            if (student.roomNumber !== room.roomNumber) {
                return res.status(400).json({
                    success: false,
                    message: `Room number mismatch for ${registerNumber}.`
                });
            }

            // Physical seat uniqueness

            const seatKey = `${roomId}_${column}_${bench}_${seat}`;

            if (seenSeats.has(seatKey)) {
                return res.status(400).json({
                    success: false,
                    message: `Duplicate physical seat: ${seatKey}`
                });
            }

            seenSeats.add(seatKey);

            // Exact paper-code conflict prevention

            const benchKey = `${roomId}_${column}_${bench}`;
            const paperCode = normalize(officialStudent.paperCode);

            if (!benchPaperCodes.has(benchKey)) {
                benchPaperCodes.set(benchKey, new Set());
            }

            const papers = benchPaperCodes.get(benchKey);

            if (papers.has(paperCode)) {
                return res.status(400).json({
                    success: false,
                    message: `Paper-code conflict on bench ${bench} in ${room.roomNumber}.`
                });
            }

            papers.add(paperCode);

            // Use official student information

            allocations.push({
                registerNumber,
                name: officialStudent.name,
                department: officialStudent.department || "",
                semester: officialStudent.semester ?? null,
                studentType: officialStudent.studentType || "Regular",
                batchName: officialStudent.batchName || "",
                paperCode: officialStudent.paperCode || "",
                paperName: officialStudent.paperName || "",
                roomId,
                roomNumber: room.roomNumber,
                bench,
                column,
                seat
            });
        }

        // ==================================
        // 5. VERIFY EVERY OFFICIAL STUDENT
        // ==================================

        const missingStudents = officialStudents
            .filter(student =>
                !seenStudents.has(normalize(student.registerNumber))
            )
            .map(student => student.registerNumber);

        if (missingStudents.length > 0) {
            return res.status(422).json({
                success: false,
                message: "Cannot save incomplete seating.",
                missingStudents
            });
        }

        // ==================================
        // 6. TRANSACTION
        // ==================================

        let result;

        await session.withTransaction(async () => {

            const existing = await Seating.findOne({
                examId
            }).session(session);

            // ==================================
            // EXISTING DRAFT: CREATE NEW VERSION
            // ==================================

            if (existing) {

                if (existing.status !== "Draft") {
    const currentStatus = existing.status || "Legacy (missing status)";

    const error = new Error(
        `Cannot overwrite seating with status ${currentStatus}. Only Draft seating can be updated.`
    );

    error.statusCode = 409;
    throw error;
}

                const nextVersion = existing.version + 1;

                // Preserve previous version INSIDE transaction

                const revision = new SeatingRevision({
                    seatingId: existing._id,
                    examId: existing.examId,
                    version: existing.version,
                    snapshot: existing.toObject(),
                    reason: String(reason || "Seating updated"),
                    savedBy: req.teacher?._id || req.teacher?.id || null
                });

                await revision.save({ session });

                // Update current seating INSIDE SAME transaction

                const updated = await Seating.findOneAndUpdate(
                    {
                        _id: existing._id,
                        version: existing.version,
                        status: "Draft"
                    },
                    {
                        $set: {
                            examName: exam.examName,
                            examDate: exam.examDate,
                            session: exam.session,
                            startTime: exam.startTime,
                            endTime: exam.endTime,
                            examType: exam.examType,
                            allocations,
                            generatedAt: new Date(),
                            version: nextVersion
                        }
                    },
                    {
                        new: true,
                        runValidators: true,
                        session
                    }
                );

                if (!updated) {
                    const error = new Error(
                        "Seating was modified by another request. Please reload before saving."
                    );

                    error.statusCode = 409;
                    throw error;
                }

                result = {
                    statusCode: 200,
                    data: {
                        success: true,
                        message: "Seating updated successfully. Previous version preserved.",
                        seatingId: updated._id,
                        version: updated.version,
                        previousVersion: existing.version,
                        revisionId: revision._id,
                        allocationCount: updated.allocations.length
                    }
                };

            } else {

                // ==================================
                // FIRST SAVE: VERSION 1
                // ==================================

                const savedSeating = new Seating({
                    examId,
                    examName: exam.examName,
                    examDate: exam.examDate,
                    session: exam.session,
                    startTime: exam.startTime,
                    endTime: exam.endTime,
                    examType: exam.examType,
                    allocations,
                    generatedAt: new Date(),
                    status: "Draft",
                    version: 1
                });

                await savedSeating.save({ session });

                result = {
                    statusCode: 201,
                    data: {
                        success: true,
                        message: "Seating allocation saved successfully.",
                        seatingId: savedSeating._id,
                        version: savedSeating.version,
                        status: savedSeating.status,
                        allocationCount: savedSeating.allocations.length
                    }
                };
            }

        });

        // Transaction committed successfully

        return res.status(result.statusCode).json(result.data);

    } catch (error) {

        console.error("Save seating error:", error);

        if (error.statusCode) {
            return res.status(error.statusCode).json({
                success: false,
                message: error.message
            });
        }

        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "Seating already exists for this examination. Please reload and try again."
            });
        }

        return res.status(500).json({
            success: false,
            message: "Failed to save seating allocation.",
            error: error.message
        });

    }finally {
    if (session) {
        await session.endSession();
    }
}
}
// ==========================================
// FINALIZE SEATING
// ADMIN ONLY
// ==========================================

const finalizeSeating = async (req, res) => {
    try {
        const { examId } = req.params;

        // 1. Validate examination ID

        if (!mongoose.isValidObjectId(examId)) {
            return res.status(400).json({
                success: false,
                message: "Valid examination ID is required."
            });
        }

        // 2. Find examination

        const exam = await Exam.findById(examId);

        if (!exam) {
            return res.status(404).json({
                success: false,
                message: "Examination not found."
            });
        }

        // 3. Find saved seating

        const seating = await Seating.findOne({ examId });

        if (!seating) {
            return res.status(404).json({
                success: false,
                message: "No saved seating allocation found."
            });
        }

        // 4. Only Draft seating can be finalized

        if (seating.status !== "Draft") {
            return res.status(409).json({
                success: false,
                message: `Cannot finalize seating. Current status is ${seating.status}.`
            });
        }

        // 5. Verify official examination participants

        const officialStudents = await getExamStudents(exam);

        const normalize = value =>
            String(value || "").trim().toUpperCase();

        const officialRegisters = new Set(
            officialStudents.map(student =>
                normalize(student.registerNumber)
            )
        );

        const allocatedRegisters = seating.allocations.map(student =>
            normalize(student.registerNumber)
        );

        const allocatedSet = new Set(allocatedRegisters);

        const duplicateAllocations = [
            ...new Set(
                allocatedRegisters.filter(
                    (register, index) =>
                        allocatedRegisters.indexOf(register) !== index
                )
            )
        ];

        const missingStudents = [
            ...officialRegisters
        ].filter(register =>
            !allocatedSet.has(register)
        );

        const unknownStudents = [
            ...allocatedSet
        ].filter(register =>
            !officialRegisters.has(register)
        );

        if (
            officialRegisters.size !== officialStudents.length ||
            allocatedSet.size !== seating.allocations.length ||
            duplicateAllocations.length > 0 ||
            missingStudents.length > 0 ||
            unknownStudents.length > 0
        ) {
            return res.status(422).json({
                success: false,
                message:
                    "Cannot finalize incomplete or inconsistent seating.",
                verification: {
                    officialStudents: officialStudents.length,
                    allocatedStudents: seating.allocations.length,
                    missingStudents,
                    unknownStudents,
                    duplicateAllocations
                }
            });
        }

        // 6. Atomically change Draft to Final

        const finalizedSeating = await Seating.findOneAndUpdate(
            {
                _id: seating._id,
                status: "Draft",
                version: seating.version
            },
            {
                $set: {
                    status: "Final"
                }
            },
            {
                new: true,
                runValidators: true
            }
        );

        if (!finalizedSeating) {
            return res.status(409).json({
                success: false,
                message:
                    "Seating was modified by another request. Reload and try again."
            });
        }

        // 7. Return confirmation

        return res.status(200).json({
            success: true,
            message: "Seating finalized successfully. Further modifications are locked.",
            seatingId: finalizedSeating._id,
            examId: finalizedSeating.examId,
            status: finalizedSeating.status,
            version: finalizedSeating.version,
            totalAllocated: finalizedSeating.allocations.length,
            verification: {
                success: true,
                totalOfficialStudents: officialStudents.length,
                totalAllocatedStudents: allocatedSet.size
            }
        });

    } catch (error) {
        console.error("Finalize seating error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to finalize seating.",
            error: error.message
        });
    }
};

// ==========================================
// MARK SEATING AS COMPLETED
// ADMIN ONLY
// ==========================================

const completeSeating = async (req, res) => {
    try {
        const { examId } = req.params;

        if (!mongoose.isValidObjectId(examId)) {
            return res.status(400).json({
                success: false,
                message: "Valid examination ID is required."
            });
        }

        const seating = await Seating.findOne({ examId });

        if (!seating) {
            return res.status(404).json({
                success: false,
                message: "Saved seating not found."
            });
        }

        if (seating.status !== "Final") {
            return res.status(409).json({
                success: false,
                message: `Only Final seating can be completed. Current status: ${seating.status}.`
            });
        }

        const completed = await Seating.findOneAndUpdate(
            {
                _id: seating._id,
                status: "Final",
                version: seating.version
            },
            {
                $set: {
                    status: "Completed"
                }
            },
            {
                new: true,
                runValidators: true
            }
        );

        if (!completed) {
            return res.status(409).json({
                success: false,
                message: "Seating was modified by another request. Reload and try again."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Examination seating marked as completed successfully.",
            seatingId: completed._id,
            examId: completed.examId,
            status: completed.status,
            version: completed.version,
            totalAllocated: completed.allocations.length
        });

    } catch (error) {
        console.error("Complete seating error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to complete seating.",
            error: error.message
        });
    }
};

// ==========================================
// GET SEATING REVISION HISTORY
// ADMIN ONLY
// ==========================================

const getSeatingRevisions = async (req, res) => {
    try {
        const { examId } = req.params;

        if (!mongoose.isValidObjectId(examId)) {
            return res.status(400).json({
                success: false,
                message: "Valid examination ID is required."
            });
        }

        const seating = await Seating.findOne({ examId }).lean();

        if (!seating) {
            return res.status(404).json({
                success: false,
                message: "Saved seating not found."
            });
        }

        const revisions = await SeatingRevision.find({
            examId
        })
            .select("-snapshot")
            .sort({ version: -1 })
            .lean();

        return res.status(200).json({
            success: true,
            message: "Seating revision history retrieved successfully.",
            examId,
            seatingId: seating._id,
            currentVersion: seating.version,
            currentStatus: seating.status,
            totalRevisions: revisions.length,
            revisions
        });

    } catch (error) {
        console.error("Get seating revisions error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve seating revision history."
        });
    }
};

// ==========================================
// GET SPECIFIC SEATING REVISION
// ADMIN ONLY
// ==========================================

const getSeatingRevisionByVersion = async (req, res) => {
    try {
        const { examId, version } = req.params;

        if (!mongoose.isValidObjectId(examId)) {
            return res.status(400).json({
                success: false,
                message: "Valid examination ID is required."
            });
        }

        const revisionVersion = Number(version);

        if (
            !Number.isInteger(revisionVersion) ||
            revisionVersion < 1
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid revision version is required."
            });
        }

        const revision = await SeatingRevision.findOne({
            examId,
            version: revisionVersion
        }).lean();

        if (!revision) {
            return res.status(404).json({
                success: false,
                message: "Requested seating revision not found."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Historical seating revision retrieved successfully.",
            revision
        });

    } catch (error) {
        console.error("Get seating revision error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve seating revision."
        });
    }
};

// ==========================================
// FIND STUDENT SEAT
// PUBLIC
// ==========================================

const findStudentSeat = async (req, res) => {
    try {
        const registerNumber = String(
            req.params.registerNumber || ""
        ).trim().toUpperCase();

        if (!registerNumber) {
            return res.status(400).json({
                success: false,
                message: "Register number is required."
            });
        }

        // Get today's date in Indian Standard Time
        const today = new Intl.DateTimeFormat("en-CA", {
            timeZone: "Asia/Kolkata",
            year: "numeric",
            month: "2-digit",
            day: "2-digit"
        }).format(new Date());

        const startOfDay = new Date(
            `${today}T00:00:00.000+05:30`
        );

        const endOfDay = new Date(
            `${today}T23:59:59.999+05:30`
        );

        // Find today's published examination seating
        const seating = await Seating.findOne({
            examDate: {
                $gte: startOfDay,
                $lte: endOfDay
            },
            status: {
                $in: ["Final", "Completed"]
            },
            "allocations.registerNumber": registerNumber
        });

        if (!seating) {
            return res.status(404).json({
                success: false,
                message: "No published seating found for this register number today."
            });
        }

        const allocation = seating.allocations.find(
            student =>
                student.registerNumber === registerNumber
        );

        if (!allocation) {
            return res.status(404).json({
                success: false,
                message: "Seat allocation not found."
            });
        }

        return res.status(200).json({
            success: true,

            student: {
                name: allocation.name,
                registerNumber: allocation.registerNumber,
                department: allocation.department,
                semester: allocation.semester
            },

            examination: {
                examName: seating.examName,
                examDate: seating.examDate,
                session: seating.session,
                startTime: seating.startTime,
                endTime: seating.endTime
            },

            seat: {
                room: allocation.roomNumber,
                bench: allocation.bench,
                column: allocation.column,
                seat: allocation.seat
            }
        });

    } catch (error) {
        console.error("Find seat error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to find seat."
        });
    }
};

// ==========================================
// CLEAR SEATING
// ==========================================

const clearSeating = async (req, res) => {
    let createdRevision = null;

    try {
        const { examId } = req.params;

        // 1. Validate examination ID
        if (!mongoose.isValidObjectId(examId)) {
            return res.status(400).json({
                success: false,
                message: "Valid examination ID is required."
            });
        }

        // 2. Find existing seating
        const seating = await Seating.findOne({ examId });

        if (!seating) {
            return res.status(404).json({
                success: false,
                message: "No generated seating found."
            });
        }

        // 3. Only Draft seating can be cleared
        if (seating.status !== "Draft") {
            return res.status(409).json({
                success: false,
                message: `Cannot clear seating with status ${seating.status}. Only Draft seating can be cleared.`
            });
        }

        // 4. Preserve the current version
        createdRevision = await SeatingRevision.create({
            seatingId: seating._id,
            examId: seating.examId,
            version: seating.version,
            snapshot: seating.toObject(),
            reason: "Seating allocations cleared",
            savedBy: req.teacher?._id || req.teacher?.id || null
        });

        // 5. Clear allocations and increment version
        const clearedSeating = await Seating.findOneAndUpdate(
            {
                _id: seating._id,
                status: "Draft",
                version: seating.version
            },
            {
                $set: {
                    allocations: [],
                    version: seating.version + 1,
                    generatedAt: new Date()
                }
            },
            {
                new: true,
                runValidators: true
            }
        );

        // 6. Handle concurrent modifications
        if (!clearedSeating) {
            await SeatingRevision.deleteOne({
                _id: createdRevision._id
            });

            createdRevision = null;

            return res.status(409).json({
                success: false,
                message: "Seating was modified by another request. Please reload and try again."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Draft seating cleared successfully. Previous version preserved.",
            data: {
                seatingId: clearedSeating._id,
                examId: clearedSeating.examId,
                previousVersion: seating.version,
                currentVersion: clearedSeating.version,
                status: clearedSeating.status,
                allocationCount: clearedSeating.allocations.length,
                revisionId: createdRevision._id
            }
        });

    } catch (error) {
        console.error("Clear seating error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to clear seating.",
            error: error.message
        });
    }
};


module.exports = {

    generateSeating,
    saveSeating,
    finalizeSeating,
    completeSeating,
    getSeatingRevisions,
    getSeatingRevisionByVersion,
    findStudentSeat,
    clearSeating

};