const SupplementaryNominalRoll = require("../models/SupplementaryNominalRoll");
const mongoose = require("mongoose");
const SupplementaryStudent = require("../models/SupplementaryStudent");
const extractPdfText = require("../utils/pdfExtractor");
const parseNominalRoll = require("../utils/nominalRollParser");
const validateNominalRoll = require("../utils/validateNominalRoll");

const { uploadPdf, deletePdf } = require("../utils/gridFsStorage");

// Upload and process a supplementary nominal roll PDF
const uploadSupplementaryNominalRoll = async (req, res) => {
    let uploadedFileId = null;

    try {
        // 1. Check whether a file was uploaded
        if (!req.file || !req.file.buffer) {
            return res.status(400).json({
                success: false,
                message: "Please upload a supplementary nominal roll PDF."
            });
        }

        const fileBuffer = req.file.buffer;

        // 2. Verify the actual PDF signature
        const pdfSignature = fileBuffer.subarray(0, 5).toString();

        if (pdfSignature !== "%PDF-") {
            return res.status(400).json({
                success: false,
                message: "Invalid PDF file. Please upload a genuine PDF document."
            });
        }

        // 3. Extract text from PDF
        const extracted = await extractPdfText(fileBuffer);

        // 4. Parse nominal roll information
        const parsed = parseNominalRoll(extracted.text);

        // 5. Validate extracted records
        const validation = validateNominalRoll(parsed);

        // 6. Check required examination metadata
        const metadata = parsed.metadata;

        if (
            !metadata ||
            !metadata.examination ||
            !metadata.semester ||
            !metadata.admissionBatch ||
            !metadata.programme
        ) {
            return res.status(422).json({
                success: false,
                message: "Required examination metadata could not be extracted.",
                metadata,
                validationIssues: validation.issues
            });
        }

        // 7. Store the original PDF in MongoDB GridFS
        uploadedFileId = await uploadPdf(
            fileBuffer,
            req.file.originalname
        );

        // 8. Prepare extracted student records
        const extractedStudents = validation.students.map(student => ({
            slNo: student.slNo,
            registerNumber: student.registerNumber,
            name: student.name,
            papers: student.papers,
            needsReview: student.needsReview,
            reviewReasons: student.reviewReasons || []
        }));

        // 9. Create a draft nominal roll
        const nominalRoll = await SupplementaryNominalRoll.create({
            examination: metadata.examination,
            semester: metadata.semester,
            admissionBatch: metadata.admissionBatch,
            programme: metadata.programme,

            department: null,

            sourceFile: {
                originalName: req.file.originalname,
                mimeType: "application/pdf",
                storageKey: uploadedFileId
            },

            extractedStudents,

            status: "Draft",

            totalStudents: validation.totalStudents,
            validStudents: validation.validStudents,
            flaggedStudents: validation.flaggedStudents,

            uploadedBy: req.teacher.id
        });

        // 10. Return preview information
        return res.status(201).json({
            success: true,
            message: "Nominal roll uploaded and processed successfully. Admin review is required.",

            nominalRoll: {
                id: nominalRoll._id,
                examination: nominalRoll.examination,
                semester: nominalRoll.semester,
                admissionBatch: nominalRoll.admissionBatch,
                programme: nominalRoll.programme,
                status: nominalRoll.status,

                totalStudents: nominalRoll.totalStudents,
                validStudents: nominalRoll.validStudents,
                flaggedStudents: nominalRoll.flaggedStudents,

                students: nominalRoll.extractedStudents
            }
        });

    } catch (error) {

        // Remove the uploaded PDF if draft creation fails
        if (uploadedFileId) {
            try {
                await deletePdf(uploadedFileId);
            } catch (cleanupError) {
                console.error(
                    "PDF cleanup failed:",
                    cleanupError.message
                );
            }
        }

        console.error(
            "Supplementary nominal roll upload failed:",
            error.message
        );

        return res.status(500).json({
            success: false,
            message: "Failed to process supplementary nominal roll.",
            error: error.message
        });
    }
};

// Retrieve nominal roll preview
const getSupplementaryNominalRollPreview = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid nominal roll ID."
            });
        }

        const nominalRoll = await SupplementaryNominalRoll.findById(id)
            .select("-sourceFile.storageKey");

        if (!nominalRoll) {
            return res.status(404).json({
                success: false,
                message: "Supplementary nominal roll not found."
            });
        }

        return res.status(200).json({
            success: true,
            nominalRoll
        });

    } catch (error) {
        console.error("Preview retrieval failed:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve nominal roll preview."
        });
    }
};

// Update extracted student information
const updateSupplementaryStudentPreview = async (req, res) => {
    try {
        const { id, studentId } = req.params;
        const { registerNumber, name, papers } = req.body;

        // Validate IDs
        if (
            !mongoose.isValidObjectId(id) ||
            !mongoose.isValidObjectId(studentId)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid nominal roll or student ID."
            });
        }

        // Find nominal roll
        const nominalRoll = await SupplementaryNominalRoll.findById(id);

        if (!nominalRoll) {
            return res.status(404).json({
                success: false,
                message: "Nominal roll not found."
            });
        }

        // Only Draft and Reviewed records can be edited
        if (!["Draft", "Reviewed"].includes(nominalRoll.status)) {
            return res.status(409).json({
                success: false,
                message: "This nominal roll cannot be edited."
            });
        }

        // Find student using MongoDB subdocument ID
        const student = nominalRoll.extractedStudents.id(studentId);

        if (!student) {
            return res.status(404).json({
                success: false,
                message: "Student not found."
            });
        }

        // Validate supplied fields
        if (
            registerNumber !== undefined &&
            typeof registerNumber !== "string"
        ) {
            return res.status(400).json({
                success: false,
                message: "Register number must be text."
            });
        }

        if (
            name !== undefined &&
            typeof name !== "string"
        ) {
            return res.status(400).json({
                success: false,
                message: "Student name must be text."
            });
        }

        if (registerNumber !== undefined) {
            student.registerNumber = registerNumber.trim().toUpperCase();
        }

        if (name !== undefined) {
            student.name = name.trim();
        }

        if (papers !== undefined) {
            if (
                !Array.isArray(papers) ||
                papers.some(paper =>
                    !paper ||
                    typeof paper.paperCode !== "string" ||
                    typeof paper.paperName !== "string"
                )
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid paper information."
                });
            }

            student.papers = papers.map(paper => ({
                paperCode: paper.paperCode.trim().toUpperCase(),
                paperName: paper.paperName.trim()
            }));
        }

        // Revalidate the complete nominal roll
        const validation = validateNominalRoll({
            metadata: {
                examination: nominalRoll.examination,
                semester: nominalRoll.semester,
                admissionBatch: nominalRoll.admissionBatch,
                programme: nominalRoll.programme
            },

            students: nominalRoll.extractedStudents.map(item => ({
                slNo: item.slNo,
                registerNumber: item.registerNumber,
                name: item.name,
                papers: item.papers,
                needsReview: item.needsReview
            }))
        });

        // Update validation results
        nominalRoll.extractedStudents = validation.students;
        nominalRoll.totalStudents = validation.totalStudents;
        nominalRoll.validStudents = validation.validStudents;
        nominalRoll.flaggedStudents = validation.flaggedStudents;

        nominalRoll.status =  "Draft";
        await nominalRoll.save();

        return res.status(200).json({
            success: true,
            message: "Student corrected and nominal roll revalidated.",

            validation: {
                totalStudents: validation.totalStudents,
                validStudents: validation.validStudents,
                flaggedStudents: validation.flaggedStudents
            },

            nominalRoll
        });

    } catch (error) {
        console.error("Student correction failed:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to update student information."
        });
    }
};

// Admin explicitly reviews a supplementary nominal roll
const reviewSupplementaryNominalRoll = async (req, res) => {
  try {
    const { id } = req.params;
    const { department } = req.body;

    if (!require("mongoose").isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid nominal roll ID."
      });
    }

    if (!department || !department.trim()) {
      return res.status(400).json({
        success: false,
        message: "Department is required before reviewing."
      });
    }

    const nominalRoll = await SupplementaryNominalRoll.findById(id);

    if (!nominalRoll) {
      return res.status(404).json({
        success: false,
        message: "Supplementary nominal roll not found."
      });
    }

    if (nominalRoll.status !== "Draft") {
      return res.status(400).json({
        success: false,
        message: "Only Draft nominal rolls can be reviewed."
      });
    }

    if (!nominalRoll.extractedStudents.length) {
      return res.status(400).json({
        success: false,
        message: "No student records are available."
      });
    }

    const invalidStudents = nominalRoll.extractedStudents.filter(
      student =>
        student.needsReview ||
        !student.registerNumber ||
        !student.name ||
        !student.papers ||
        student.papers.length === 0
    );

    if (invalidStudents.length > 0) {
      return res.status(400).json({
        success: false,
        message: "Some student records still need correction.",
        flaggedStudents: invalidStudents.length
      });
    }

    nominalRoll.department = department.trim().toUpperCase();
    nominalRoll.status = "Reviewed";

    await nominalRoll.save();

    return res.status(200).json({
      success: true,
      message: "Nominal roll reviewed successfully.",
      nominalRoll: {
        id: nominalRoll._id,
        department: nominalRoll.department,
        status: nominalRoll.status,
        totalStudents: nominalRoll.totalStudents,
        validStudents: nominalRoll.validStudents,
        flaggedStudents: nominalRoll.flaggedStudents
      }
    });

  } catch (error) {
    console.error("Review nominal roll error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to review nominal roll."
    });
  }
};

// Confirm a reviewed supplementary nominal roll
const confirmSupplementaryNominalRoll = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid nominal roll ID."
      });
    }

    const nominalRoll = await SupplementaryNominalRoll.findById(id);

    if (!nominalRoll) {
      return res.status(404).json({
        success: false,
        message: "Supplementary nominal roll not found."
      });
    }

    // Prevent accidental repeated confirmation
    if (nominalRoll.status === "Confirmed") {
      return res.status(400).json({
        success: false,
        message: "This nominal roll has already been confirmed."
      });
    }

    if (nominalRoll.status !== "Reviewed") {
      return res.status(400).json({
        success: false,
        message: "Only reviewed nominal rolls can be confirmed."
      });
    }

    if (!nominalRoll.department) {
      return res.status(400).json({
        success: false,
        message: "Department information is missing."
      });
    }

    const students = nominalRoll.extractedStudents;

    if (!students || students.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No student records are available."
      });
    }

    // Validate all student records before saving
    const registerNumbers = new Set();

    for (const student of students) {
      if (
        !student.registerNumber ||
        !student.name ||
        !student.papers ||
        student.papers.length === 0 ||
        student.needsReview
      ) {
        return res.status(400).json({
          success: false,
          message: "Some student records are incomplete or need review."
        });
      }

      const registerNumber = student.registerNumber.trim().toUpperCase();

      if (registerNumbers.has(registerNumber)) {
        return res.status(400).json({
          success: false,
          message: `Duplicate register number found: ${registerNumber}`
        });
      }

      registerNumbers.add(registerNumber);

      for (const paper of student.papers) {
        if (!paper.paperCode || !paper.paperName) {
          return res.status(400).json({
            success: false,
            message: `Missing paper information for ${registerNumber}.`
          });
        }
      }
    }

    // Save students using upsert to make retries safe
    const operations = students.map(student => ({
      updateOne: {
        filter: {
          nominalRollId: nominalRoll._id,
          registerNumber: student.registerNumber.trim().toUpperCase()
        },
        update: {
          $set: {
            name: student.name.trim(),
            department: nominalRoll.department,
            programme: nominalRoll.programme,
            semester: nominalRoll.semester,
            admissionBatch: nominalRoll.admissionBatch,
            papers: student.papers.map(paper => ({
              paperCode: paper.paperCode.trim().toUpperCase(),
              paperName: paper.paperName.trim()
            })),
            isActive: true
          }
        },
        upsert: true
      }
    }));

    await SupplementaryStudent.bulkWrite(operations, {
      ordered: true
    });

    // Verify the permanent student records
    const savedCount = await SupplementaryStudent.countDocuments({
      nominalRollId: nominalRoll._id
    });

    if (savedCount !== students.length) {
      return res.status(500).json({
        success: false,
        message: "Student verification failed. Please retry confirmation."
      });
    }

    // Mark the nominal roll as confirmed
    nominalRoll.status = "Confirmed";
    nominalRoll.confirmedBy = req.teacher.id;
    nominalRoll.confirmedAt = new Date();

    await nominalRoll.save();

    return res.status(200).json({
      success: true,
      message: "Supplementary nominal roll confirmed successfully.",
      summary: {
        nominalRollId: nominalRoll._id,
        department: nominalRoll.department,
        status: nominalRoll.status,
        totalStudents: students.length,
        savedStudents: savedCount,
        confirmedAt: nominalRoll.confirmedAt
      }
    });

  } catch (error) {
    console.error("Confirm supplementary nominal roll error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to confirm supplementary nominal roll."
    });
  }
};

// ==========================================
// GET CONFIRMED SUPPLEMENTARY NOMINAL ROLLS
// ==========================================

const getConfirmedSupplementaryNominalRolls = async (req, res) => {
    try {
        const rolls = await SupplementaryNominalRoll.find({
            status: "Confirmed"
        })
            .select("-sourceFile.storageKey")
            .sort({ confirmedAt: -1 })
            .lean();

        return res.status(200).json({
            success: true,
            totalRolls: rolls.length,
            rolls
        });

    } catch (error) {
        console.error(
            "Load confirmed supplementary rolls error:",
            error
        );

        return res.status(500).json({
            success: false,
            message: "Failed to load confirmed supplementary nominal rolls."
        });
    }
};

// Get and search confirmed supplementary students
const getSupplementaryStudents = async (req, res) => {
  try {
    const {
      search,
      department,
      semester,
      admissionBatch,
      nominalRollId,
      page = 1,
      limit = 20
    } = req.query;

    const currentPage = Math.max(1, parseInt(page, 10) || 1);
    const pageSize = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));

    const filter = {
      isActive: true
    };

    // Search by register number or student name
    if (search && search.trim()) {
      const safeSearch = search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

      filter.$or = [
        { registerNumber: { $regex: safeSearch, $options: "i" } },
        { name: { $regex: safeSearch, $options: "i" } }
      ];
    }

    if (department) {
      filter.department = department.trim().toUpperCase();
    }

    if (semester) {
      filter.semester = semester.trim().toUpperCase();
    }

    if (admissionBatch) {
      filter.admissionBatch = admissionBatch.trim();
    }

    if (nominalRollId) {
      if (!mongoose.isValidObjectId(nominalRollId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid nominal roll ID."
        });
      }

      filter.nominalRollId = nominalRollId;
    }

    const totalStudents = await SupplementaryStudent.countDocuments(filter);

    const students = await SupplementaryStudent.find(filter)
      .populate(
        "nominalRollId",
        "examination semester admissionBatch programme status"
      )
      .sort({ registerNumber: 1 })
      .skip((currentPage - 1) * pageSize)
      .limit(pageSize)
      .lean();

    return res.status(200).json({
      success: true,
      pagination: {
        currentPage,
        pageSize,
        totalStudents,
        totalPages: Math.ceil(totalStudents / pageSize)
      },
      students
    });

  } catch (error) {
    console.error("Get supplementary students error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve supplementary students."
    });
  }
};

// Get supplementary student details
const getSupplementaryStudentById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid student ID."
      });
    }

    const student = await SupplementaryStudent.findOne({
      _id: id,
      isActive: true
    }).populate(
      "nominalRollId",
      "examination semester admissionBatch programme department status"
    );

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Supplementary student not found."
      });
    }

    return res.status(200).json({
      success: true,
      student
    });

  } catch (error) {
    console.error("Get supplementary student error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve supplementary student."
    });
  }
};

// Get all supplementary drafts from MongoDB
const getSupplementaryDrafts = async (req, res) => {
    try {
        const drafts = await SupplementaryNominalRoll.find({
            status: { $in: ["Draft", "Reviewed"] }
        })
            .select("-sourceFile.storageKey")
            .sort({ createdAt: -1 })
            .lean();

        return res.status(200).json({
            success: true,
            totalFiles: drafts.length,
            drafts
        });

    } catch (error) {
        console.error("Load supplementary drafts error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to load supplementary drafts."
        });
    }
};


// Permanently delete selected unconfirmed supplementary drafts
const deleteSupplementaryDrafts = async (req, res) => {
    try {
        const { ids } = req.body;

        if (!Array.isArray(ids) || ids.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Please select drafts to delete."
            });
        }

        const uniqueIds = [...new Set(ids.map(String))];

        if (!uniqueIds.every(id => mongoose.isValidObjectId(id))) {
            return res.status(400).json({
                success: false,
                message: "Invalid draft ID."
            });
        }

        // Only unconfirmed drafts can be deleted.
        const drafts = await SupplementaryNominalRoll.find({
            _id: { $in: uniqueIds },
            status: { $in: ["Draft", "Reviewed"] }
        });

        const deletedIds = [];
        const failed = [];

        for (const draft of drafts) {
            try {
                const fileId = draft.sourceFile?.storageKey;

                // Delete original PDF from GridFS.
                if (fileId && mongoose.isValidObjectId(fileId)) {
                    const objectId = new mongoose.Types.ObjectId(fileId);

                    const fileExists = await mongoose.connection.db
                        .collection("supplementaryNominalRolls.files")
                        .findOne({ _id: objectId });

                    if (fileExists) {
                        await deletePdf(fileId);
                    }
                }

                // Delete only this unconfirmed draft.
                await draft.deleteOne();

                deletedIds.push(String(draft._id));

            } catch (error) {
                console.error(
                    `Draft deletion failed: ${draft._id}`,
                    error
                );

                failed.push({
                    id: String(draft._id),
                    message: error.message
                });
            }
        }

        return res.status(200).json({
            success: failed.length === 0,
            message: `${deletedIds.length} draft(s) permanently deleted.`,
            deletedIds,
            failed,
            protectedRecords: uniqueIds.length - drafts.length
        });

    } catch (error) {
        console.error("Delete supplementary drafts error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to delete supplementary drafts."
        });
    }
};

// Permanently delete one supplementary nominal roll
const deleteSupplementaryNominalRoll = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid nominal roll ID."
            });
        }

        const nominalRoll = await SupplementaryNominalRoll.findById(id);

        if (!nominalRoll) {
            return res.status(404).json({
                success: false,
                message: "Nominal roll not found."
            });
        }

        if (!["Draft", "Reviewed", "Confirmed"].includes(nominalRoll.status)) {
    return res.status(409).json({
        success: false,
        message: "This nominal roll cannot be deleted."
    });
}

        const fileId = nominalRoll.sourceFile?.storageKey;

        if (fileId && mongoose.isValidObjectId(fileId)) {
            const objectId = new mongoose.Types.ObjectId(fileId);

            const fileExists = await mongoose.connection.db
                .collection("supplementaryNominalRolls.files")
                .findOne({ _id: objectId });

            if (fileExists) {
                await deletePdf(fileId);
            }
        }

        await SupplementaryStudent.deleteMany({
            nominalRollId: nominalRoll._id
        });

        await nominalRoll.deleteOne();

        return res.status(200).json({
            success: true,
            message: "Nominal roll deleted successfully."
        });

    } catch (error) {
        console.error("Delete nominal roll error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to delete nominal roll."
        });
    }
};

module.exports = {
    uploadSupplementaryNominalRoll,
    getSupplementaryNominalRollPreview,
    updateSupplementaryStudentPreview,
    reviewSupplementaryNominalRoll,
    confirmSupplementaryNominalRoll,
    getSupplementaryStudents,
    getConfirmedSupplementaryNominalRolls,
    getSupplementaryDrafts,
    deleteSupplementaryDrafts,
    getSupplementaryStudentById,
    deleteSupplementaryNominalRoll,
};