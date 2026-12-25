const API =
    "http://localhost:5000/api/supplementary-nominal-rolls";

const DEPARTMENTS = [
    "BCOM",
    "BCOM.CA",
    "BCOM.CP",
    "BCA",
    "BBA.TTM",
    "BBA.AVH",
    "BA.ENG"
];

let drafts = [];

const token = localStorage.getItem("token");

document.addEventListener("DOMContentLoaded", () => {

    if (!token) {
        Swal.fire(
            "Login Required",
            "Please log in again.",
            "warning"
        );
        return;
    }

    document.getElementById("refreshBtn")
    .addEventListener("click", () => {
        loadDrafts();
        loadConfirmedRolls();
    });

    loadDrafts();
    loadConfirmedRolls();

});


// ==========================================
// API REQUEST
// ==========================================

async function apiRequest(url, options = {}) {

    const response = await fetch(url, {
        ...options,

        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
            ...(options.headers || {})
        }
    });

    const data = await response.json();

    if (!response.ok || data.success === false) {
        throw new Error(
            data.message || "Request failed."
        );
    }

    return data;

}


// ==========================================
// LOAD DRAFTS
// ==========================================

async function loadDrafts() {

    const container =
        document.getElementById("draftContainer");

    container.innerHTML = `
        <div class="empty-state">
            <div class="spinner-border"></div>
            <p class="mt-3">Loading nominal rolls...</p>
        </div>
    `;

    try {

        const result = await apiRequest(
            `${API}/drafts`
        );

        drafts = result.drafts || [];

        updateStatistics();

        renderDrafts();

    } catch (error) {

        container.innerHTML = `
            <div class="alert alert-danger">
                ${escapeHTML(error.message)}
            </div>
        `;

        console.error(error);

    }

}


// ==========================================
// STATISTICS
// ==========================================

function updateStatistics() {

    document.getElementById("totalDrafts")
        .textContent = drafts.length;

    document.getElementById("pendingDrafts")
        .textContent = drafts.filter(
            d => d.status === "Draft"
        ).length;

    document.getElementById("reviewedDrafts")
        .textContent = drafts.filter(
            d => d.status === "Reviewed"
        ).length;

}

// ==========================================
// LOAD CONFIRMED SUPPLEMENTARY NOMINAL ROLLS
// ==========================================

async function loadConfirmedRolls() {
    const container = document.getElementById(
        "confirmedRollContainer"
    );

    const countBadge = document.getElementById(
        "confirmedRollCount"
    );

    try {
        const response = await apiRequest(
            `${API}/confirmed-rolls`
        );

        const rolls = response.rolls || [];

        countBadge.textContent =
            `${rolls.length} Confirmed`;

        if (rolls.length === 0) {
            container.innerHTML = `
                <div class="alert alert-light border text-center">
                    No confirmed supplementary nominal rolls yet.
                </div>
            `;
            return;
        }

        container.innerHTML = rolls.map(roll => `
            <div class="card mb-3 border-success">
                <div class="card-body">
                    <div class="d-flex justify-content-between align-items-start flex-wrap">
                        <div>
                            <h5 class="mb-2">
                                ${escapeHTML(roll.examination || "Examination unavailable")}
                            </h5>

                            <p class="mb-1">
                                <strong>Programme:</strong>
                                ${escapeHTML(roll.programme || "-")}
                            </p>

                            <p class="mb-1">
                                <strong>Department:</strong>
                                ${escapeHTML(roll.department || "-")}
                            </p>

                            <p class="mb-1">
                                <strong>Semester:</strong>
                                ${escapeHTML(String(roll.semester || "-"))}
                            </p>

                            <p class="mb-1">
                                <strong>Admission Batch:</strong>
                                ${escapeHTML(roll.admissionBatch || "-")}
                            </p>

                            <p class="mb-0">
                                <strong>Total Students:</strong>
                                ${roll.totalStudents ?? roll.students?.length ?? 0}
                            </p>
                        </div>

                        <div class="text-end mt-2">
                            <span class="badge bg-success">
                                Confirmed
                            </span>

                            <div class="mt-3 d-flex gap-2 flex-wrap">
    <button
        class="btn btn-outline-primary btn-sm"
        onclick="viewPreview('${roll._id}')"
    >
        <i class="bi bi-eye"></i>
        View Students
    </button>

    <button
        class="btn btn-outline-danger btn-sm"
        onclick="deleteConfirmedRoll('${roll._id}')"
    >
        <i class="bi bi-trash"></i>
        Delete
    </button>
</div>
                        </div>
                    </div>
                </div>
            </div>
        `).join("");

    } catch (error) {
        console.error(
            "Load confirmed rolls error:",
            error
        );

        container.innerHTML = `
            <div class="alert alert-danger">
                Failed to load confirmed supplementary rolls.
            </div>
        `;
    }
}

// ==========================================
// DELETE CONFIRMED NOMINAL ROLL
// ==========================================

async function deleteConfirmedRoll(id) {

    const result = await Swal.fire({
        title: "Delete Confirmed Nominal Roll?",
        html: `
            <p>This will permanently delete:</p>
            <ul class="text-start">
                <li>The selected nominal roll</li>
                <li>All its associated supplementary students</li>
                <li>The original uploaded PDF</li>
            </ul>
            <p class="text-danger fw-bold">
                This action cannot be undone.
            </p>
        `,
        icon: "warning",
        showCancelButton: true,
        confirmButtonText: "Delete Permanently",
        cancelButtonText: "Cancel",
        confirmButtonColor: "#dc3545"
    });

    if (!result.isConfirmed) return;

    try {

        const response = await apiRequest(
            `${API}/${id}`,
            {
                method: "DELETE"
            }
        );

        await Swal.fire(
            "Deleted!",
            response.message || "Nominal roll deleted successfully.",
            "success"
        );

        // Refresh both sections and statistics.
        await Promise.all([
            loadConfirmedRolls(),
            loadDrafts()
        ]);

    } catch (error) {

        console.error("Delete confirmed roll error:", error);

        Swal.fire(
            "Deletion Failed",
            error.message,
            "error"
        );

    }
}
// ==========================================
// RENDER DRAFTS
// ==========================================

function renderDrafts() {

    const container =
        document.getElementById("draftContainer");

    if (!drafts.length) {

        container.innerHTML = `
            <div class="review-card empty-state">
                <i class="bi bi-inbox"></i>
                <h5 class="mt-3">No Pending Nominal Rolls</h5>
                <p>No unconfirmed supplementary rolls found.</p>
            </div>
        `;

        return;

    }

    container.innerHTML = drafts.map(draft => {

        const id = String(draft._id);

        const reviewed = draft.status === "Reviewed";

        return `

            <div class="review-card ${
                reviewed ? "reviewed-card" : "draft-card"
            }">

                <div class="d-flex justify-content-between flex-wrap gap-3">

                    <div>

                        <h5>
                            ${escapeHTML(draft.examination || "Unnamed Examination")}
                        </h5>

                        <p class="text-muted mb-1">
                            Programme:
                            ${escapeHTML(draft.programme || "-")}
                        </p>

                        <p class="text-muted mb-1">
                            Semester:
                            ${escapeHTML(draft.semester || "-")}
                        </p>

                        <p class="text-muted mb-1">
                            Admission Batch:
                            ${escapeHTML(draft.admissionBatch || "-")}
                        </p>

                        <p class="text-muted mb-1">
                            Students:
                            ${Number(draft.totalStudents || 0)}
                        </p>

                        <p class="text-muted mb-1">
                            Department:
                            ${escapeHTML(draft.department || "Not Assigned")}
                        </p>

                        <span class="status ${
                            reviewed
                                ? "status-reviewed"
                                : "status-draft"
                        }">

                            ${escapeHTML(draft.status)}

                        </span>

                    </div>

                    <div class="d-flex flex-column gap-2">

                        <button
                            class="btn btn-outline-primary"
                            onclick="viewPreview('${id}')">

                            <i class="bi bi-eye"></i>
                            Preview Students

                        </button>

                        ${
                            !reviewed
                            ? `
                                <select
                                    class="form-select"
                                    id="department-${id}">

                                    <option value="">
                                        Select Department
                                    </option>

                                    ${DEPARTMENTS.map(dept => `
                                        <option value="${dept}">
                                            ${dept}
                                        </option>
                                    `).join("")}

                                </select>

                                <button
                                    class="btn btn-primary"
                                    onclick="reviewDraft('${id}')">

                                    <i class="bi bi-check-circle"></i>
                                    Review Nominal Roll

                                </button>
                            `
                            : `
                                <button
                                    class="btn btn-success"
                                    onclick="confirmDraft('${id}')">

                                    <i class="bi bi-shield-check"></i>
                                    Confirm Nominal Roll

                                </button>
                            `
                        }

                    </div>

                </div>

            </div>

        `;

    }).join("");

}


// ==========================================
// PREVIEW
// ==========================================

async function viewPreview(id) {

    try {

        const result = await apiRequest(
            `${API}/preview/${id}`
        );

        const roll = result.nominalRoll;

        document.getElementById("previewDetails").innerHTML = `

            <div class="row g-3">

                <div class="col-md-6">
                    <strong>Examination:</strong>
                    ${escapeHTML(roll.examination || "-")}
                </div>

                <div class="col-md-6">
                    <strong>Programme:</strong>
                    ${escapeHTML(roll.programme || "-")}
                </div>

                <div class="col-md-6">
                    <strong>Semester:</strong>
                    ${escapeHTML(roll.semester || "-")}
                </div>

                <div class="col-md-6">
                    <strong>Admission Batch:</strong>
                    ${escapeHTML(roll.admissionBatch || "-")}
                </div>

                <div class="col-md-6">
                    <strong>Department:</strong>
                    ${escapeHTML(roll.department || "Not Assigned")}
                </div>

                <div class="col-md-6">
                    <strong>Status:</strong>
                    ${escapeHTML(roll.status || "-")}
                </div>

            </div>

        `;

        document.getElementById("previewStudents").innerHTML =
            (roll.extractedStudents || []).map(student => {

                const papers = (student.papers || [])
    .map(p => `
        <div class="mb-1">
            <strong>${escapeHTML(p.paperCode || "-")}</strong>
            <br>
            <small class="text-muted">
                ${escapeHTML(p.paperName || "Paper name unavailable")}
            </small>
        </div>
    `)
    .join("");

                return `

                    <tr>

                        <td>${escapeHTML(student.slNo ?? "-")}</td>

                        <td>${escapeHTML(student.registerNumber || "-")}</td>

                        <td>${escapeHTML(student.name || "-")}</td>

                        <td>${papers || "-"}</td>

                        <td>
                            ${
                                student.needsReview
                                ? '<span class="badge bg-danger">Needs Review</span>'
                                : '<span class="badge bg-success">Valid</span>'
                            }
                        </td>

                    </tr>

                `;

            }).join("");

        const modal = new bootstrap.Modal(
            document.getElementById("previewModal")
        );

        modal.show();

    } catch (error) {

        Swal.fire(
            "Preview Failed",
            error.message,
            "error"
        );

    }

}


// ==========================================
// REVIEW DRAFT
// ==========================================

async function reviewDraft(id) {

    const departmentSelect =
        document.getElementById(`department-${id}`);

    const department = departmentSelect?.value;

    if (!DEPARTMENTS.includes(department)) {

        Swal.fire(
            "Select Department",
            "Please select BCOM, BCOM.CA or BCOM.CP.",
            "warning"
        );

        return;

    }

    const result = await Swal.fire({

        title: "Review Nominal Roll?",

        text: `Assign this nominal roll to ${department}?`,

        icon: "question",

        showCancelButton: true,

        confirmButtonText: "Yes, Review"

    });

    if (!result.isConfirmed) return;

    try {

        await apiRequest(
            `${API}/${id}/review`,
            {
                method: "PATCH",
                body: JSON.stringify({
                    department
                })
            }
        );

        await Swal.fire(
            "Reviewed",
            `Nominal roll assigned to ${department}.`,
            "success"
        );

        await loadDrafts();

    } catch (error) {

        Swal.fire(
            "Review Failed",
            error.message,
            "error"
        );

    }

}


// ==========================================
// CONFIRM NOMINAL ROLL
// ==========================================

async function confirmDraft(id) {

    const result = await Swal.fire({

        title: "Confirm Nominal Roll?",

        text: "Students will be permanently saved in the supplementary student database.",

        icon: "warning",

        showCancelButton: true,

        confirmButtonText: "Confirm Students",

        confirmButtonColor: "#198754"

    });

    if (!result.isConfirmed) return;

    try {

        const response = await apiRequest(
            `${API}/${id}/confirm`,
            {
                method: "POST",
                body: JSON.stringify({})
            }
        );

        await Swal.fire(
            "Confirmation Successful",
            `${response.summary.savedStudents} students saved under ${response.summary.department}.`,
            "success"
        );

        await loadDrafts();

    } catch (error) {

        Swal.fire(
            "Confirmation Failed",
            error.message,
            "error"
        );

    }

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