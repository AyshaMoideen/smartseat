const express = require("express");

const router = express.Router();

const {
    registerTeacher,
    loginTeacher
} = require("../controllers/authController");

const protect = require("../middleware/authMiddleware");
const { authorize } = require("../middleware/authMiddleware");

// Public login
router.post("/login", loginTeacher);

// Only Admin can create Teacher accounts
router.post(
    "/register",
    protect,
    authorize("Admin"),
    registerTeacher
);

module.exports = router;