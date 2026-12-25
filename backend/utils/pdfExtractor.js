const extractPdfText = async (fileBuffer) => {
    if (!Buffer.isBuffer(fileBuffer)) {
        throw new Error("Invalid PDF file buffer.");
    }

    const { PDFParse } = require("pdf-parse");
    let parser;

    try {
        parser = new PDFParse({
            data: fileBuffer
        });

        const result = await parser.getText();

        if (!result.text || !result.text.trim()) {
            throw new Error(
                "No readable text found in PDF."
            );
        }

        return {
            text: result.text,
            totalPages: result.total
        };

    } finally {
        if (parser) {
            await parser.destroy();
        }
    }
};

module.exports = extractPdfText;