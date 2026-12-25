require("dotenv").config();

const mongoose = require("mongoose");
const Room = require("../backend/models/Room");

const runTest = async () => {

    try {

        await mongoose.connect(process.env.MONGO_URI);

        console.log("MongoDB connected.\n");

        const rooms = await Room.find({
            isActive: true
        }).lean();

        console.log("ACTIVE ROOMS:", rooms.length);

        if (rooms.length === 0) {
            console.log("No active rooms found.");
            return;
        }

        const roomReport = rooms.map(room => {

            const totalBenches =
                room.rowsLeft + room.rowsRight;

            const physicalCapacity =
                totalBenches * room.studentsPerBench;

            return {

                roomNumber: room.roomNumber,

                floor: room.floor,

                leftBenches: room.rowsLeft,

                rightBenches: room.rowsRight,

                totalBenches,

                studentsPerBench: room.studentsPerBench,

                physicalCapacity,

                configuredMaxCapacity: room.maxCapacity,

                capacityMatches:
                    physicalCapacity === room.maxCapacity

            };

        });

        console.log("\nROOM CAPACITY REPORT:\n");

        console.table(roomReport);

        console.log("\nROOM INSPECTION COMPLETED.");

    } catch (error) {

        console.error("ROOM INSPECTION FAILED:", error.message);

        process.exitCode = 1;

    } finally {

        await mongoose.disconnect();

    }

};

runTest();