const mongoose = require("mongoose");
const { GridFSBucket, ObjectId } = mongoose.mongo;

const BUCKET_NAME = "supplementaryNominalRolls";

const getBucket = () => {
    const database = mongoose.connection.db;

    if (mongoose.connection.readyState !== 1 || !database) {
        throw new Error("MongoDB is not connected.");
    }

    return new GridFSBucket(database, {
        bucketName: BUCKET_NAME
    });
};

// Upload original PDF
const uploadPdf = (fileBuffer, filename) => {
    return new Promise((resolve, reject) => {
        const bucket = getBucket();

        const uploadStream = bucket.openUploadStream(filename, {
            contentType: "application/pdf"
        });

        uploadStream.on("error", reject);

        uploadStream.on("finish", () => {
    resolve(uploadStream.id.toString());
});

        uploadStream.end(fileBuffer);
    });
};

// Download original PDF
const downloadPdf = (fileId) => {
    return new Promise((resolve, reject) => {
        let objectId;

        try {
            objectId = new ObjectId(fileId);
        } catch {
            return reject(new Error("Invalid PDF storage ID."));
        }

        const bucket = getBucket();
        const chunks = [];

        const downloadStream = bucket.openDownloadStream(objectId);

        downloadStream.on("data", chunk => {
            chunks.push(chunk);
        });

        downloadStream.on("error", reject);

        downloadStream.on("end", () => {
            resolve(Buffer.concat(chunks));
        });
    });
};

// Delete original PDF
const deletePdf = (fileId) => {
    try {
        const objectId = new ObjectId(fileId);
        return getBucket().delete(objectId);
    } catch (error) {
        return Promise.reject(error);
    }
};

module.exports = {
    uploadPdf,
    downloadPdf,
    deletePdf
};