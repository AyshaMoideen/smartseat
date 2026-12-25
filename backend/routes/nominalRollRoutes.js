const express = require("express");
const router = express.Router();

const {
    getNominalRoll,
    saveNominalRoll,
    deleteStudent,
    clearNominalRoll
} = require("../controllers/nominalRollController");

const protect = require("../middleware/authMiddleware");
const { authorize } = require("../middleware/authMiddleware");

// All routes require authentication
router.use(protect);

// Admin and Teacher can view nominal rolls
router.get("/:examId", getNominalRoll);

// Only Admin can modify nominal rolls
router.post("/", authorize("Admin"), saveNominalRoll);

router.delete(
    "/:examId/student/:regNo",
    authorize("Admin"),
    deleteStudent
);

router.delete(
    "/:examId",
    authorize("Admin"),
    clearNominalRoll
);

module.exports = router;