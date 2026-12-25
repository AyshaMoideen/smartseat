/**
 * SmartSeat 2.0 additive migration.
 *
 * This script only adds safe default archive metadata to existing batches.
 * It does not delete, rename, overwrite, or reclassify existing exam/seating data.
 * Run only after taking a fresh MongoDB backup and setting MONGO_URI.
 */
require("dotenv").config();
const mongoose = require("mongoose");

async function migrate() {
    if (!process.env.MONGO_URI) {
        throw new Error("MONGO_URI is missing. Migration was not run.");
    }

    await mongoose.connect(process.env.MONGO_URI);
    const db = mongoose.connection.db;

    const batchResult = await db.collection("batches").updateMany(
        { isArchived: { $exists: false } },
        {
            $set: {
                isArchived: false,
                archivedAt: null,
                archivedBy: null
            }
        }
    );

    console.log("SmartSeat 2.0 additive migration completed.");
    console.log(`Batches updated with archive defaults: ${batchResult.modifiedCount}`);
    console.log("No student, exam, room, or seating records were deleted or rewritten.");
}

migrate()
    .catch(error => {
        console.error("SmartSeat 2.0 migration failed:", error.message);
        process.exitCode = 1;
    })
    .finally(async () => {
        if (mongoose.connection.readyState !== 0) {
            await mongoose.disconnect();
        }
    });
