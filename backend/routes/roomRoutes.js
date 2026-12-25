const express = require("express");
const router = express.Router();

const {
    addRoom,
    getRooms,
    updateRoom,
    deleteRoom
} = require("../controllers/roomController");

const protect = require("../middleware/authMiddleware");
const { authorize } = require("../middleware/authMiddleware");

// All routes require authentication
router.use(protect);

// Admin and Teacher can view rooms
router.get("/", getRooms);

// Only Admin can manage rooms
router.post("/", authorize("Admin"), addRoom);

router.put("/:id", authorize("Admin"), updateRoom);

router.delete("/:id", authorize("Admin"), deleteRoom);

module.exports = router;