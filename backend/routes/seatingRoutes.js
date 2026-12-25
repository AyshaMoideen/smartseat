const express = require("express");
const router = express.Router();

const {
    generateSeating,
    saveSeating,
    finalizeSeating,
    completeSeating,
    getSeatingRevisions,
    getSeatingRevisionByVersion,
    findStudentSeat,
    clearSeating
} = require("../controllers/seatingController");

const protect = require("../middleware/authMiddleware");
const { authorize } = require("../middleware/authMiddleware");

// Admin and Teacher can save seating
router.post(
    "/save",
    protect,
    authorize("Admin", "Teacher"),
    saveSeating
);

// Generate seating preview
router.post(
    "/generate",
    protect,
    authorize("Admin", "Teacher"),
    generateSeating
);

// Finalize seating — Admin only

router.patch(
    "/:examId/finalize",
    protect,
    authorize("Admin"),
    finalizeSeating
);

// Mark seating as Completed — Admin only

router.patch(
    "/:examId/complete",
    protect,
    authorize("Admin"),
    completeSeating
);

// View all seating revisions — Admin only

router.get(
    "/:examId/revisions",
    protect,
    authorize("Admin"),
    getSeatingRevisions
);

// View a specific historical version — Admin only

router.get(
    "/:examId/revisions/:version",
    protect,
    authorize("Admin"),
    getSeatingRevisionByVersion
);

// Only Admin can clear seating
router.delete(
    "/:examId",
    protect,
    authorize("Admin"),
    clearSeating
);

// Public student seat lookup
router.get(
    "/public/:registerNumber",
    findStudentSeat
);

module.exports = router;