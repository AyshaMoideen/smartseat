// ==========================================
// KANNUR UNIVERSITY NOMINAL ROLL PARSER
// ==========================================

const parseNominalRoll = (text) => {

    if (!text || typeof text !== "string") {
        throw new Error("Invalid nominal roll text.");
    }

    const normalizedText = text.replace(/\r/g, "");

    // --------------------------------------
    // METADATA
    // --------------------------------------

    const examinationMatch = normalizedText.match(
        /Examinations?\s+([A-Za-z]+\s+\d{4})/i
    );

    const semesterMatch = normalizedText.match(
        /([IVX]+)-Semester/i
    );

    const admissionMatch = normalizedText.match(
        /\((\d{4}\s*-\s*\d{4})\s+Admn\.\)/i
    );

    const programmeMatch = normalizedText.match(
        /Programme\s+([^\n]+)/i
    );

    const metadata = {
        examination: examinationMatch
            ? examinationMatch[1].replace(/\s+/g, " ").trim()
            : null,

        semester: semesterMatch
            ? semesterMatch[1]
            : null,

        admissionBatch: admissionMatch
            ? admissionMatch[1].replace(/\s+/g, "")
            : null,

        programme: programmeMatch
            ? programmeMatch[1].trim()
            : null
    };

    // --------------------------------------
    // REGISTER NUMBER DETECTION
    // --------------------------------------

    const registerRegex =
        /\b[A-Z]{2}\d{2}[A-Z]{2,}\d{2,4}\b/g;

    const registerMatches = [
        ...normalizedText.matchAll(registerRegex)
    ];

    const students = [];

    for (let i = 0; i < registerMatches.length; i++) {

        const current = registerMatches[i];

        const next = registerMatches[i + 1];

        const registerNumber = current[0];

        const start =
            current.index + registerNumber.length;

        const end = next
            ? next.index
            : normalizedText.length;

        let studentBlock = normalizedText
            .slice(start, end)
            .replace(/--\s*\d+\s+of\s+\d+\s+--/g, " ")
            .split(/Sd\/-/i)[0]
            .trim();

        // ----------------------------------
        // PAPER CODE DETECTION
        // ----------------------------------

        const paperRegex =
            /(\d+\.[A-Z0-9()]+(?:\s*-\s*[A-Z0-9]+)?)\s+/g;

        const paperMatches = [
            ...studentBlock.matchAll(paperRegex)
        ];

        const papers = [];

        for (let j = 0; j < paperMatches.length; j++) {

            const paper = paperMatches[j];

            const paperStart =
                paper.index + paper[0].length;

            const paperEnd = paperMatches[j + 1]
                ? paperMatches[j + 1].index
                : studentBlock.length;

            let paperName = studentBlock
                .slice(paperStart, paperEnd)
                .replace(/[,;\s]+$/g, "")
                .replace(/\s+/g, " ")
                .trim();

            // The next student's SL number can appear
            // at the end of the previous student's paper.
            if (j === paperMatches.length - 1) {
                paperName = paperName.replace(
                    /\s+\d+\s*$/,
                    ""
                ).trim();
            }

            papers.push({
                paperCode: paper[1].replace(/\s+/g, " ").trim(),
                paperName
            });
        }

        // ----------------------------------
        // STUDENT NAME
        // ----------------------------------

        const firstPaperPosition =
            paperMatches.length > 0
                ? paperMatches[0].index
                : studentBlock.length;

        const name = studentBlock
            .slice(0, firstPaperPosition)
            .replace(/\b\d+\b/g, "")
            .replace(/\s+/g, " ")
            .trim();

        students.push({

            slNo: i + 1,

            registerNumber,

            name,

            papers,

            needsReview:
                !name ||
                papers.length === 0 ||
                papers.some(
                    paper =>
                        !paper.paperCode ||
                        !paper.paperName
                )

        });
    }

    return {
        metadata,
        students,
        totalStudents: students.length
    };
};

module.exports = parseNominalRoll;