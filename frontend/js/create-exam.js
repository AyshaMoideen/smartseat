// ==========================================
// SmartSeat - Create Examination
// Multi-Batch / Multi-Semester Version
// ==========================================

console.log("Create Exam JS Loaded");


// ==========================================
// API
// ==========================================

const API_BASE =
    window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1"
        ? "http://localhost:5000"
        : "";

const API_URL = `${API_BASE}/api/exams`;
const BATCH_API_URL = `${API_BASE}/api/batches`;

let exams = [];
let batches = [];


// ==========================================
// DEPARTMENTS
// ==========================================

const DEPARTMENTS = [
    "BBA.TTM",
    "BBA.AVH",
    "BBA.HA",
    "BCOM.CA",
    "BCOM.CP",
    "BCA",
    "BA.ENG"
];

const SUPPLEMENTARY_DEPARTMENTS = [
    "BCOM",
    "BCOM.CA",
    "BCOM.CP",
    "BBA.TTM",
    "BBA.AVH",
    "BCA",
    "BA.ENG"
];

const SEMESTERS = [1, 2, 3, 4, 5, 6];


// ==========================================
// DOM READY
// ==========================================

document.addEventListener("DOMContentLoaded", async () => {

    console.log("Create Exam Page Loaded");

    await loadBatches();

    await loadExams();

    initializeBatchSemesterRows();

    initializeDepartmentRows();

    const examTypeSelect = document.getElementById("examType");
const addSupplementaryPaperBtn = document.getElementById(
    "addSupplementaryPaperBtn"
);

if (examTypeSelect) {
    examTypeSelect.addEventListener(
        "change",
        handleExamTypeChange
    );
}

if (addSupplementaryPaperBtn) {
    addSupplementaryPaperBtn.addEventListener(
        "click",
        addSupplementaryPaperRow
    );
}

    const addBatchSemesterBtn =
        document.getElementById("addBatchSemesterBtn");

    if (addBatchSemesterBtn) {

        addBatchSemesterBtn.addEventListener(
            "click",
            () => {

                createBatchSemesterRow();

                refreshSubjectBatchSemesterOptions();

            }
        );

    }


    document
        .getElementById("addDepartmentBtn")
        .addEventListener(
            "click",
            addDepartmentRow
        );


    document
        .getElementById("saveExamBtn")
        .addEventListener(
            "click",
            saveExam
        );


    document
        .getElementById("searchExam")
        .addEventListener(
            "input",
            searchExams
        );


    document
        .getElementById("exportExamBtn")
        .addEventListener(
            "click",
            exportExams
        );


    document
        .getElementById("clearExamBtn")
        .addEventListener(
            "click",
            clearAllExams
        );


    document
        .getElementById("clearExamBtnBottom")
        .addEventListener(
            "click",
            clearAllExams
        );

});


// ==========================================
// TOKEN
// ==========================================

function getToken() {

    return localStorage.getItem("token");

}


// ==========================================
// AUTH HEADERS
// ==========================================

function getHeaders() {

    const token = getToken();

    return {

        "Content-Type": "application/json",

        ...(token
            ? {
                Authorization:
                    `Bearer ${token}`
            }
            : {})

    };

}


// ==========================================
// ESCAPE HTML
// ==========================================

function escapeHTML(value) {

    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");

}


// ==========================================
// LOAD BATCHES
// ==========================================

async function loadBatches() {

    try {

        const response =
            await fetch(
                BATCH_API_URL,
                {
                    method: "GET",
                    headers: getHeaders()
                }
            );


        const data =
            await response.json();


        if (!response.ok) {

            throw new Error(
                data.message ||
                "Unable to load batches."
            );

        }


        if (Array.isArray(data)) {

            batches = data;

        }

        else if (
            Array.isArray(data.batches)
        ) {

            batches = data.batches;

        }

        else if (
            Array.isArray(data.data)
        ) {

            batches = data.data;

        }

        else {

            batches = [];

        }


        console.log(
            "Batches loaded:",
            batches
        );

    }

    catch (error) {

        console.error(
            "Load batches error:",
            error
        );


        Swal.fire(
            "Unable to Load Batches",
            error.message,
            "error"
        );

    }

}


// ==========================================
// BATCH NAME
// ==========================================

function getBatchName(batchId) {

    const batch =
        batches.find(
            item =>
                String(item._id) ===
                String(batchId)
        );


    return batch
        ? batch.batchName
        : "Unknown Batch";

}


// ==========================================
// INITIAL BATCH / SEMESTER ROW
// ==========================================

function initializeBatchSemesterRows() {

    const container =
        document.getElementById(
            "participatingBatchSemesterContainer"
        );


    if (!container) return;


    container.innerHTML = "";


    createBatchSemesterRow();

}


// ==========================================
// CREATE BATCH / SEMESTER ROW
// ==========================================

function createBatchSemesterRow(
    selectedBatch = "",
    selectedSemester = ""
) {

    const container =
        document.getElementById(
            "participatingBatchSemesterContainer"
        );


    if (!container) return;


    const row =
        document.createElement("div");


    row.className =
        "row g-2 align-items-end mb-2 participating-batch-semester-row";


    row.innerHTML = `

        <div class="col-md-5">

            <label class="form-label">
                Batch
            </label>

            <select
                class="form-select participating-batch">

                <option value="">
                    Select Batch
                </option>

                ${batches.map(batch => `

                    <option
                        value="${escapeHTML(batch._id)}"
                        ${
                            String(selectedBatch) ===
                            String(batch._id)
                                ? "selected"
                                : ""
                        }>

                        ${escapeHTML(
                            batch.batchName
                        )}

                    </option>

                `).join("")}

            </select>

        </div>


        <div class="col-md-5">

            <label class="form-label">
                Semester
            </label>

            <select
                class="form-select participating-semester">

                <option value="">
                    Select Semester
                </option>

                ${SEMESTERS.map(semester => `

                    <option
                        value="${semester}"
                        ${
                            Number(selectedSemester) ===
                            semester
                                ? "selected"
                                : ""
                        }>

                        Semester ${semester}

                    </option>

                `).join("")}

            </select>

        </div>


        <div class="col-md-2">

            <button
                type="button"
                class="btn btn-outline-danger w-100 remove-batch-semester-btn">

                <i class="bi bi-trash"></i>

            </button>

        </div>

    `;


    container.appendChild(row);


    row
        .querySelector(
            ".remove-batch-semester-btn"
        )
        .addEventListener(
            "click",
            () => {

                const rows =
                    document.querySelectorAll(
                        ".participating-batch-semester-row"
                    );


                if (rows.length === 1) {

                    Swal.fire(
                        "Cannot Remove",
                        "At least one batch and semester is required.",
                        "warning"
                    );

                    return;

                }


                row.remove();

                refreshSubjectBatchSemesterOptions();

            }
        );


    row
        .querySelector(
            ".participating-batch"
        )
        .addEventListener(
            "change",
            refreshSubjectBatchSemesterOptions
        );


    row
        .querySelector(
            ".participating-semester"
        )
        .addEventListener(
            "change",
            refreshSubjectBatchSemesterOptions
        );

}


// ==========================================
// GET PARTICIPATING BATCH / SEMESTERS
// ==========================================

function getParticipatingSemesters() {

    const rows =
        document.querySelectorAll(
            ".participating-batch-semester-row"
        );


    const result = [];


    rows.forEach(row => {

        const batch =
            row.querySelector(
                ".participating-batch"
            )?.value || "";


        const semester =
            row.querySelector(
                ".participating-semester"
            )?.value || "";


        if (batch && semester) {

            result.push({

                batch,

                semester:
                    Number(semester)

            });

        }

    });


    return result;

}


// ==========================================
// CHECK DUPLICATES
// ==========================================

function hasDuplicateParticipatingSemesters() {

    const selected =
        getParticipatingSemesters();


    const combinations =
        new Set();


    for (
        const item
        of selected
    ) {

        const key =
            `${item.batch}_${item.semester}`;


        if (
            combinations.has(key)
        ) {

            return true;

        }


        combinations.add(key);

    }


    return false;

}


// ==========================================
// INITIAL DEPARTMENT ROW
// ==========================================

function initializeDepartmentRows() {

    const container =
        document.getElementById(
            "departmentSubjectsContainer"
        );


    if (!container) return;


    container.innerHTML = "";


    addDepartmentRow();

}

// ==========================================
// EXAM TYPE
// ==========================================

function handleExamTypeChange() {

    const examType = document.getElementById("examType").value;

    const section = document.getElementById(
        "supplementaryPapersSection"
    );

    const container = document.getElementById(
        "supplementaryPapersContainer"
    );

    if (examType === "Semester") {

        section.style.display = "block";

        if (container.children.length === 0) {
            addSupplementaryPaperRow();
        }

    } else {

        section.style.display = "none";
        container.innerHTML = "";

    }
}


// ==========================================
// ADD SUPPLEMENTARY PAPER ROW
// ==========================================

function addSupplementaryPaperRow(selectedData = {}) {

    const container = document.getElementById(
        "supplementaryPapersContainer"
    );

    const row = document.createElement("div");

    row.className =
        "row g-2 align-items-end mb-3 supplementary-paper-row";

    row.innerHTML = `

        <div class="col-md-2">

            <label class="form-label">Paper Code</label>

            <input
                type="text"
                class="form-control supplementary-paper-code"
                placeholder="BCAR014"
                value="${escapeHTML(selectedData.paperCode || "")}">

        </div>

        <div class="col-md-4">

            <label class="form-label">Paper Name</label>

            <input
                type="text"
                class="form-control supplementary-paper-name"
                placeholder="Database Management"
                value="${escapeHTML(selectedData.paperName || "")}">

        </div>

        <div class="col-md-3">

            <label class="form-label">Department</label>

            <select class="form-select supplementary-paper-department">

                <option value="">Select Department</option>

                ${SUPPLEMENTARY_DEPARTMENTS.map(department => `
                    <option
                        value="${escapeHTML(department)}"
                        ${selectedData.department === department ? "selected" : ""}>
                        ${escapeHTML(department)}
                    </option>
                `).join("")}

            </select>

        </div>

        <div class="col-md-2">

            <label class="form-label">Semester</label>

            <select class="form-select supplementary-paper-semester">

                <option value="">Select Semester</option>

                ${SEMESTERS.map(semester => `
                    <option
                        value="${semester}"
                        ${Number(selectedData.semester) === semester ? "selected" : ""}>
                        Semester ${semester}
                    </option>
                `).join("")}

            </select>

        </div>

        <div class="col-md-1">

            <button
                type="button"
                class="btn btn-outline-danger w-100 remove-supplementary-paper">

                <i class="bi bi-trash"></i>

            </button>

        </div>

    `;

    container.appendChild(row);

    row.querySelector(".remove-supplementary-paper")
        .addEventListener("click", () => row.remove());

}


// ==========================================
// COLLECT SUPPLEMENTARY PAPERS
// ==========================================

function collectSupplementaryPapers() {

    const rows = document.querySelectorAll(
        ".supplementary-paper-row"
    );

    const papers = [];

    rows.forEach(row => {

        papers.push({

            paperCode: row.querySelector(
                ".supplementary-paper-code"
            ).value.trim().toUpperCase(),

            paperName: row.querySelector(
                ".supplementary-paper-name"
            ).value.trim(),

            department: row.querySelector(
                ".supplementary-paper-department"
            ).value,

            semester: Number(
                row.querySelector(
                    ".supplementary-paper-semester"
                ).value
            )

        });

    });

    return papers;
}

// ==========================================
// ADD DEPARTMENT / SUBJECT ROW
// ==========================================

function addDepartmentRow(
    selectedData = {}
) {

    const container =
        document.getElementById(
            "departmentSubjectsContainer"
        );


    if (!container) return;


    const row =
        document.createElement("div");


    row.className =
        "department-subject-row row align-items-end mb-3";


    row.innerHTML = `

        <!-- Batch -->

        <div class="col-md-2">

            <label class="form-label">
                Batch
            </label>

            <select
                class="form-select subject-batch">

                <option value="">
                    Select Batch
                </option>

            </select>

        </div>


        <!-- Semester -->

        <div class="col-md-2">

            <label class="form-label">
                Semester
            </label>

            <select
                class="form-select subject-semester">

                <option value="">
                    Select Semester
                </option>

            </select>

        </div>


        <!-- Department -->

        <div class="col-md-2">

            <label class="form-label">
                Regular Examination Papers
            </label>

            <select
                class="form-select department-select">

                <option value="">
                    Select Department
                </option>

                ${DEPARTMENTS.map(
                    department => `

                    <option
                        value="${escapeHTML(
                            department
                        )}">

                        ${escapeHTML(
                            department
                        )}

                    </option>

                `
                ).join("")}

            </select>

        </div>


        <!-- Subject Code -->

        <div class="col-md-2">

            <label class="form-label">
                Subject Code
                <small class="text-muted">
                    (Optional)
                </small>
            </label>

            <input
                type="text"
                class="form-control subject-code"
                placeholder="CS501">

        </div>


        <!-- Subject Name -->

        <div class="col-md-3">

            <label class="form-label">
                Subject Name
            </label>

            <input
                type="text"
                class="form-control subject-name"
                placeholder="Enter subject name">

        </div>


        <!-- Remove -->

        <div class="col-md-1">

            <button
                type="button"
                class="btn btn-outline-danger w-100 remove-department-btn">

                <i class="bi bi-trash"></i>

            </button>

        </div>

    `;


    container.appendChild(row);


    populateSubjectBatchOptions(
        row,
        selectedData.batch || ""
    );


    if (
        selectedData.semester
    ) {

        populateSubjectSemesterOptions(
            row,
            selectedData.batch,
            selectedData.semester
        );

    }


    const departmentSelect =
        row.querySelector(
            ".department-select"
        );


    if (
        selectedData.department
    ) {

        departmentSelect.value =
            selectedData.department;

    }


    row.querySelector(
        ".subject-code"
    ).value =
        selectedData.subjectCode || "";


    row.querySelector(
        ".subject-name"
    ).value =
        selectedData.subjectName || "";


    row
        .querySelector(
            ".remove-department-btn"
        )
        .addEventListener(
            "click",
            () => {

                row.remove();

                updateCommonSubjects();

            }
        );


    row
        .querySelector(
            ".subject-name"
        )
        .addEventListener(
            "input",
            updateCommonSubjects
        );


    row
        .querySelector(
            ".subject-batch"
        )
        .addEventListener(
            "change",
            () => {

                populateSubjectSemesterOptions(
                    row
                );

            }
        );

}


// ==========================================
// SUBJECT BATCH OPTIONS
// ==========================================

function populateSubjectBatchOptions(
    row,
    selectedBatch = ""
) {

    const select =
        row.querySelector(
            ".subject-batch"
        );


    if (!select) return;


    const participating =
        getParticipatingSemesters();


    const allowedBatches =
        [
            ...new Set(
                participating.map(
                    item =>
                        String(
                            item.batch
                        )
                )
            )
        ];


    select.innerHTML = `

        <option value="">
            Select Batch
        </option>

        ${
            allowedBatches.map(
                batchId => `

                <option
                    value="${escapeHTML(batchId)}"
                    ${
                        String(
                            selectedBatch
                        ) ===
                        String(batchId)
                            ? "selected"
                            : ""
                    }>

                    ${escapeHTML(
                        getBatchName(
                            batchId
                        )
                    )}

                </option>

            `
            ).join("")
        }

    `;

}


// ==========================================
// SUBJECT SEMESTER OPTIONS
// ==========================================

function populateSubjectSemesterOptions(
    row,
    selectedBatch = "",
    selectedSemester = ""
) {

    const batchSelect =
        row.querySelector(
            ".subject-batch"
        );


    const semesterSelect =
        row.querySelector(
            ".subject-semester"
        );


    if (!batchSelect ||
        !semesterSelect) {

        return;

    }


    const batch =
        selectedBatch ||
        batchSelect.value;


    const participating =
        getParticipatingSemesters();


    const allowedSemesters =
        participating
            .filter(
                item =>
                    String(item.batch) ===
                    String(batch)
            )
            .map(
                item =>
                    Number(item.semester)
            );


    semesterSelect.innerHTML = `

        <option value="">
            Select Semester
        </option>

        ${
            allowedSemesters.map(
                semester => `

                <option
                    value="${semester}"
                    ${
                        Number(
                            selectedSemester
                        ) ===
                        semester
                            ? "selected"
                            : ""
                    }>

                    Semester ${semester}

                </option>

            `
            ).join("")
        }

    `;

}


// ==========================================
// REFRESH SUBJECT OPTIONS
// ==========================================

function refreshSubjectBatchSemesterOptions() {

    document
        .querySelectorAll(
            ".department-subject-row"
        )
        .forEach(row => {

            const batch =
                row.querySelector(
                    ".subject-batch"
                )?.value || "";


            const semester =
                row.querySelector(
                    ".subject-semester"
                )?.value || "";


            populateSubjectBatchOptions(
                row,
                batch
            );


            populateSubjectSemesterOptions(
                row,
                batch,
                semester
            );

        });

}


// ==========================================
// COLLECT SUBJECTS
// ==========================================

function collectDepartmentSubjects() {

    const rows =
        document.querySelectorAll(
            ".department-subject-row"
        );


    const subjects = [];


    rows.forEach(row => {

        const batch =
            row.querySelector(
                ".subject-batch"
            )?.value || "";


        const semester =
            row.querySelector(
                ".subject-semester"
            )?.value || "";


        const department =
            row.querySelector(
                ".department-select"
            )?.value
                .trim() || "";


        const subjectCode =
            row.querySelector(
                ".subject-code"
            )?.value
                .trim() || "";


        const subjectName =
            row.querySelector(
                ".subject-name"
            )?.value
                .trim() || "";


        if (
            batch ||
            semester ||
            department ||
            subjectCode ||
            subjectName
        ) {

            subjects.push({

                batch,

                semester:
                    Number(semester),

                department,

                subjectCode,

                subjectName

            });

        }

    });


    return subjects;

}


// ==========================================
// COMMON SUBJECTS
// ==========================================

function getCommonSubjects(subjects) {

    const groups = {};


    subjects.forEach(subject => {

        const name =
            subject.subjectName
                .trim()
                .toLowerCase()
                .replace(
                    /\s+/g,
                    " "
                );


        if (!name) return;


        if (!groups[name]) {

            groups[name] = [];

        }


        groups[name].push(
            subject.department
        );

    });


    return Object.entries(groups)

        .filter(
            ([name, departments]) =>
                departments.length > 1
        )

        .map(
            ([name, departments]) => ({

                subjectName: name,

                departments

            })
        );

}


// ==========================================
// UPDATE COMMON SUBJECTS
// ==========================================

function updateCommonSubjects() {

    const subjects =
        collectDepartmentSubjects();


    const commonSubjects =
        getCommonSubjects(
            subjects
        );


    const info =
        document.getElementById(
            "commonSubjectsInfo"
        );


    const text =
        document.getElementById(
            "commonSubjectsText"
        );


    if (!info || !text) return;


    if (
        commonSubjects.length === 0
    ) {

        info.style.display =
            "none";

        text.textContent = "";

        return;

    }


    info.style.display =
        "block";


    text.innerHTML =
        commonSubjects
            .map(common => {

                return `

                    <strong>
                        ${escapeHTML(
                            common.subjectName
                        )}
                    </strong>

                    →

                    ${common.departments
                        .map(escapeHTML)
                        .join(", ")}

                `;

            })
            .join("<br>");

}


// ==========================================
// LOAD EXAMS
// ==========================================

async function loadExams() {

    try {

        const response =
            await fetch(
                API_URL,
                {
                    method: "GET",
                    headers: getHeaders()
                }
            );


        const data =
            await response.json();


        if (!response.ok) {

            throw new Error(
                data.message ||
                "Unable to load examinations."
            );

        }


        if (Array.isArray(data)) {

            exams = data;

        }

        else if (
            Array.isArray(data.exams)
        ) {

            exams = data.exams;

        }

        else if (
            Array.isArray(data.data)
        ) {

            exams = data.data;

        }

        else {

            exams = [];

        }


        renderTable(exams);

        updateStatistics();

    }

    catch (error) {

        console.error(
            "Load examinations error:",
            error
        );


        Swal.fire(
            "Unable to Load Exams",
            error.message,
            "error"
        );

    }

}


// ==========================================
// SAVE EXAM
// ==========================================

async function saveExam() {

    console.log(
        "Save Examination clicked"
    );

    const examType = document.getElementById("examType").value;


    const examName =
        document
            .getElementById(
                "examName"
            )
            .value
            .trim();


    const session =
        document
            .getElementById(
                "session"
            )
            .value;


    const examDate =
        document
            .getElementById(
                "examDate"
            )
            .value;


    const startTime =
        document
            .getElementById(
                "startTime"
            )
            .value;


    const endTime =
        document
            .getElementById(
                "endTime"
            )
            .value;


    const participatingSemesters =
        getParticipatingSemesters();


    const departmentSubjects =
        collectDepartmentSubjects();

    const supplementaryPapers =
    examType === "Semester"
        ? collectSupplementaryPapers()
        : [];

    if (examType === "Semester") {

    const paperKeys = supplementaryPapers.map(paper =>
        `${paper.paperCode.toUpperCase()}_${paper.department}_${paper.semester}`
    );

    if (new Set(paperKeys).size !== paperKeys.length) {

        Swal.fire(
            "Duplicate Paper",
            "The same paper code cannot be added twice for the same department and semester.",
            "warning"
        );

        return;
    }

}

    // ======================================
    // VALIDATION
    // ======================================

    if (!examName) {

        Swal.fire(
            "Required",
            "Please enter the exam name.",
            "warning"
        );

        return;

    }

// ======================================
// REGULAR / SUPPLEMENTARY VALIDATION
// ======================================

const hasRegularData =
    participatingSemesters.length > 0 ||
    departmentSubjects.length > 0;

const hasSupplementaryData =
    examType === "Semester" &&
    supplementaryPapers.length > 0;


// Internal exams require regular data.
if (examType === "Internal" && !hasRegularData) {

    Swal.fire(
        "Batch / Semester Required",
        "Internal examinations require regular batches and subjects.",
        "warning"
    );

    return;
}


// If regular data is entered, both batches and subjects are required.
if (
    hasRegularData &&
    (
        participatingSemesters.length === 0 ||
        departmentSubjects.length === 0
    )
) {

    Swal.fire(
        "Incomplete Regular Examination",
        "Please provide both participating batches/semesters and regular subjects.",
        "warning"
    );

    return;
}


// Semester exams need regular subjects, supplementary papers, or both.
if (
    examType === "Semester" &&
    !hasRegularData &&
    !hasSupplementaryData
) {

    Swal.fire(
        "Examination Papers Required",
        "Please add at least one regular subject or supplementary paper.",
        "warning"
    );

    return;
}


// Check duplicate batch/semester combinations.
if (
    hasRegularData &&
    hasDuplicateParticipatingSemesters()
) {

    Swal.fire(
        "Duplicate Selection",
        "The same batch and semester has been selected more than once.",
        "warning"
    );

    return;
}


// Check incomplete batch/semester rows only when regular data is used.
if (hasRegularData) {

    const allRows = document.querySelectorAll(
        ".participating-batch-semester-row"
    );

    for (const row of allRows) {

        const batch = row.querySelector(
            ".participating-batch"
        )?.value;

        const semester = row.querySelector(
            ".participating-semester"
        )?.value;

        if (!batch || !semester) {

            Swal.fire(
                "Incomplete Batch / Semester",
                "Please complete every batch and semester row.",
                "warning"
            );

            return;
        }
    }
}
    
    if (!session) {

        Swal.fire(
            "Required",
            "Please select a session.",
            "warning"
        );

        return;

    }


    if (!examDate) {

        Swal.fire(
            "Required",
            "Please select the exam date.",
            "warning"
        );

        return;

    }


    if (!startTime ||
        !endTime) {

        Swal.fire(
            "Required",
            "Please select the start and end time.",
            "warning"
        );

        return;

    }


    if (
        endTime <= startTime
    ) {

        Swal.fire(
            "Invalid Time",
            "End time must be after start time.",
            "warning"
        );

        return;

    }

    if (!examType) {

    Swal.fire(
        "Exam Type Required",
        "Please select Internal or Semester Examination.",
        "warning"
    );

    return;
}

// ======================================
// VALIDATE SUBJECT ROWS
// ======================================

if (hasRegularData) {

    for (const subject of departmentSubjects) {

        if (!subject.batch) {
            Swal.fire(
                "Batch Required",
                "Please select a batch for every subject.",
                "warning"
            );
            return;
        }

        if (!subject.semester) {
            Swal.fire(
                "Semester Required",
                "Please select a semester for every subject.",
                "warning"
            );
            return;
        }

        if (!subject.department) {
            Swal.fire(
                "Department Required",
                "Please select a department for every subject.",
                "warning"
            );
            return;
        }

        if (!subject.subjectName) {
            Swal.fire(
                "Subject Required",
                `Please enter the subject name for ${subject.department}.`,
                "warning"
            );
            return;
        }

        const validCombination =
            participatingSemesters.some(
                item =>
                    String(item.batch) === String(subject.batch) &&
                    Number(item.semester) === Number(subject.semester)
            );

        if (!validCombination) {
            Swal.fire(
                "Invalid Batch / Semester",
                `The subject "${subject.subjectName}" is assigned to a batch/semester that is not participating in this examination.`,
                "warning"
            );
            return;
        }
    }
}


// ======================================
// VALIDATE SUPPLEMENTARY PAPERS
// ======================================

if (examType === "Semester") {

    for (const paper of supplementaryPapers) {

        if (
            !paper.paperCode ||
            !paper.paperName ||
            !paper.department ||
            !paper.semester
        ) {
            Swal.fire(
                "Incomplete Supplementary Paper",
                "Please complete the paper code, name, department and semester.",
                "warning"
            );
            return;
        }
    }
}

    // ======================================
    // DUPLICATE DEPARTMENT CHECK
    // ======================================

    const departmentKeys =
        departmentSubjects.map(
            subject =>
                `${subject.batch}_${subject.semester}_${subject.department}`
        );


    const duplicateDepartments =
        departmentKeys.filter(
            (key, index) =>
                departmentKeys.indexOf(
                    key
                ) !== index
        );


    if (
        duplicateDepartments.length > 0
    ) {

        Swal.fire(
            "Duplicate Department",
            "The same department has been added more than once for the same batch and semester.",
            "warning"
        );

        return;

    }


    // ======================================
    // EXAM DATA
    // ======================================

    const examData = {

    examName,

    examType,

    examDate,

    session,

    startTime,

    endTime,

    participatingSemesters,

    subjects: departmentSubjects,

    supplementaryPapers,

    status: true

};


    console.log(
        "Sending examination:",
        examData
    );


    // ======================================
    // SAVE TO DATABASE
    // ======================================

    try {

        const response =
            await fetch(
                API_URL,
                {
                    method: "POST",

                    headers:
                        getHeaders(),

                    body:
                        JSON.stringify(
                            examData
                        )

                }
            );


        const data =
            await response.json();


        if (!response.ok) {

            throw new Error(
                data.message ||
                data.error ||
                "Unable to save examination."
            );

        }


        await Swal.fire({

            icon: "success",

            title:
                "Examination Saved",

            text:
                "Examination created successfully.",

            confirmButtonText:
                "OK"

        });


        clearForm();

        await loadExams();

    }

    catch (error) {

        console.error(
            "Save examination error:",
            error
        );


        Swal.fire({

            icon: "error",

            title:
                "Unable to Save Examination",

            text:
                error.message

        });

    }

}


// ==========================================
// CLEAR FORM
// ==========================================

function clearForm() {

    document.getElementById("examType").value = "";

document.getElementById(
    "supplementaryPapersSection"
).style.display = "none";

document.getElementById(
    "supplementaryPapersContainer"
).innerHTML = "";

    document
        .getElementById(
            "examName"
        )
        .value = "";


    document
        .getElementById(
            "session"
        )
        .value = "";


    document
        .getElementById(
            "examDate"
        )
        .value = "";


    document
        .getElementById(
            "startTime"
        )
        .value = "";


    document
        .getElementById(
            "endTime"
        )
        .value = "";


    initializeBatchSemesterRows();

    initializeDepartmentRows();

}


// ==========================================
// PARTICIPATING LABEL
// ==========================================

function getParticipatingLabel(exam) {

    if (
        !Array.isArray(
            exam.participatingSemesters
        )
    ) {

        return "—";

    }


    return exam.participatingSemesters
        .map(item => {

            const batchId =
                item.batch?._id ||
                item.batch ||
                item.batchId;


            const batchName =
                item.batchName ||
                item.batch?.batchName ||
                getBatchName(batchId);


            return `${escapeHTML(
                batchName
            )} → Sem ${item.semester}`;

        })
        .join("<br>");

}


// ==========================================
// RENDER TABLE
// ==========================================

function renderTable(data) {

    const table =
        document.getElementById(
            "examTable"
        );


    if (!table) return;


    table.innerHTML = "";


    if (
        !Array.isArray(data) ||
        data.length === 0
    ) {

        table.innerHTML = `

            <tr>

                <td
                    colspan="6"
                    class="text-center">

                    No Exams Created

                </td>

            </tr>

        `;

        return;

    }


    data.forEach(exam => {

        const date =
            exam.examDate
                ? new Date(
                    exam.examDate
                ).toLocaleDateString()
                : "-";


        const time =
            exam.startTime &&
            exam.endTime

                ? `${exam.startTime} - ${exam.endTime}`

                : exam.session || "-";


        const examId =
            exam._id ||
            exam.id;


        const subjects =
            Array.isArray(
                exam.subjects
            )
                ? exam.subjects
                : [];

        const supplementaryPapers =
    Array.isArray(exam.supplementaryPapers)
        ? exam.supplementaryPapers
        : [];


        const departments =
            [
                ...new Set(
                    subjects
                        .map(
                            subject =>
                                subject.department
                        )
                        .filter(Boolean)
                )
            ];


        table.innerHTML += `

            <tr>

                <td>

                    <strong>
                        ${escapeHTML(
                            exam.examName ||
                            "-"
                        )}
                    </strong>

                    <br>

                    <small>
    ${subjects.length} Regular Paper(s)
    <br>
    ${supplementaryPapers.length} Supplementary Paper(s)
</small>

                </td>


                <td>

                    ${getParticipatingLabel(
                        exam
                    )}

                </td>


                <td>

                    ${date}

                </td>


                <td>

                    ${time}

                </td>


                <td>

                    ${departments.length}
                    Department(s)

                </td>


                <td>

                    <button
                        class="btn btn-sm btn-danger"
                        onclick="deleteExam('${examId}')">

                        <i class="bi bi-trash-fill"></i>

                    </button>

                </td>

            </tr>

        `;

    });

}


// ==========================================
// STATISTICS
// ==========================================

function updateStatistics() {

    const today =
        new Date()
            .toDateString();


    const todayCount =
        exams.filter(exam => {

            if (!exam.examDate) {

                return false;

            }


            return new Date(
                exam.examDate
            ).toDateString()
                === today;

        }).length;


    const upcoming =
        exams.filter(exam => {

            if (!exam.examDate) {

                return false;

            }


            return new Date(
                exam.examDate
            ) > new Date();

        }).length;


    const semesters =
        new Set();


    exams.forEach(exam => {

        if (
            Array.isArray(
                exam.participatingSemesters
            )
        ) {

            exam.participatingSemesters
                .forEach(item => {

                    if (
                        item.semester
                    ) {

                        semesters.add(
                            Number(
                                item.semester
                            )
                        );

                    }

                });

        }

        else if (
            exam.semester
        ) {

            semesters.add(
                Number(
                    exam.semester
                )
            );

        }

    });


    document.getElementById(
        "totalExams"
    ).textContent =
        exams.length;


    document.getElementById(
        "todayExams"
    ).textContent =
        todayCount;


    document.getElementById(
        "upcomingExams"
    ).textContent =
        upcoming;


    document.getElementById(
        "departmentCount"
    ).textContent =
        semesters.size;


    document.getElementById(
        "summaryTotal"
    ).textContent =
        exams.length;


    document.getElementById(
        "summaryToday"
    ).textContent =
        todayCount;


    document.getElementById(
        "summaryUpcoming"
    ).textContent =
        upcoming;


    document.getElementById(
        "summaryDepartments"
    ).textContent =
        semesters.size;

}


// ==========================================
// SEARCH
// ==========================================

function searchExams() {

    const keyword =
        document
            .getElementById(
                "searchExam"
            )
            .value
            .toLowerCase()
            .trim();


    const filtered =
        exams.filter(exam => {

            const examName =
                String(
                    exam.examName || ""
                )
                .toLowerCase();


            const subjects =
                Array.isArray(
                    exam.subjects
                )
                    ? exam.subjects
                    : [];


            const subjectText =
                subjects
                    .map(subject =>

                        `${subject.department}
                         ${subject.subjectName}
                         ${subject.subjectCode}`

                    )
                    .join(" ")
                    .toLowerCase();


            const batchSemesterText =
                Array.isArray(
                    exam.participatingSemesters
                )
                    ? exam.participatingSemesters
                        .map(item => {

                            const batchId =
                                item.batch?._id ||
                                item.batch ||
                                item.batchId;


                            return `
                                ${getBatchName(
                                    batchId
                                )}
                                ${item.semester}
                            `;

                        })
                        .join(" ")
                        .toLowerCase()

                    : "";


            return (

                examName.includes(
                    keyword
                )

                ||

                subjectText.includes(
                    keyword
                )

                ||

                batchSemesterText.includes(
                    keyword
                )

            );

        });


    renderTable(filtered);

}


// ==========================================
// DELETE EXAM
// ==========================================

async function deleteExam(id) {

    if (!id) return;


    const result =
        await Swal.fire({

            title:
                "Delete Examination?",

            text:
                "This will remove the examination.",

            icon:
                "warning",

            showCancelButton:
                true,

            confirmButtonText:
                "Delete",

            cancelButtonText:
                "Cancel"

        });


    if (
        !result.isConfirmed
    ) {

        return;

    }


    try {

        const response =
            await fetch(
                `${API_URL}/${id}`,
                {
                    method: "DELETE",
                    headers:
                        getHeaders()
                }
            );


        const data =
            await response.json();


        if (!response.ok) {

            throw new Error(
                data.message ||
                "Delete failed."
            );

        }


        await Swal.fire(
            "Deleted",
            "Examination deleted successfully.",
            "success"
        );


        await loadExams();

    }

    catch (error) {

        console.error(error);


        Swal.fire(
            "Error",
            error.message,
            "error"
        );

    }

}


// ==========================================
// DELETE ALL
// ==========================================

async function clearAllExams() {

    if (
        exams.length === 0
    ) {

        Swal.fire(
            "No Exams",
            "There are no examinations to delete.",
            "info"
        );

        return;

    }


    const result =
        await Swal.fire({

            title:
                "Delete All Examinations?",

            text:
                "This will permanently remove all examinations.",

            icon:
                "warning",

            showCancelButton:
                true,

            confirmButtonText:
                "Delete All",

            cancelButtonText:
                "Cancel"

        });


    if (
        !result.isConfirmed
    ) {

        return;

    }


    try {

        for (
            const exam
            of exams
        ) {

            const id =
                exam._id ||
                exam.id;


            await fetch(
                `${API_URL}/${id}`,
                {
                    method: "DELETE",
                    headers:
                        getHeaders()
                }
            );

        }


        await Swal.fire(
            "Success",
            "All examinations deleted.",
            "success"
        );


        await loadExams();

    }

    catch (error) {

        console.error(error);


        Swal.fire(
            "Error",
            error.message,
            "error"
        );

    }

}


// ==========================================
// EXPORT
// ==========================================

function exportExams() {

    if (
        exams.length === 0
    ) {

        Swal.fire(
            "No Data",
            "There are no examinations to export.",
            "info"
        );

        return;

    }


    const rows = [

        [
            "Exam Name",
            "Batch",
            "Semester",
            "Date",
            "Session",
            "Start Time",
            "End Time",
            "Department",
            "Subject Code",
            "Subject Name"
        ]

    ];


    exams.forEach(exam => {

        const subjects =
            Array.isArray(
                exam.subjects
            )
                ? exam.subjects
                : [];


        subjects.forEach(subject => {

            const batchId =
                subject.batch?._id ||
                subject.batch;


            rows.push([

                exam.examName || "",

                getBatchName(
                    batchId
                ),

                subject.semester || "",

                exam.examDate
                    ? String(
                        exam.examDate
                    ).substring(0, 10)
                    : "",

                exam.session || "",

                exam.startTime || "",

                exam.endTime || "",

                subject.department || "",

                subject.subjectCode || "",

                subject.subjectName || ""

            ]);

        });

    });


    const worksheet =
        XLSX.utils.aoa_to_sheet(
            rows
        );


    const workbook =
        XLSX.utils.book_new();


    XLSX.utils.book_append_sheet(
        workbook,
        worksheet,
        "Examinations"
    );


    XLSX.writeFile(
        workbook,
        "examinations.xlsx"
    );

}
