const express = require("express");
const router = express.Router();

const {
    addStudent,
    getStudents,
    updateStudent,
    deleteStudent,
    assignStudentsToBatch,
    fixBatchRegisterPrefixes,
    deleteStudentsWithInvalidBatch
} = require("../controllers/studentController");

const protect = require("../middleware/authMiddleware");
const { authorize } = require("../middleware/authMiddleware");

// All routes require authentication
router.use(protect);

// Admin and Teacher can view students
router.get("/", getStudents);

// Only Admin can manage student records
router.post("/", authorize("Admin"), addStudent);

router.put(
    "/assign-batch",
    authorize("Admin"),
    assignStudentsToBatch
);

router.delete(
    "/cleanup-invalid-batch",
    authorize("Admin"),
    deleteStudentsWithInvalidBatch
);

router.put(
    "/fix-prefix/:batchId",
    authorize("Admin"),
    fixBatchRegisterPrefixes
);

router.put("/:id", authorize("Admin"), updateStudent);

router.delete("/:id", authorize("Admin"), deleteStudent);

module.exports = router;