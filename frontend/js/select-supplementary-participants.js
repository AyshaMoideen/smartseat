// ==========================================
// SMARTSEAT
// SUPPLEMENTARY PARTICIPANT SELECTION
// ==========================================

console.log("Supplementary Participant Selection Loaded");


// ==========================================
// API
// ==========================================

const API_BASE =
    window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1"
        ? "http://localhost:5000"
        : "";

const EXAMS_API = `${API_BASE}/api/exams`;


// ==========================================
// GLOBAL VARIABLES
// ==========================================

let exams = [];

let eligibleStudents = [];

let selectedExam = null;

// Map:
// supplementaryStudentId -> paperCode

let selectedParticipants = new Map();


// ==========================================
// DOM READY
// ==========================================

document.addEventListener("DOMContentLoaded", async () => {

    document
        .getElementById("examSelect")
        .addEventListener("change", loadSelectedExam);

    document
        .getElementById("searchStudent")
        .addEventListener("input", renderStudents);

    document
        .getElementById("saveSelectionBtn")
        .addEventListener("click", saveParticipants);

    document
        .getElementById("clearSelectionBtn")
        .addEventListener("click", clearSelection);

    await loadExams();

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
                Authorization: `Bearer ${token}`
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
// ALERT
// ==========================================

function showMessage(title, message, icon = "info") {

    if (typeof Swal !== "undefined") {

        return Swal.fire(title, message, icon);

    }

    alert(`${title}\n${message}`);

}


// ==========================================
// LOADING STATE
// ==========================================

function setLoading(message) {

    const loadingMessage =
        document.getElementById("loadingMessage");

    const tableWrapper =
        document.getElementById("studentTableWrapper");

    loadingMessage.classList.remove("d-none");

    loadingMessage.innerHTML = `
        <i class="bi bi-hourglass-split"></i>
        ${escapeHTML(message)}
    `;

    tableWrapper.classList.add("d-none");

}


// ==========================================
// LOAD EXAMINATIONS
// ==========================================

async function loadExams() {

    const examSelect =
        document.getElementById("examSelect");

    try {

        const response = await fetch(
            EXAMS_API,
            {
                headers: getHeaders()
            }
        );

        const data = await response.json();

        if (!response.ok) {

            throw new Error(
                data.message || "Unable to load examinations."
            );

        }

        exams = Array.isArray(data.exams)
            ? data.exams
            : [];

        // Only Semester exams with supplementary papers.

        const supplementaryExams = exams.filter(exam => {

            return (
                exam.examType === "Semester" &&
                Array.isArray(exam.supplementaryPapers) &&
                exam.supplementaryPapers.length > 0
            );

        });

        examSelect.innerHTML = `
            <option value="">
                Choose Semester Examination
            </option>
        `;

        supplementaryExams.forEach(exam => {

            const option = document.createElement("option");

            option.value = exam._id;

            const date = exam.examDate
                ? new Date(exam.examDate).toLocaleDateString("en-IN")
                : "";

            option.textContent =
                `${exam.examName} — ${date}`;

            examSelect.appendChild(option);

        });

        if (!supplementaryExams.length) {

            setLoading(
                "No Semester examinations with supplementary papers were found."
            );

        }

    }

    catch (error) {

        console.error("Load Exams Error:", error);

        examSelect.innerHTML = `
            <option value="">
                Unable to load examinations
            </option>
        `;

        showMessage(
            "Error",
            error.message,
            "error"
        );

    }

}


// ==========================================
// LOAD SELECTED EXAM
// ==========================================

async function loadSelectedExam() {

    const examId =
        document.getElementById("examSelect").value;

    selectedExam = null;

    eligibleStudents = [];

    selectedParticipants.clear();

    updateStatistics();

    if (!examId) {

        setLoading(
            "Select an examination to load eligible students."
        );

        document.getElementById("examDetails").innerHTML = "";

        return;

    }

    setLoading("Loading eligible supplementary students...");

    try {

        // Fetch exam details and eligible students.

        const [
            examResponse,
            eligibleResponse
        ] = await Promise.all([

            fetch(
                `${EXAMS_API}/${examId}`,
                {
                    headers: getHeaders()
                }
            ),

            fetch(
                `${EXAMS_API}/${examId}/supplementary-eligible`,
                {
                    headers: getHeaders()
                }
            )

        ]);


        const examData = await examResponse.json();

        const eligibleData = await eligibleResponse.json();


        if (!examResponse.ok) {

            throw new Error(
                examData.message || "Unable to load examination details."
            );

        }


        if (!eligibleResponse.ok) {

            throw new Error(
                eligibleData.message || "Unable to load eligible students."
            );

        }


        selectedExam = examData.exam;

        eligibleStudents =
            eligibleData.students || [];


        // Restore previously saved participants.

        const savedParticipants =
            selectedExam.supplementaryParticipants || [];


        savedParticipants.forEach(participant => {

            const studentId = String(
                participant.supplementaryStudentId
            );

            selectedParticipants.set(
                studentId,
                participant.paperCode
            );

        });


        renderExamDetails();

        renderStudents();

        updateStatistics();


    }

    catch (error) {

        console.error("Load Selected Exam Error:", error);

        setLoading(error.message);

        showMessage(
            "Unable to Load Students",
            error.message,
            "error"
        );

    }

}


// ==========================================
// EXAM DETAILS
// ==========================================

function renderExamDetails() {

    const container =
        document.getElementById("examDetails");

    if (!selectedExam) {

        container.innerHTML = "";

        return;

    }

    const date = selectedExam.examDate
        ? new Date(selectedExam.examDate).toLocaleDateString("en-IN")
        : "—";

    const papers =
        selectedExam.supplementaryPapers || [];

    container.innerHTML = `

        <div class="mt-3">

            <span class="me-3">
                <i class="bi bi-calendar"></i>
                ${escapeHTML(date)}
            </span>

            <span class="me-3">
                <i class="bi bi-clock"></i>
                ${escapeHTML(selectedExam.session || "—")}
            </span>

            <span>
                <i class="bi bi-journal-text"></i>
                ${papers.length} Supplementary Papers
            </span>

        </div>

    `;

}


// ==========================================
// RENDER STUDENTS
// ==========================================

function renderStudents() {

    const tbody =
        document.getElementById("studentTableBody");

    const wrapper =
        document.getElementById("studentTableWrapper");

    const loading =
        document.getElementById("loadingMessage");

    const search =
        document.getElementById("searchStudent")
            .value
            .trim()
            .toLowerCase();


    if (!selectedExam) {

        return;

    }


    const filteredStudents =
        eligibleStudents.filter(student => {

            const registerNumber =
                String(student.registerNumber || "").toLowerCase();

            const name =
                String(student.name || "").toLowerCase();

            return (
                registerNumber.includes(search) ||
                name.includes(search)
            );

        });


    if (!filteredStudents.length) {

        wrapper.classList.add("d-none");

        loading.classList.remove("d-none");

        loading.innerHTML = `

            <i class="bi bi-person-x"></i>

            ${
                eligibleStudents.length
                    ? "No matching students found."
                    : "No eligible supplementary students found for this examination."
            }

        `;

        return;

    }


    loading.classList.add("d-none");

    wrapper.classList.remove("d-none");

    tbody.innerHTML = "";


    filteredStudents.forEach(student => {

        const studentId = String(
            student.supplementaryStudentId
        );

        const papers =
            student.eligiblePapers || [];


        const isSelected =
            selectedParticipants.has(studentId);


        let selectedPaper =
            selectedParticipants.get(studentId);


        // If previously saved paper is unavailable,
        // choose the first eligible paper.

        if (
            !papers.some(
                paper => paper.paperCode === selectedPaper
            )
        ) {

            selectedPaper =
                papers[0]?.paperCode || "";

        }


        const paperOptions = papers.map(paper => {

            return `

                <option
                    value="${escapeHTML(paper.paperCode)}"
                    ${paper.paperCode === selectedPaper ? "selected" : ""}>

                    ${escapeHTML(paper.paperCode)}
                    - ${escapeHTML(paper.paperName)}

                </option>

            `;

        }).join("");


        const row =
            document.createElement("tr");


        row.innerHTML = `

            <td>

                <input
                    type="checkbox"
                    class="student-checkbox"
                    data-student-id="${escapeHTML(studentId)}"
                    ${isSelected ? "checked" : ""}>

            </td>


            <td>
                <strong>
                    ${escapeHTML(student.registerNumber)}
                </strong>
            </td>


            <td>

                <span class="student-name">
                    ${escapeHTML(student.name)}
                </span>

            </td>


            <td>
                ${escapeHTML(student.department)}
            </td>


            <td>
                ${escapeHTML(student.semester)}
            </td>


            <td>

                <select
                    class="form-select form-select-sm paper-select"
                    data-paper-student-id="${escapeHTML(studentId)}"
                    ${!isSelected ? "disabled" : ""}>

                    ${paperOptions}

                </select>

            </td>

        `;


        tbody.appendChild(row);

    });


    attachStudentEvents();

}


// ==========================================
// STUDENT EVENTS
// ==========================================

function attachStudentEvents() {

    // Checkbox selection.

    document
        .querySelectorAll(".student-checkbox")
        .forEach(checkbox => {

            checkbox.addEventListener("change", () => {

                const studentId =
                    checkbox.dataset.studentId;

                const student =
                    eligibleStudents.find(item =>
                        String(item.supplementaryStudentId) === studentId
                    );

                const paperSelect =
                    document.querySelector(
                        `[data-paper-student-id="${studentId}"]`
                    );


                if (checkbox.checked) {

                    const paperCode =
                        paperSelect?.value ||
                        student?.eligiblePapers?.[0]?.paperCode;

                    if (paperCode) {

                        selectedParticipants.set(
                            studentId,
                            paperCode
                        );

                    }

                    if (paperSelect) {

                        paperSelect.disabled = false;

                    }

                }

                else {

                    selectedParticipants.delete(studentId);

                    if (paperSelect) {

                        paperSelect.disabled = true;

                    }

                }


                updateStatistics();

            });

        });


    // Paper selection.

    document
        .querySelectorAll(".paper-select")
        .forEach(select => {

            select.addEventListener("change", () => {

                const studentId =
                    select.dataset.paperStudentId;

                if (selectedParticipants.has(studentId)) {

                    selectedParticipants.set(
                        studentId,
                        select.value
                    );

                }

            });

        });

}


// ==========================================
// UPDATE STATISTICS
// ==========================================

function updateStatistics() {

    const selectedCount =
        selectedParticipants.size;

    const paperCount =
        selectedExam?.supplementaryPapers?.length || 0;


    document.getElementById("eligibleCount").textContent =
        eligibleStudents.length;

    document.getElementById("selectedCount").textContent =
        selectedCount;

    document.getElementById("paperCount").textContent =
        paperCount;

    document.getElementById("footerSelectedCount").textContent =
        selectedCount;

}


// ==========================================
// CLEAR SELECTION
// ==========================================

async function clearSelection() {

    if (!selectedExam) {

        showMessage(
            "Select Examination",
            "Please select an examination first.",
            "warning"
        );

        return;

    }


    const result = await Swal.fire({

        title: "Clear all selections?",

        text: "All selected supplementary participants will be removed from this examination.",

        icon: "warning",

        showCancelButton: true,

        confirmButtonText: "Yes, clear selection",

        cancelButtonText: "Cancel"

    });


    if (!result.isConfirmed) return;


    selectedParticipants.clear();

    renderStudents();

    updateStatistics();

}


// ==========================================
// SAVE PARTICIPANTS
// ==========================================

async function saveParticipants() {

    if (!selectedExam) {

        showMessage(
            "Select Examination",
            "Please select an examination first.",
            "warning"
        );

        return;

    }


    const participants =
        Array.from(
            selectedParticipants.entries()
        ).map(([studentId, paperCode]) => ({

            supplementaryStudentId: studentId,

            paperCode

        }));


    const saveButton =
        document.getElementById("saveSelectionBtn");


    saveButton.disabled = true;

    saveButton.innerHTML = `

        <span class="spinner-border spinner-border-sm"></span>

        Saving...

    `;


    try {

        const response = await fetch(

            `${EXAMS_API}/${selectedExam._id}/supplementary-participants`,

            {

                method: "PUT",

                headers: getHeaders(),

                body: JSON.stringify({

                    participants

                })

            }

        );


        const data = await response.json();


        if (!response.ok) {

            throw new Error(
                data.message || "Unable to save participants."
            );

        }


        // Update local saved snapshot.

        selectedExam.supplementaryParticipants =
            data.summary?.participants || [];


        await Swal.fire({

            title: "Saved Successfully!",

            html: `

                <h3>${participants.length}</h3>

                <p>Supplementary participants saved for this examination.</p>

            `,

            icon: "success"

        });


        await loadSelectedExam();


    }

    catch (error) {

        console.error("Save Participants Error:", error);

        showMessage(
            "Save Failed",
            error.message,
            "error"
        );

    }

    finally {

        saveButton.disabled = false;

        saveButton.innerHTML = `

            <i class="bi bi-save"></i>

            Save Participants

        `;

    }

}