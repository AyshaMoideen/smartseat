const express = require("express");
const router = express.Router();

const {
    addExam,
    getExams,
    getExamById,
    updateExam,
    deleteExam,
    getEligibleSupplementaryStudents,
    selectSupplementaryParticipants
} = require("../controllers/examController");

const protect = require("../middleware/authMiddleware");
const { authorize } = require("../middleware/authMiddleware");

// All routes require authentication
router.use(protect);

// Admin and Teacher can view examinations
router.get("/", getExams);
router.get("/:id", getExamById);

// Only Admin can manage examinations
router.post("/", authorize("Admin"), addExam);
router.put("/:id", authorize("Admin"), updateExam);
router.delete("/:id", authorize("Admin"), deleteExam);

// ==========================================
// SUPPLEMENTARY STUDENT SELECTION
// ==========================================

// Admin can view eligible supplementary students
router.get(
    "/:id/supplementary-eligible",
    authorize("Admin"),
    getEligibleSupplementaryStudents
);

// Admin can select supplementary participants
router.put(
    "/:id/supplementary-participants",
    authorize("Admin"),
    selectSupplementaryParticipants
);

module.exports = router;