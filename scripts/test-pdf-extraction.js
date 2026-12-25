const fs = require("fs");
const path = require("path");
const extractPdfText = require("../backend/utils/pdfExtractor");

async function testPDF() {
    try {
        const pdfPath = process.argv[2];

        if (!pdfPath) {
            throw new Error("Please provide a PDF file path.");
        }

        const fileBuffer = fs.readFileSync(
            path.resolve(pdfPath)
        );

        const result = await extractPdfText(fileBuffer);

        console.log("\n========== PDF EXTRACTION TEST ==========");
        console.log("Total pages:", result.totalPages);
        console.log("\nExtracted text:\n");
        console.log(result.text);
        console.log("\n========== TEST COMPLETED ===============");

    } catch (error) {
        console.error("PDF extraction failed:", error.message);
        process.exitCode = 1;
    }
}

testPDF();