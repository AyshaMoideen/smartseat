const express = require("express");
const router = express.Router();

const protect = require("../middleware/authMiddleware");
const { authorize } = require("../middleware/authMiddleware");

const supplementaryPdfUpload = require("../middleware/supplementaryPdfUpload");

const {
    uploadSupplementaryNominalRoll,
    getSupplementaryNominalRollPreview,
    updateSupplementaryStudentPreview,
    reviewSupplementaryNominalRoll,
    confirmSupplementaryNominalRoll,
    getSupplementaryStudents,
    getSupplementaryDrafts,
    getConfirmedSupplementaryNominalRolls,
    deleteSupplementaryDrafts,
    deleteSupplementaryNominalRoll,
    getSupplementaryStudentById
} = require("../controllers/supplementaryNominalRollController");

router.use(protect);

router.get("/drafts", authorize("Admin"), getSupplementaryDrafts);

router.delete("/drafts", authorize("Admin"), deleteSupplementaryDrafts);

router.delete("/:id", authorize("Admin"), deleteSupplementaryNominalRoll);

router.post(
    "/upload",
    authorize("Admin"),
    supplementaryPdfUpload.single("pdf"),
    uploadSupplementaryNominalRoll
);

router.get("/preview/:id", authorize("Admin"), getSupplementaryNominalRollPreview);

router.put(
    "/:id/students/:studentId",
    authorize("Admin"),
    updateSupplementaryStudentPreview
);

router.patch("/:id/review", authorize("Admin"), reviewSupplementaryNominalRoll);

router.post("/:id/confirm", authorize("Admin"), confirmSupplementaryNominalRoll);

router.get(
    "/confirmed-rolls",
    authorize("Admin"),
    getConfirmedSupplementaryNominalRolls
);

router.get("/students", authorize("Admin", "Teacher"), getSupplementaryStudents);

router.get("/students/:id", authorize("Admin", "Teacher"), getSupplementaryStudentById);

module.exports = router;