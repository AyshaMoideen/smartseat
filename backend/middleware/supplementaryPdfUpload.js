const multer = require("multer");

// Store uploaded PDF temporarily in memory.
// The controller will save the original file after processing.
const storage = multer.memoryStorage();

const fileFilter = (req, file, callback) => {
    if (file.mimetype !== "application/pdf") {
        return callback(
            new Error("Only PDF files are allowed."),
            false
        );
    }

    callback(null, true);
};

const supplementaryPdfUpload = multer({
    storage,

    fileFilter,

    limits: {
        fileSize: 15 * 1024 * 1024, // Maximum 15 MB
        files: 1
    }
});

module.exports = supplementaryPdfUpload;