const express = require("express");
const router = express.Router();

const {
    addBatch,
    getBatches,
    updateBatch,
    archiveBatch,
    restoreBatch,
    deleteBatch,
    moveBatchToNextSemester
} = require("../controllers/batchController");

const protect = require("../middleware/authMiddleware");
const { authorize } = require("../middleware/authMiddleware");

// All routes require authentication
router.use(protect);

// Admin and Teacher can view batches
router.get("/", getBatches);

// Only Admin can manage batches
router.post("/", authorize("Admin"), addBatch);

router.put(
    "/:id/next-semester",
    authorize("Admin"),
    moveBatchToNextSemester
);

router.put("/:id/archive", authorize("Admin"), archiveBatch);

router.put("/:id/restore", authorize("Admin"), restoreBatch);

router.put("/:id", authorize("Admin"), updateBatch);

router.delete("/:id", authorize("Admin"), deleteBatch);

module.exports = router;