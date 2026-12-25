const fs = require("fs");
const extractPdfText = require("../backend/utils/pdfExtractor");
const parseNominalRoll = require("../backend/utils/nominalRollParser");
const validateNominalRoll = require("../backend/utils/validateNominalRoll");

async function testParser() {
    try {
        const pdfPath = process.argv[2];

        if (!pdfPath) {
            throw new Error("Please provide a PDF file path.");
        }

        // STEP 1: Read PDF
        const fileBuffer = fs.readFileSync(pdfPath);

        // STEP 2: Extract PDF text
        const extracted = await extractPdfText(fileBuffer);

        // STEP 3: Parse extracted text
        const parsed = parseNominalRoll(extracted.text);

        // STEP 4: Validate parsed records
        const result = validateNominalRoll(parsed);

        console.log("\n========== NOMINAL ROLL VALIDATION ==========\n");

        console.log("METADATA:");
        console.log(JSON.stringify(parsed.metadata, null, 2));

        console.log("\nVALIDATION SUMMARY:");
        console.log("Total students:", result.totalStudents);
        console.log("Valid students:", result.validStudents);
        console.log("Flagged students:", result.flaggedStudents);

        console.log(
            "Overall status:",
            result.isValid ? "PASSED" : "REVIEW REQUIRED"
        );

        if (result.issues.length > 0) {
            console.log("\nGENERAL ISSUES:");

            result.issues.forEach((issue, index) => {
                console.log(`${index + 1}. ${issue.message}`);
            });
        }

        const flagged = result.students.filter(
            student => student.needsReview
        );

        if (flagged.length > 0) {
            console.log("\nSTUDENTS REQUIRING REVIEW:");

            console.log(JSON.stringify(flagged, null, 2));
        } else {
            console.log("\nNo student records require review.");
        }

        console.log("\n========== TEST COMPLETED ==========");

    } catch (error) {
        console.error("\nValidation test failed:", error.message);
        process.exitCode = 1;
    }
}

testParser();