// ==========================================
// SmartSeat
// Nominal Roll Manager
// ==========================================

console.log("Nominal Roll JS Loaded");

const API_URL = "http://localhost:5000/api/exams";

let rolls = [];
let currentStudents = [];
let currentExam = "";
let currentExamName = "";
let currentExamData = null;
let pendingFileCount = 0;
let currentSupplementaryRollId = null;
let supplementaryDrafts = [];
let currentSupplementaryDraftIds = [];

// ==========================================
// DOM READY
// ==========================================

document.addEventListener("DOMContentLoaded", () => {

    console.log("Nominal Roll Page Loaded");

    loadRolls();
    loadSupplementaryDrafts();

    const examSelect = document.getElementById("examSelect");
    const importBtn = document.getElementById("importBtn");
    const searchStudent = document.getElementById("searchStudent");
    const exportExcelBtn = document.getElementById("exportExcelBtn");
    const clearRollBtn = document.getElementById("clearRollBtn");
    const downloadSampleBtn = document.getElementById("downloadSampleBtn");
    const uploadExcelBtn = document.getElementById("uploadExcelBtn");
    const excelFiles = document.getElementById("excelFiles");

    // ======================================
    // IMPORT
    // ======================================

    importBtn.addEventListener(
    "click",
    uploadSupplementaryPDF
);


    // ======================================
    // SEARCH
    // ======================================

    searchStudent.addEventListener(
        "input",
        searchStudents
    );


    // ======================================
    // EXPORT
    // ======================================

    exportExcelBtn.addEventListener(
        "click",
        exportExcel
    );


    // ======================================
    // CLEAR
    // ======================================

    clearRollBtn.addEventListener(
        "click",
        clearCurrentRoll
    );


    // ======================================
    // SAMPLE
    // ======================================

    downloadSampleBtn.addEventListener(
        "click",
        downloadSample
    );


    // ======================================
    // UPLOAD BUTTON
    // ======================================

    uploadExcelBtn.addEventListener(
        "click",
        () => {

            excelFiles.click();

        }
    );

});


// ==========================================
// GET TOKEN
// ==========================================

function getToken() {

    return localStorage.getItem("token");

}


// ==========================================
// LOAD EXAMS
// ==========================================

async function loadExams() {

    const examSelect =
        document.getElementById("examSelect");


    if (!examSelect) {

        console.error("examSelect not found");

        return;

    }


    try {

        const token = getToken();


        const response =
            await fetch(API_URL, {

                method: "GET",

                headers: {

                    "Content-Type":
                        "application/json",

                    ...(token
                        ? {
                            Authorization:
                                `Bearer ${token}`
                        }
                        : {})

                }

            });


        const data =
            await response.json();


        console.log(
            "Exams API Response:",
            response.status,
            data
        );


        if (!response.ok) {

            throw new Error(
                data.message ||
                `Failed to load exams: ${response.status}`
            );

        }


        let exams = [];


        if (Array.isArray(data)) {

            exams = data;

        }

        else if (Array.isArray(data.exams)) {

            exams = data.exams;

        }

        else if (Array.isArray(data.data)) {

            exams = data.data;

        }

        else if (Array.isArray(data.results)) {

            exams = data.results;

        }


        // Store globally
        window.smartSeatExams = exams;


        populateExamSelect(exams);


        console.log(
            `${exams.length} examinations loaded.`
        );

    }

    catch (error) {

        console.error(
            "Load exams error:",
            error
        );


        if (
            typeof AlertManager !==
            "undefined"
        ) {

            AlertManager.error(
                "Unable to Load Exams",
                error.message ||
                "Could not load examinations."
            );

        }

        else {

            Swal.fire(
                "Error",
                "Could not load examinations.",
                "error"
            );

        }

    }

}


// ==========================================
// POPULATE EXAM DROPDOWN
// ==========================================

function populateExamSelect(exams) {

    const examSelect =
        document.getElementById("examSelect");


    examSelect.innerHTML = `

        <option value="">
            Choose Examination
        </option>

    `;


    exams.forEach(exam => {

        const option =
            document.createElement("option");


        option.value =
            exam._id;


        option.textContent =
            `${exam.examName || "Unnamed Exam"} - Semester ${exam.semester || "-"}`;


        examSelect.appendChild(option);

    });


    console.log(
        "Exam dropdown populated."
    );

}


// ==========================================
// LOAD SAVED ROLLS
// ==========================================

function loadRolls() {

    try {

        rolls =
            JSON.parse(
                localStorage.getItem(
                    "nominalRolls"
                )
            ) || [];


        if (!Array.isArray(rolls)) {

            rolls = [];

        }

    }

    catch (error) {

        console.error(
            "Unable to load nominal rolls:",
            error
        );

        rolls = [];

    }


    updateFileCount();

}

// ==========================================
// UPDATE FILE COUNT
// ==========================================

function updateFileCount() {

    const totalFiles = document.getElementById("totalFiles");

    if (!totalFiles) return;

    totalFiles.textContent = supplementaryDrafts.length;

}

// ==========================================
// RENDER STUDENTS
// ==========================================

function renderStudents(
    data = currentStudents
) {

    const studentTable =
        document.getElementById(
            "studentTable"
        );


    if (!studentTable) return;


    studentTable.innerHTML = "";


    if (
        !data ||
        data.length === 0
    ) {

        studentTable.innerHTML = `

            <tr>

                <td
                    colspan="6"
                    class="text-center py-4">

                    <i class="bi bi-people fs-3 d-block mb-2"></i>

                    No Students Imported

                </td>

            </tr>

        `;


        updateStatistics();

        return;

    }


    data.forEach(student => {

        const row =
            document.createElement("tr");


        row.innerHTML = `

            <td>
                <strong>
                    ${escapeHTML(student.regNo || "-")}
                </strong>
            </td>

            <td>
                ${escapeHTML(student.name || "-")}
            </td>

            <td>
                ${escapeHTML(student.department || "-")}
            </td>

            <td>
                ${escapeHTML(student.semester || "-")}
            </td>

            <td>
                ${escapeHTML(currentExamName || "-")}
            </td>

            <td>

                <button
                    class="btn btn-sm btn-danger delete-student-btn"
                    data-reg="${escapeHTML(student.regNo || "")}">

                    <i class="bi bi-trash-fill"></i>

                </button>

            </td>

        `;


        studentTable.appendChild(row);

    });


    // Attach delete events
    document
        .querySelectorAll(".delete-student-btn")
        .forEach(button => {

            button.addEventListener(
                "click",
                () => {

                    deleteStudent(
                        button.dataset.reg
                    );

                }
            );

        });


    updateStatistics();

}


// ==========================================
// ESCAPE HTML
// ==========================================

function escapeHTML(value) {

    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");

}


// ==========================================
// STATISTICS
// ==========================================

function updateStatistics() {

    const total =
        currentStudents.length;


    const departments =
        new Set(

            currentStudents
                .map(
                    student =>
                        String(
                            student.department || ""
                        ).trim()
                )
                .filter(Boolean)

        );


    const semesters =
        new Set(

            currentStudents
                .map(
                    student =>
                        String(
                            student.semester || ""
                        ).trim()
                )
                .filter(Boolean)

        );


    const totalStudents =
        document.getElementById(
            "totalStudents"
        );

    const totalDepartments =
        document.getElementById(
            "totalDepartments"
        );

    const totalSemesters =
        document.getElementById(
            "totalSemesters"
        );

    const summaryStudents =
        document.getElementById(
            "summaryStudents"
        );

    const summaryDepartments =
        document.getElementById(
            "summaryDepartments"
        );

    const summarySemesters =
        document.getElementById(
            "summarySemesters"
        );

    const summaryExam =
        document.getElementById(
            "summaryExam"
        );


    if (totalStudents)
        totalStudents.textContent = total;


    if (totalDepartments)
        totalDepartments.textContent =
            departments.size;


    if (totalSemesters)
        totalSemesters.textContent =
            semesters.size;


    if (summaryStudents)
        summaryStudents.textContent =
            total;


    if (summaryDepartments)
        summaryDepartments.textContent =
            departments.size;


    if (summarySemesters)
        summarySemesters.textContent =
            semesters.size;


    if (summaryExam)
        summaryExam.textContent =
            currentExamName || "-";

}

// ==========================================
// UPLOAD MULTIPLE SUPPLEMENTARY PDFS
// ==========================================

async function uploadSupplementaryPDF() {

    const fileInput =
        document.getElementById("excelFiles");

    const importBtn =
        document.getElementById("importBtn");

    const files =
        Array.from(fileInput.files || []);

    if (!files.length) {
        showWarning(
            "No PDF Selected",
            "Please select at least one PDF."
        );
        return;
    }

    const token = getToken();

    if (!token) {
        showWarning(
            "Login Required",
            "Please log in again."
        );
        return;
    }

    const invalidFile = files.find(file =>
        !file.name.toLowerCase().endsWith(".pdf")
    );

    if (invalidFile) {
        showWarning(
            "Invalid File",
            `${invalidFile.name} is not a PDF.`
        );
        return;
    }

    const oversizedFile = files.find(file =>
        file.size > 15 * 1024 * 1024
    );

    if (oversizedFile) {
        showWarning(
            "File Too Large",
            `${oversizedFile.name} exceeds 15 MB.`
        );
        return;
    }

    let successfulUploads = 0;
    let failedUploads = [];

    try {

        importBtn.disabled = true;

        for (let i = 0; i < files.length; i++) {

            const file = files[i];

            importBtn.innerHTML =
                `Processing ${i + 1}/${files.length}...`;

            const formData = new FormData();

            formData.append("pdf", file);

            const response = await fetch(
                "http://localhost:5000/api/supplementary-nominal-rolls/upload",
                {
                    method: "POST",
                    headers: {
                        Authorization: `Bearer ${token}`
                    },
                    body: formData
                }
            );

            const result = await response.json();

            if (!response.ok || !result.success) {
                failedUploads.push(
                    `${file.name}: ${result.message || "Upload failed"}`
                );
                continue;
            }

            const roll = result.nominalRoll;

            // Keep each draft separate in MongoDB.
            const draft = {
                id: String(roll.id || roll._id),
                fileName: file.name,
                examination: roll.examination,
                semester: roll.semester,
                admissionBatch: roll.admissionBatch,
                programme: roll.programme,
                status: roll.status
            };

            // Avoid adding the same draft twice.
            const alreadyExists =
                supplementaryDrafts.some(
                    item => item.id === draft.id
                );

            if (!alreadyExists) {
                supplementaryDrafts.push(draft);
            }

            successfulUploads++;

        }

        // Save draft references so they survive refresh.
        localStorage.setItem(
            "supplementaryDrafts",
            JSON.stringify(supplementaryDrafts)
        );

        // Load all uploaded drafts from MongoDB.
        await loadSupplementaryDrafts();

        fileInput.value = "";

        await Swal.fire({
            icon: failedUploads.length ? "warning" : "success",
            title: "PDF Processing Finished",
            html: `
                <p><strong>Successfully processed:</strong>
                    ${successfulUploads}
                </p>
                <p><strong>Failed:</strong>
                    ${failedUploads.length}
                </p>
                ${
                    failedUploads.length
                    ? `<hr><p class="text-danger">${failedUploads.join("<br>")}</p>`
                    : ""
                }
            `,
            confirmButtonText: "View Students"
        });

    } catch (error) {

        console.error(
            "Supplementary upload error:",
            error
        );

        showError(
            "Upload Error",
            error.message
        );

    } finally {

        importBtn.disabled = false;

        importBtn.innerHTML =
            '<i class="bi bi-upload"></i> Process PDF';

    }
}


// ==========================================
// LOAD ALL SUPPLEMENTARY DRAFTS
// ==========================================

async function loadSupplementaryDrafts() {
    const token = getToken();

    if (!token) return;

    try {
        const response = await fetch(
            "http://localhost:5000/api/supplementary-nominal-rolls/drafts",
            {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(result.message || "Unable to load drafts");
        }

        supplementaryDrafts = result.drafts || [];

        localStorage.setItem(
            "supplementaryDrafts",
            JSON.stringify(
                supplementaryDrafts.map(draft => ({
                    id: String(draft._id)
                }))
            )
        );

        // Show all supplementary drafts independently
        // of date-wise examinations.
        const matchingDrafts = supplementaryDrafts;

        currentSupplementaryDraftIds = matchingDrafts.map(
    draft => String(draft._id)
);

        // Merge duplicate register numbers.
        const studentMap = new Map();

        matchingDrafts.forEach(roll => {
            (roll.extractedStudents || []).forEach(student => {
                const regNo = String(
    student.registerNumber || ""
).trim().toUpperCase();

if (!regNo) return;

// Keep students from different departments separate.
const department = String(
    roll.department || roll.programme || ""
).trim().toUpperCase();

const studentKey = `${department}::${regNo}`;

if (!studentMap.has(studentKey)) {
                    studentMap.set(studentKey, {
                        regNo,
                        name: student.name || "",
                        department: roll.department || roll.programme || "",
                        semester: roll.semester || "",
                        papers: [...(student.papers || [])],
                        needsReview: !!student.needsReview,
                        reviewReasons: [...(student.reviewReasons || [])],
                        nominalRollIds: [String(roll._id)],
                        studentIds: [String(student._id)]
                    });
                } else {
                    const existing = studentMap.get(studentKey);

                    // Merge papers without duplicates.
                    const papers = [
                        ...existing.papers,
                        ...(student.papers || [])
                    ];

                    existing.papers = [
                        ...new Map(
                            papers.map(paper => [
                                JSON.stringify(paper),
                                paper
                            ])
                        ).values()
                    ];

                    existing.nominalRollIds.push(String(roll._id));
                    existing.studentIds.push(String(student._id));

                    existing.needsReview =
                        existing.needsReview || !!student.needsReview;

                    existing.reviewReasons = [
                        ...new Set([
                            ...existing.reviewReasons,
                            ...(student.reviewReasons || [])
                        ])
                    ];
                }
            });
        });

        currentStudents = Array.from(studentMap.values());

        currentSupplementaryRollId =
            matchingDrafts.length
                ? String(matchingDrafts[0]._id)
                : null;

        updateFileCount();
        renderStudents();

        console.log("Matching drafts:", matchingDrafts.length);
        console.log("Unique supplementary students:", currentStudents.length);

    } catch (error) {
        console.error("Draft loading error:", error);
        showError("Loading Failed", error.message);
    }
}

// ==========================================
// IMPORT EXCEL FILES
// ==========================================

async function importExcelFiles() {

    const examSelect =
        document.getElementById(
            "examSelect"
        );


    const excelFiles =
        document.getElementById(
            "excelFiles"
        );


    // ======================================
    // CHECK EXAM
    // ======================================

    if (!examSelect.value) {

        showWarning(
            "Select Examination",
            "Please choose an examination first."
        );

        return;

    }


    // ======================================
    // CHECK FILE
    // ======================================

    if (
        !excelFiles.files ||
        excelFiles.files.length === 0
    ) {

        showWarning(
            "No Files",
            "Please choose one or more Excel files."
        );

        return;

    }


    let importedCount = 0;
    let duplicateCount = 0;
    pendingFileCount =
    excelFiles.files.length;

    try {

        // ==================================
        // READ ALL FILES
        // ==================================

        for (
    const file of excelFiles.files
) {

    console.log(
        "Reading:",
        file.name
    );

    uploadedFileCount++;


            const students =
                await readExcelFile(file);


            students.forEach(student => {

                if (!student.regNo) {

                    return;

                }


                const normalizedReg =
                    student.regNo
                        .toLowerCase()
                        .trim();


                const exists =
                    currentStudents.some(
                        existing =>
                            String(
                                existing.regNo || ""
                            )
                            .toLowerCase()
                            .trim() ===
                            normalizedReg
                    );


                if (exists) {

                    duplicateCount++;

                    return;

                }


                currentStudents.push({

                    regNo:
                        student.regNo,

                    name:
                        student.name,

                    department:
                        student.department,

                    semester:
                        student.semester

                });


                importedCount++;

            });

        }


        // ==================================
        // SAVE
        // ==================================

        saveCurrentRoll();


        // Clear file input
        excelFiles.value = "";


        // ==================================
        // SUCCESS MESSAGE
        // ==================================

        let message =
            `${importedCount} new student(s) imported.`;


        if (duplicateCount > 0) {

            message +=
                ` ${duplicateCount} duplicate(s) skipped.`;

        }


        showSuccess(
            "Import Successful",
            message
        );

    }

    catch (error) {

        console.error(
            "Excel import error:",
            error
        );


        showError(
            "Import Failed",
            error.message ||
            "Unable to import Excel file."
        );

    }

}

// ==========================================
// SAVE CURRENT ROLL
// ==========================================

function saveCurrentRoll() {

    const examSelect =
        document.getElementById(
            "examSelect"
        );

    const examId =
        examSelect.value;

    if (!examId) {
        return;
    }

    const selectedOption =
        examSelect.options[
            examSelect.selectedIndex
        ];

    const examName =
        selectedOption
            ? selectedOption.textContent.trim()
            : "Unnamed Exam";

    const index =
        rolls.findIndex(
            roll =>
                String(roll.examId) ===
                String(examId)
        );

    const existingRoll =
        index !== -1
            ? rolls[index]
            : null;

    const roll = {

        examId:
            examId,

        exam:
            examName,

        importedOn:
            new Date().toISOString(),

        fileCount:
            Number(
                existingRoll?.fileCount || 0
            ) +
            Number(
                pendingFileCount || 0
            ),

        students:
            [...currentStudents]

    };

    if (index === -1) {

        rolls.push(roll);

    }

    else {

        rolls[index] = roll;

    }

    // Reset pending count
    pendingFileCount = 0;

    localStorage.setItem(
        "nominalRolls",
        JSON.stringify(rolls)
    );

    updateFileCount();

    renderStudents();

    // ======================================
    // ACTIVITY
    // ======================================

    if (
        typeof ActivityManager !==
        "undefined"
    ) {

        ActivityManager.addActivity(
            `Nominal Roll Updated : ${examName}`
        );

    }

}

// ==========================================
// READ EXCEL FILE
// ==========================================

function readExcelFile(file) {

    return new Promise(
        (resolve, reject) => {

            const reader =
                new FileReader();


            reader.onload =
                function(event) {

                    try {

                        const workbook =
                            XLSX.read(
                                new Uint8Array(
                                    event.target.result
                                ),
                                {
                                    type: "array"
                                }
                            );


                        if (
                            !workbook.SheetNames ||
                            workbook.SheetNames.length === 0
                        ) {

                            throw new Error(
                                "Excel file contains no worksheets."
                            );

                        }


                        const sheet =
                            workbook.Sheets[
                                workbook.SheetNames[0]
                            ];


                        const rows =
                            XLSX.utils.sheet_to_json(
                                sheet,
                                {
                                    defval: ""
                                }
                            );


                        if (
                            !rows ||
                            rows.length === 0
                        ) {

                            throw new Error(
                                `No student data found in ${file.name}.`
                            );

                        }


                        const students =
                            rows.map(row => {

                                return {

                                    regNo:
    getExcelValue(
        row,
        [
            "Register No",
            "Register No.",
            "Reg No",
            "Reg No.",
            "Register Number",
            "Register Number.",
            "RegisterNo",
            "RegNo",
            "Register",
            "REG.NO",
            "REGISTER NO",
            "Register Name"
        ]
    ),

                                    name:
                                        getExcelValue(
                                            row,
                                            [
                                                "Student Name",
                                                "Name",
                                                "StudentName"
                                            ]
                                        ),

                                    department:
                                        getExcelValue(
                                            row,
                                            [
                                                "Department",
                                                "Dept"
                                            ]
                                        ),

                                    semester:
                                        getExcelValue(
                                            row,
                                            [
                                                "Semester",
                                                "Sem"
                                            ]
                                        )

                                };

                            });


                        resolve(students);

                    }

                    catch (error) {

                        reject(error);

                    }

                };


            reader.onerror =
                () => {

                    reject(
                        new Error(
                            `Unable to read ${file.name}.`
                        )
                    );

                };


            reader.readAsArrayBuffer(file);

        }
    );

}


// ==========================================
// GET EXCEL VALUE
// ==========================================

function getExcelValue(
    row,
    possibleNames
) {

    for (
        const name of possibleNames
    ) {

        if (
            row[name] !== undefined &&
            row[name] !== null &&
            String(row[name]).trim() !== ""
        ) {

            return String(
                row[name]
            ).trim();

        }

    }


    // Case-insensitive fallback
    const keys =
        Object.keys(row);


    for (
        const wanted of possibleNames
    ) {

        const found =
            keys.find(
                key =>
                    key
                        .toLowerCase()
                        .replace(/\s/g, "") ===
                    wanted
                        .toLowerCase()
                        .replace(/\s/g, "")
            );


        if (found) {

            return String(
                row[found]
            ).trim();

        }

    }


    return "";

}


// ==========================================
// SEARCH STUDENTS
// ==========================================

function searchStudents() {

    const keyword =
        document
            .getElementById(
                "searchStudent"
            )
            .value
            .toLowerCase()
            .trim();


    if (!keyword) {

        renderStudents();

        return;

    }


    const filtered =
        currentStudents.filter(
            student => {

                return (

                    String(
                        student.regNo || ""
                    )
                    .toLowerCase()
                    .includes(keyword)

                    ||

                    String(
                        student.name || ""
                    )
                    .toLowerCase()
                    .includes(keyword)

                    ||

                    String(
                        student.department || ""
                    )
                    .toLowerCase()
                    .includes(keyword)

                    ||

                    String(
                        student.semester || ""
                    )
                    .toLowerCase()
                    .includes(keyword)

                );

            }
        );


    renderStudents(filtered);

}


// ==========================================
// DELETE STUDENT
// ==========================================

async function deleteStudent(regNo) {

    const result =
        await Swal.fire({

            title:
                "Delete Student?",

            text:
                "This student will be removed from this nominal roll.",

            icon:
                "warning",

            showCancelButton:
                true,

            confirmButtonText:
                "Delete",

            cancelButtonText:
                "Cancel",

            confirmButtonColor:
                "#EF4444"

        });


    if (
        !result.isConfirmed
    ) {

        return;

    }


    currentStudents =
        currentStudents.filter(
            student =>
                String(
                    student.regNo
                ) !==
                String(regNo)
        );


    saveCurrentRoll();


    showSuccess(
        "Deleted",
        "Student removed from nominal roll."
    );

}


// ==========================================
// CLEAR CURRENT ROLL
// ==========================================

async function clearCurrentRoll() {

    if (currentSupplementaryDraftIds.length === 0) {
        showWarning(
            "No Drafts Found",
            "There are no unconfirmed supplementary drafts to delete."
        );
        return;
    }

    const result = await Swal.fire({
        title: "Permanently Clear Roll?",
        html: `
            <p>All students from the selected supplementary drafts will be removed.</p>
            <p><strong>${currentSupplementaryDraftIds.length} PDF drafts</strong> will be deleted.</p>
            <p class="text-danger">This action cannot be undone.</p>
        `,
        icon: "warning",
        showCancelButton: true,
        confirmButtonText: "Delete Permanently",
        cancelButtonText: "Cancel",
        confirmButtonColor: "#EF4444"
    });

    if (!result.isConfirmed) return;

    const token = getToken();

    try {
        const response = await fetch(
            "http://localhost:5000/api/supplementary-nominal-rolls/drafts",
            {
                method: "DELETE",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    ids: currentSupplementaryDraftIds
                })
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.message || "Unable to delete drafts."
            );
        }

        if (data.deletedIds?.length) {

            const deletedSet = new Set(
                data.deletedIds.map(String)
            );

            supplementaryDrafts = supplementaryDrafts.filter(
                draft => !deletedSet.has(String(draft._id))
            );

            currentSupplementaryDraftIds =
                currentSupplementaryDraftIds.filter(
                    id => !deletedSet.has(String(id))
                );

            // Keep legacy Excel rolls separate.
            rolls = rolls.filter(
                roll => String(roll.examId) !== String(currentExam)
            );

            localStorage.setItem(
                "nominalRolls",
                JSON.stringify(rolls)
            );

            currentStudents = [];

            localStorage.setItem(
                "supplementaryDrafts",
                JSON.stringify(
                    supplementaryDrafts.map(draft => ({
                        id: String(draft._id)
                    }))
                )
            );

            updateFileCount();
            renderStudents();
        }

        await Swal.fire({
            icon: data.failed?.length ? "warning" : "success",
            title: data.failed?.length
                ? "Partially Deleted"
                : "Roll Cleared",
            text: data.message
        });

        if (data.failed?.length) {
            console.error("Draft deletion failures:", data.failed);
        }

        if (typeof ActivityManager !== "undefined") {
            ActivityManager.addActivity(
                "Supplementary Drafts Cleared"
            );
        }

        // Refresh remaining drafts from MongoDB.
        await loadSupplementaryDrafts();

    } catch (error) {
        console.error("Clear roll error:", error);

        showError(
            "Deletion Failed",
            error.message
        );
    }
}
// ==========================================
// EXPORT EXCEL
// ==========================================

function exportExcel() {

    if (
        currentStudents.length === 0
    ) {

        showWarning(
            "No Data",
            "There are no students to export."
        );

        return;

    }


    const rows =
        currentStudents.map(
            student => ({

                "Register No":
                    student.regNo || "",

                "Student Name":
                    student.name || "",

                "Department":
                    student.department || "",

                "Semester":
                    student.semester || "",

                "Exam":
                    currentExamName || ""

            })
        );


    const worksheet =
        XLSX.utils.json_to_sheet(
            rows
        );


    const workbook =
        XLSX.utils.book_new();


    XLSX.utils.book_append_sheet(
        workbook,
        worksheet,
        "Nominal Roll"
    );


    const safeName =
        (
            currentExamName ||
            "Exam"
        )
        .replace(
            /[\\/:*?"<>|]/g,
            "_"
        );


    XLSX.writeFile(
        workbook,
        `${safeName}-NominalRoll.xlsx`
    );


    showSuccess(
        "Export Complete",
        "Nominal roll exported successfully."
    );

}


// ==========================================
// DOWNLOAD SAMPLE
// ==========================================

function downloadSample() {

    const sample = [

        {

            "Register No":
                "BCA24001",

            "Student Name":
                "Rahul",

            "Department":
                "BCA",

            "Semester":
                "4"

        },

        {

            "Register No":
                "BCOM24001",

            "Student Name":
                "Aisha",

            "Department":
                "BCom",

            "Semester":
                "4"

        },

        {

            "Register No":
                "BCA24002",

            "Student Name":
                "Arjun",

            "Department":
                "BCA",

            "Semester":
                "4"

        }

    ];


    const worksheet =
        XLSX.utils.json_to_sheet(
            sample
        );


    const workbook =
        XLSX.utils.book_new();


    XLSX.utils.book_append_sheet(
        workbook,
        worksheet,
        "Students"
    );


    XLSX.writeFile(
        workbook,
        "NominalRollSample.xlsx"
    );


    showSuccess(
        "Sample Downloaded",
        "Sample Excel file has been generated."
    );

}


// ==========================================
// ALERT HELPERS
// ==========================================

function showSuccess(
    title,
    message
) {

    if (
        typeof AlertManager !==
        "undefined"
    ) {

        AlertManager.success(
            title,
            message
        );

    }

    else {

        Swal.fire(
            title,
            message,
            "success"
        );

    }

}


// ==========================================
// WARNING
// ==========================================

function showWarning(
    title,
    message
) {

    if (
        typeof AlertManager !==
        "undefined"
    ) {

        AlertManager.warning(
            title,
            message
        );

    }

    else {

        Swal.fire(
            title,
            message,
            "warning"
        );

    }

}


// ==========================================
// ERROR
// ==========================================

function showError(
    title,
    message
) {

    if (
        typeof AlertManager !==
        "undefined"
    ) {

        AlertManager.error(
            title,
            message
        );

    }

    else {

        Swal.fire(
            title,
            message,
            "error"
        );

    }

}


// ==========================================
// DEBUG HELPER
// ==========================================

function debugNominalRoll() {

    console.log(
        "=============================="
    );

    console.log(
        "Current Exam ID:",
        currentExam
    );

    console.log(
        "Current Exam Name:",
        currentExamName
    );

    console.log(
        "Current Exam Data:",
        currentExamData
    );

    console.log(
        "Current Students:",
        currentStudents
    );

    console.log(
        "All Rolls:",
        rolls
    );

    console.log(
        "=============================="
    );

}


// ==========================================
// MAKE FUNCTIONS AVAILABLE GLOBALLY
// ==========================================

window.deleteStudent =
    deleteStudent;

window.debugNominalRoll =
    debugNominalRoll;