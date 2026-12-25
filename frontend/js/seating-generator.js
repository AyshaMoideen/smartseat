/* ==========================================
   SMARTSEAT
   SEATING GENERATOR
   COMPLETE & CLEAN VERSION
========================================== */

console.log("🚀 SmartSeat Seating Generator Loaded");


/* ==========================================
   API
========================================== */

const EXAMS_API =
    "http://localhost:5000/api/exams";

const ROOMS_API =
    "http://localhost:5000/api/rooms";

const STUDENTS_API =
    "http://localhost:5000/api/students";

const SEATING_API = "http://localhost:5000/api/seating";

/* ==========================================
   DATA
========================================== */

let exams = [];
let masterStudents = [];
let students = [];
let rooms = [];
let seating = [];

// ==========================================
// ROOM-BY-ROOM ALLOCATION STATE
// ==========================================

let roomAllocationState = {
    confirmedByRoom: {},
    pendingByRoom: {}
};

// Temporary allocation plan
let cachedAllocationPlan = null;

// ==========================================
// SUGGESTED ALLOCATION STATE
// ==========================================

let suggestedAllocationPlan = null;

let suggestedAllocationConfirmed = false;

let selectedExamId = "";
let selectedExam = null;
let examSelect = null;

// Room-wise cohort selections
let roomCohortSelections = {};

// Confirmed student → room mapping used by final generation.
let confirmedRoomByRegister = new Map();

// ==========================================
// INCREMENTAL ROOM PLANNING CONTEXT
// ==========================================

let activeRoomPlanning = {
    currentRoomIndex: 0,
    roomOrder: [],
    confirmedRooms: [],
    pendingPlan: null,
    allocatedRegisters: new Set()
};
/* ==========================================
   AUTH
========================================== */

function getToken() {

    return localStorage.getItem("token");

}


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


/* ==========================================
   ALERT
========================================== */

function showAlert(
    title,
    text,
    icon = "info"
) {

    if (
        typeof Swal !== "undefined"
    ) {

        return Swal.fire({

            title,
            text,
            icon

        });

    }

    if (icon === "question") {

    return {
        isConfirmed: window.confirm(
            `${title}\n\n${text}`
        )
    };

}

alert(`${title}\n\n${text}`);

return {
    isConfirmed: true
};

}


/* ==========================================
   LOAD EXAMS
========================================== */

async function loadExams() {

    try {

        const response =
            await fetch(
                EXAMS_API,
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


        populateExamList();


        console.log(
            `✅ ${exams.length} examinations loaded.`
        );

    }

    catch (error) {

        console.error(
            "❌ Exam loading error:",
            error
        );

        exams = [];

        showAlert(
            "Unable to Load Exams",
            error.message,
            "error"
        );

    }

}


/* ==========================================
   EXAM DROPDOWN
========================================== */

function populateExamList() {

    if (!examSelect) return;


    examSelect.innerHTML = `

        <option value="">
            Select Examination
        </option>

    `;


    exams.forEach(
        exam => {

            const option =
                document.createElement(
                    "option"
                );


            option.value =
                exam._id;


            const examName =
                exam.examName ||
                "Unnamed Examination";


            const semester =
                exam.semester ||
                "";


            const date =
                exam.examDate
                    ? new Date(
                        exam.examDate
                    ).toLocaleDateString(
                        "en-IN"
                    )
                    : "";


            const session =
                exam.session ||
                "";


            option.textContent =
                `${examName} - Semester ${semester}` +
                `${date ? " - " + date : ""}` +
                `${session ? " - " + session : ""}`;


            examSelect.appendChild(
                option
            );

        }
    );

}


/* ==========================================
   LOAD ROOMS
========================================== */

async function loadRooms() {

    try {

        const response =
            await fetch(
                ROOMS_API,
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
                "Unable to load rooms."
            );

        }


        if (Array.isArray(data)) {

            rooms = data;

        }

        else if (
            Array.isArray(data.rooms)
        ) {

            rooms = data.rooms;

        }

        else if (
            Array.isArray(data.data)
        ) {

            rooms = data.data;

        }

        else {

            rooms = [];

        }


        console.log(
            `✅ ${rooms.length} rooms loaded.`
        );

    }

    catch (error) {

        console.error(
            "❌ Room loading error:",
            error
        );

        rooms = [];

        showAlert(
            "Unable to Load Rooms",
            error.message,
            "error"
        );

    }

}

/* ==========================================
   GET ACTUAL COHORT STUDENT COUNT
========================================== */

function getCohortStudentCount(cohort) {

    let targetKey = "";

    // Support both complete cohort objects and key-only objects.
    if (cohort?.key) {

        const parts = String(cohort.key).split("|");

        if (parts.length !== 4) return 0;

        targetKey = [
            parts[0].trim(),
            Number(parts[1]),
            normalizeDepartment(parts[2]),
            parts[3].trim().toUpperCase()
        ].join("|");

    } else {

        targetKey = [
            String(cohort?.batchId || "").trim(),
            Number(cohort?.semester),
            normalizeDepartment(cohort?.department),
            String(cohort?.paperCode || "").trim().toUpperCase()
        ].join("|");

    }

    return students.filter(student => {

        const studentKey = getStudentCohortKey(student);

        if (!studentKey) return false;

        const parts = studentKey.split("|");

        if (parts.length !== 4) return false;

        const normalizedStudentKey = [
            parts[0].trim(),
            Number(parts[1]),
            normalizeDepartment(parts[2]),
            parts[3].trim().toUpperCase()
        ].join("|");

        return normalizedStudentKey === targetKey;

    }).length;

}

// ==========================================
// GET ALL CONFIRMED ROOM ALLOCATIONS
// ==========================================

function getAllConfirmedRoomAllocations() {

    return Object.values(
        roomAllocationState.confirmedByRoom
    ).flat();

}


// ==========================================
// GET ALLOCATED REGISTER NUMBERS
// ==========================================

function getAllocatedRegisterNumbers() {

    return new Set(
        getAllConfirmedRoomAllocations().map(item =>
            String(item.registerNumber || "")
                .trim()
                .toUpperCase()
        )
    );

}


// ==========================================
// GET REMAINING STUDENTS IN A COHORT
// ==========================================

function getRemainingStudentsForCohort(cohortKey) {

    const allocatedRegisters =
        getAllocatedRegisterNumbers();

    return students.filter(student => {

        const studentKey =
            getStudentCohortKey(student);

        if (!studentKey) return false;

        const normalizeKey = key => {

            const parts = String(key).split("|");

            if (parts.length !== 4) return "";

            return [
                parts[0].trim(),
                Number(parts[1]),
                normalizeDepartment(parts[2]),
                parts[3].trim().toUpperCase()
            ].join("|");

        };

        if (
            normalizeKey(studentKey) !==
            normalizeKey(cohortKey)
        ) {
            return false;
        }

        const registerNumber =
            getRegisterNumber(student);

        return !allocatedRegisters.has(
            registerNumber
        );

    });

}


// ==========================================
// GET COHORT ALLOCATION STATISTICS
// ==========================================

function getCohortAllocationStats(cohort) {

    const total =
        getCohortStudentCount(cohort);

    const remaining =
        getRemainingStudentsForCohort(
            cohort.key
        ).length;

    const allocated =
        total - remaining;

    return {
        total,
        allocated,
        remaining,
        completed: total > 0 && remaining === 0
    };

}

// ==========================================
// REFRESH COHORT ALLOCATION COUNTS
// ==========================================

function refreshCohortAllocationDisplays() {

    document
        .querySelectorAll(".room-cohort-checkbox")
        .forEach(checkbox => {

            const cohortKey =
                checkbox.dataset.cohortKey;

            const stats =
                getCohortAllocationStats({
                    key: cohortKey
                });

            const label =
                checkbox.closest(".cohort-checkbox-item");

            if (!label) return;

            const allocatedElement =
                label.querySelector(
                    ".cohort-allocated-count"
                );

            const remainingElement =
                label.querySelector(
                    ".cohort-remaining-count"
                );

            const statusElement =
                label.querySelector(
                    ".cohort-completion-status"
                );

            if (allocatedElement) {
                allocatedElement.textContent =
                    `✅ Allocated: ${stats.allocated}`;
            }

            if (remainingElement) {
                remainingElement.textContent =
                    `⏳ Remaining: ${stats.remaining}`;
            }

            if (statusElement) {
                statusElement.textContent =
                    stats.completed
                        ? "✅ COMPLETED"
                        : "⏳ Pending";
            }

            // A completed cohort cannot be selected again.
            checkbox.disabled =
                stats.completed &&
                !checkbox.checked;

        });

}

// ==========================================
// GET ROOM ALLOCATION SUMMARY
// ==========================================

function getConfirmedRoomAllocationSummary(roomId) {

    const roomAllocations =
        roomAllocationState.confirmedByRoom[
            String(roomId)
        ] || [];

    const cohortCounts = new Map();

    roomAllocations.forEach(item => {

        const student = students.find(student =>
            String(getRegisterNumber(student))
                .trim()
                .toUpperCase() ===
            String(item.registerNumber)
                .trim()
                .toUpperCase()
        );

        if (!student) return;

        const cohortKey =
            getStudentCohortKey(student);

        if (!cohortKey) return;

        cohortCounts.set(
            cohortKey,
            (cohortCounts.get(cohortKey) || 0) + 1
        );

    });

    return cohortCounts;

}
/* ==========================================
   COUNT ROOMS SELECTING A COHORT
========================================== */

function getCohortSelectedRoomCount(cohortKey) {

    return Object.values(roomCohortSelections)
        .filter(selections =>
            Array.isArray(selections) &&
            selections.includes(cohortKey)
        ).length;

}

/* ==========================================
   ROOM-WISE COHORT CONFIGURATION
========================================== */

function renderRoomCohortConfiguration() {

    const container =
        document.getElementById("roomCohortContainer");

    if (!container) return;

    if (!rooms || rooms.length === 0) {

        container.innerHTML = `
            <div class="alert alert-warning">
                No examination rooms available.
            </div>
        `;

        return;
    }

    // NO EXAM SELECTED
    if (!selectedExam) {

        container.innerHTML = rooms.map(room => {

            const roomId = room._id || room.id;

            const roomName =
                room.roomNumber ||
                room.roomName ||
                room.name ||
                `Room ${roomId}`;

            return `
                <div class="room-cohort-card"
                     data-room-id="${roomId}">

                    <div class="room-cohort-header">
                        <h5>
                            <i class="bi bi-door-open"></i>
                            ${roomName}
                        </h5>
                    </div>

                    <div class="room-capacity">
                        Physical Capacity:
                        ${getRoomCapacity(room)} Students
                    </div>

                    <div class="room-cohort-empty">
                        Select an examination to load available cohorts.
                    </div>

                </div>
            `;

        }).join("");

        return;
    }

    // EXAM SUBJECTS
    const examSubjects =
        Array.isArray(selectedExam.subjects)
            ? selectedExam.subjects
            : [];

    const supplementaryParticipants =
        Array.isArray(selectedExam.supplementaryParticipants)
            ? selectedExam.supplementaryParticipants
            : [];

    // EXTRACT COHORTS
    const cohorts = [];

    // REGULAR COHORTS
    examSubjects.forEach((subject, index) => {

        const batch = subject.batch || {};

        const batchId =
            batch._id ||
            batch.id ||
            subject.batchId ||
            "";

        const department =
            subject.department ||
            subject.departmentName ||
            subject.program ||
            subject.course ||
            subject.subjectDepartment ||
            "Unknown Department";

        const semester =
            Number(
                subject.semester ||
                selectedExam.semester ||
                0
            );

        const paperCode =
            subject.paperCode ||
            subject.subjectCode ||
            subject.code ||
            subject.courseCode ||
            "N/A";

        const batchName =
            batch.batchName ||
            subject.batchName ||
            "";

        const cohortKey = [
            String(batchId),
            String(semester),
            String(department).trim(),
            String(paperCode).trim()
        ].join("|");

        cohorts.push({
            key: cohortKey,
            batchId,
            batchName,
            department,
            semester,
            paperCode,
            cohortType: "Regular",
            subject,
            index
        });

    });

    // SUPPLEMENTARY COHORTS
    supplementaryParticipants.forEach((participant, index) => {

        const department =
            participant.department || "Unknown Department";

        const semester =
    normalizeSemester(participant.semester);

        const paperCode =
            participant.paperCode || "N/A";

        const admissionBatch =
            participant.admissionBatch || "Unknown Batch";

        const batchId = `SUPP-${admissionBatch}`;

        const cohortKey = [
            String(batchId),
            String(semester),
            String(department).trim(),
            String(paperCode).trim()
        ].join("|");

        cohorts.push({
            key: cohortKey,
            batchId,
            batchName: admissionBatch,
            department,
            semester,
            paperCode,
            cohortType: "Supplementary",
            subject: participant,
            index
        });

    });

// REMOVE DUPLICATES AND INVALID / EMPTY COHORTS
const uniqueCohorts = [
    ...new Map(
        cohorts.map(cohort => [
            cohort.key,
            cohort
        ])
    ).values()
].filter(cohort => {

    const semester = Number(cohort.semester);

    const batchId = String(cohort.batchId || "").trim();
    const department = String(cohort.department || "").trim();
    const paperCode = String(cohort.paperCode || "").trim();

    // Reject incomplete or invalid cohort information.
    if (
        !Number.isFinite(semester) ||
        semester <= 0 ||
        !batchId ||
        batchId === "undefined" ||
        batchId === "null" ||
        !department ||
        department === "Unknown Department" ||
        !paperCode ||
        paperCode === "N/A"
    ) {
        return false;
    }

    // Only display cohorts that have actual eligible students.
    return getCohortStudentCount(cohort) > 0;

});

    if (!uniqueCohorts.length) {

        container.innerHTML = `
            <div class="alert alert-warning">
                This examination has no available cohorts.
            </div>
        `;

        return;
    }

    // RENDER ROOM CARDS
    container.innerHTML = rooms.map(room => {

        const roomId = room._id || room.id;

        const roomName =
            room.roomNumber ||
            room.roomName ||
            room.name ||
            `Room ${roomId}`;

        if (!roomCohortSelections[roomId]) {
            roomCohortSelections[roomId] = [];
        }

        const selectedCohorts =
            roomCohortSelections[roomId];

        // COHORT CHECKBOXES
        const cohortHTML = uniqueCohorts.map(cohort => {

            const checked =
                selectedCohorts.includes(cohort.key);

            const allocationStats =
    getCohortAllocationStats(cohort);

const studentCount =
    allocationStats.total;

            const selectedRoomCount =
                getCohortSelectedRoomCount(cohort.key);

            return `
                <label class="cohort-checkbox-item">

                    <input
                        type="checkbox"
                        class="room-cohort-checkbox"
                        data-room-id="${roomId}"
                        data-cohort-key="${cohort.key}"
                        ${checked ? "checked" : ""}
                    >

                    <div class="cohort-checkbox-content">

                        <strong>${cohort.department}</strong>

                        <span>
                            Semester ${cohort.semester}
                        </span>

                        <span>
                            Paper: ${cohort.paperCode}
                        </span>

                        ${
                            cohort.batchName
                                ? `<span>Batch: ${cohort.batchName}</span>`
                                : ""
                        }

                        <span class="cohort-student-count">
    👥 Total: ${allocationStats.total}
</span>

<span class="cohort-allocated-count" style="color:#198754;">
    ✅ Allocated: ${allocationStats.allocated}
</span>

<span class="cohort-remaining-count" style="color:#dc3545;">
    ⏳ Remaining: ${allocationStats.remaining}
</span>

<span class="cohort-completion-status">
    ${
        allocationStats.completed
            ? "✅ COMPLETED"
            : "⏳ Pending"
    }
</span>

${
    allocationStats.completed
        ? `<strong style="color:#198754;">
               COMPLETED
           </strong>`
        : ""
}
                        <span
                            class="cohort-room-coverage"
                            data-cohort-key="${cohort.key}"
                        >
                            🏫 Selected in ${selectedRoomCount} room(s)
                        </span>

                    </div>

                </label>
            `;

        }).join("");

        const eligibleStudentCount =
            uniqueCohorts
                .filter(cohort =>
                    selectedCohorts.includes(cohort.key)
                )
                .reduce(
    (total, cohort) =>
        total + getRemainingStudentsForCohort(
            cohort.key
        ).length,
    0
);

        // ROOM CARD
        return `
            <div class="room-cohort-card"
                 data-room-id="${roomId}">

                <div class="room-cohort-header">
                    <h5>
                        <i class="bi bi-door-open"></i>
                        ${roomName}
                    </h5>
                </div>

                <div class="room-capacity">
                    Physical Capacity:
                    ${getRoomCapacity(room)} Students
                </div>

                <div class="room-allocation-preview">

                    <span>
                        Eligible Cohorts:
                        ${selectedCohorts.length}
                    </span>

                    <span>
                        Eligible Student Strength:
                        ${eligibleStudentCount}
                    </span>

                </div>

                <div class="room-generated-allocation">

    <div class="allocation-preview-title">
        <strong>Generated Allocation</strong>
    </div>

    <div class="allocation-preview-content">
        <span class="text-muted">
            Seating not generated yet.
        </span>
    </div>

</div>

                <div class="cohort-list">
    ${cohortHTML}
</div>

<div class="room-planning-actions mt-3">

    <button
        type="button"
        class="btn btn-primary btn-sm calculate-room-btn"
        data-room-id="${roomId}"
        ${roomAllocationState.confirmedByRoom[String(roomId)] ? "disabled" : ""}
    >
        <i class="bi bi-calculator"></i>
        Calculate This Room
    </button>

</div>

            </div>
        `;

        }).join("");


    // ==========================================
// ROOM-BY-ROOM CALCULATE AND CONFIRM EVENTS
// ==========================================

container.onclick = async function(event) {
    // --------------------------------------
    // UNDO ONE CONFIRMED ROOM
    // --------------------------------------

    const undoButton = event.target.closest(".undo-room-btn");

    if (undoButton) {

        const roomId = String(undoButton.dataset.roomId);

        const confirmedAllocations =
            roomAllocationState.confirmedByRoom[roomId];

        if (!confirmedAllocations) {
            return;
        }

        const room = rooms.find(room =>
            String(room._id || room.id) === roomId
        );

        const roomName =
            room?.roomNumber || "this room";

        const confirmation = await showAlert(
            "Undo Room Confirmation?",
            `Undo the allocation of ${confirmedAllocations.length} students in ${roomName}? These students will become available for allocation again.`,
            "question"
        );

        if (!confirmation.isConfirmed) {
            return;
        }

        // Release this room's confirmed students.
        delete roomAllocationState.confirmedByRoom[roomId];

        // Remove any pending calculation for this room.
        delete roomAllocationState.pendingByRoom[roomId];

        // Update the planning state.
        activeRoomPlanning.confirmedRooms =
            activeRoomPlanning.confirmedRooms.filter(
                id => String(id) !== roomId
            );

        activeRoomPlanning.allocatedRegisters =
            getAllocatedRegisterNumbers();

        activeRoomPlanning.pendingPlan = null;

        // Keep the existing cohort selections.
        // Re-render the room cards with this room unlocked.
        renderRoomCohortConfiguration();

        // Update allocation counts everywhere.
        refreshCohortAllocationDisplays();

        console.log(
            "Room confirmation undone:",
            roomId,
            confirmedAllocations.length
        );

        await showAlert(
            "Room Allocation Reverted",
            `${roomName} has been unlocked. Its students are available for allocation again.`,
            "success"
        );

        return;
    }
    // --------------------------------------
    // CALCULATE ONE ROOM
    // --------------------------------------

    const calculateButton =
        event.target.closest(".calculate-room-btn");

    if (calculateButton) {

        const roomId = String(
            calculateButton.dataset.roomId
        );

        if (roomAllocationState.confirmedByRoom[roomId]) {

            await showAlert(
                "Room Already Confirmed",
                "This room has already been confirmed.",
                "warning"
            );

            return;
        }

        const selectedKeys =
            roomCohortSelections[roomId] || [];

        if (!selectedKeys.length) {

            await showAlert(
                "Select Cohorts",
                "Please select at least one cohort for this room.",
                "warning"
            );

            return;
        }

        calculateButton.disabled = true;

        calculateButton.innerHTML = `
            <span class="spinner-border spinner-border-sm"></span>
            Calculating...
        `;

        try {

            const plan =
                buildRoomSpecificBenchPlan(roomId);

            if (!plan.success) {

                await showAlert(
                    "Unable to Allocate This Room",
                    plan.reason,
                    "warning"
                );

                console.warn(
                    "Room allocation planning failed:",
                    plan
                );

                return;
            }

            roomAllocationState.pendingByRoom[roomId] = plan;

            activeRoomPlanning.pendingPlan = plan;

            renderRoomSpecificPlanPreview(
                roomId,
                plan
            );

            console.log(
                "Room-specific allocation preview:",
                plan
            );

        } finally {

            calculateButton.disabled = Boolean(
                roomAllocationState.confirmedByRoom[roomId]
            );

            calculateButton.innerHTML = `
                <i class="bi bi-calculator"></i>
                Calculate This Room
            `;

        }

        return;
    }


    // --------------------------------------
    // CONFIRM ONE ROOM
    // --------------------------------------

    const confirmButton =
        event.target.closest(".confirm-room-btn");

    if (confirmButton) {

        const roomId = String(
            confirmButton.dataset.roomId
        );

        const pendingPlan =
            roomAllocationState.pendingByRoom[roomId];

        if (!pendingPlan) {

            await showAlert(
                "No Pending Allocation",
                "Calculate this room before confirming it.",
                "warning"
            );

            return;
        }

        const alreadyAllocated =
            getAllocatedRegisterNumbers();

        const hasDuplicate = pendingPlan.allocations.some(item =>
            alreadyAllocated.has(
                String(item.registerNumber).trim().toUpperCase()
            )
        );

        if (hasDuplicate) {

            await showAlert(
                "Duplicate Student Detected",
                "At least one student is already allocated to another confirmed room. This room cannot be confirmed.",
                "error"
            );

            return;
        }

        const confirmation = await showAlert(
            "Confirm Room Allocation?",
            `Confirm ${pendingPlan.studentCount} students for Room ${pendingPlan.roomNumber}?`,
            "question"
        );

        if (!confirmation.isConfirmed) {
            return;
        }

        // Save the confirmed allocations.
        roomAllocationState.confirmedByRoom[roomId] =
            pendingPlan.allocations;

        delete roomAllocationState.pendingByRoom[roomId];

        activeRoomPlanning.confirmedRooms.push(roomId);

        activeRoomPlanning.allocatedRegisters =
            getAllocatedRegisterNumbers();

        activeRoomPlanning.pendingPlan = null;

        // Lock this room's cohort selections.
        const roomCard = confirmButton.closest(
            ".room-cohort-card"
        );

        if (roomCard) {

            roomCard
                .querySelectorAll(".room-cohort-checkbox")
                .forEach(checkbox => {
                    checkbox.disabled = true;
                });

                        // Add Undo Room button.
        const roomActions = roomCard?.querySelector(
            ".room-planning-actions"
        );

        if (roomActions) {

            roomActions.querySelector(".undo-room-btn")?.remove();

            const undoButton = document.createElement("button");

            undoButton.type = "button";
            undoButton.className = "btn btn-outline-danger btn-sm undo-room-btn";
            undoButton.dataset.roomId = roomId;

            undoButton.innerHTML = `
                <i class="bi bi-arrow-counterclockwise"></i>
                Undo Room
            `;

            roomActions.appendChild(undoButton);
        }

            const calculateButton =
                roomCard.querySelector(".calculate-room-btn");

            if (calculateButton) {
                calculateButton.disabled = true;
            }

        }

        // Refresh counts across every room.
        refreshCohortAllocationDisplays();

        // Show confirmation status.
        renderRoomSpecificPlanPreview(
            roomId,
            {
                ...pendingPlan,
                confirmed: true
            }
        );

        const content = roomCard?.querySelector(
            ".allocation-preview-content"
        );

        if (content) {

            content.insertAdjacentHTML(
                "afterbegin",
                `
                    <div class="alert alert-success py-2">
                        <strong>
                            <i class="bi bi-check-circle-fill"></i>
                            Room Confirmed
                        </strong>
                        <br>
                        ${pendingPlan.studentCount} students successfully confirmed.
                    </div>
                `
            );

            content.querySelector(
                ".confirm-room-btn"
            )?.remove();

        }

        console.log(
            "Confirmed room allocation:",
            roomId,
            roomAllocationState.confirmedByRoom[roomId]
        );

        await showAlert(
            "Room Confirmed!",
            `Room ${pendingPlan.roomNumber} has been confirmed successfully.`,
            "success"
        );

    }

};

    // CHECKBOX EVENTS
    container
        .querySelectorAll(".room-cohort-checkbox")
        .forEach(checkbox => {

            checkbox.addEventListener("change", function() {

                const roomId =
                    this.dataset.roomId;

                const cohortKey =
                    this.dataset.cohortKey;

                if (!roomCohortSelections[roomId]) {
                    roomCohortSelections[roomId] = [];
                }

                const selections =
                    roomCohortSelections[roomId];

                // Previous allocation is no longer valid.
                cachedAllocationPlan = null;

                // Discard this room's outdated pending allocation.
delete roomAllocationState.pendingByRoom[roomId];

activeRoomPlanning.pendingPlan = null;

                // Clear old allocation preview.
                updateRoomAllocationPreview([]);

                if (this.checked) {

                    if (!selections.includes(cohortKey)) {
                        selections.push(cohortKey);
                    }

                } else {

                    roomCohortSelections[roomId] =
                        selections.filter(
                            key => key !== cohortKey
                        );

                }

                // ==========================================
// UPDATE ELIGIBLE COHORTS AND STUDENT COUNT
// ==========================================

const roomCard =
    this.closest(".room-cohort-card");

const selectedKeys =
    roomCohortSelections[roomId] || [];

const eligibleCohortCount =
    selectedKeys.length;

const eligibleStudentCount =
    selectedKeys.reduce((total, key) => {

        const cohort =
            uniqueCohorts.find(
                item => item.key === key
            );

        return total + (
    cohort
        ? getRemainingStudentsForCohort(
            cohort.key
        ).length
        : 0
);

    }, 0);

const allocationPreview =
    roomCard?.querySelector(
        ".room-allocation-preview"
    );

if (allocationPreview) {

    allocationPreview.innerHTML = `

        <span>
            Eligible Cohorts:
            ${eligibleCohortCount}
        </span>

        <span>
            Eligible Student Strength:
            ${eligibleStudentCount}
        </span>

    `;

}

                // UPDATE ROOM COVERAGE COUNTS
                document
                    .querySelectorAll(".cohort-room-coverage")
                    .forEach(element => {

                        const key =
                            element.dataset.cohortKey;

                        element.textContent =
                            `🏫 Selected in ${getCohortSelectedRoomCount(key)} room(s)`;

                    });

                console.log(
                    "Room cohort selections:",
                    roomCohortSelections
                );

            });

        });

}

/* ==========================================
   FORMAT CONTINUOUS REGISTER RANGES
========================================== */

function formatRegisterRanges(registerNumbers) {

    const numbers = [...new Set(
        registerNumbers.map(reg =>
            String(reg).trim().toUpperCase()
        )
    )].sort((a, b) => {

        const matchA = a.match(/^(.*?)(\d+)$/);
        const matchB = b.match(/^(.*?)(\d+)$/);

        if (matchA && matchB) {

            if (matchA[1] !== matchB[1]) {
                return matchA[1].localeCompare(matchB[1]);
            }

            return Number(matchA[2]) - Number(matchB[2]);
        }

        return a.localeCompare(b, undefined, {
            numeric: true
        });

    });

    if (!numbers.length) return "—";

    const ranges = [];

    let start = numbers[0];
    let previous = numbers[0];

    function getParts(reg) {
        const match = reg.match(/^(.*?)(\d+)$/);

        return match
            ? {
                prefix: match[1],
                number: Number(match[2]),
                width: match[2].length
            }
            : null;
    }

    function addRange(first, last) {

        if (first === last) {
            ranges.push(first);
        } else {
            ranges.push(`${first} – ${last}`);
        }

    }

    for (let i = 1; i < numbers.length; i++) {

        const current = numbers[i];

        const previousParts = getParts(previous);
        const currentParts = getParts(current);

        const consecutive =
            previousParts &&
            currentParts &&
            previousParts.prefix === currentParts.prefix &&
            currentParts.number === previousParts.number + 1;

        if (consecutive) {

            previous = current;

        } else {

            addRange(start, previous);

            start = current;
            previous = current;

        }

    }

    addRange(start, previous);

    return ranges.join(", ");

}

// ==========================================
// RENDER ONE ROOM'S PROPOSED ALLOCATION
// ==========================================

function renderRoomSpecificPlanPreview(roomId, plan) {

    const card = document.querySelector(
        `.room-cohort-card[data-room-id="${roomId}"]`
    );

    if (!card) return;

    const content = card.querySelector(
        ".allocation-preview-content"
    );

    const summary = card.querySelector(
        ".room-allocation-preview"
    );

    if (!content) return;

    const room = rooms.find(item =>
        String(item._id || item.id) === String(roomId)
    );

    const capacity = room ? getRoomCapacity(room) : 0;

    const allocated = plan.allocations.length;

    const remainingSeats = Math.max(0, capacity - allocated);

    // =====================================
    // GROUP ACTUAL ALLOCATIONS BY COHORT
    // =====================================

    const cohortGroups = new Map();

    plan.allocations.forEach(item => {

        const registerNumber =
            String(item.registerNumber || "")
                .trim()
                .toUpperCase();

        const student = students.find(student =>
            getRegisterNumber(student) === registerNumber
        );

        if (!student) return;

        const cohortKey = getStudentCohortKey(student);

        if (!cohortGroups.has(cohortKey)) {
            cohortGroups.set(cohortKey, []);
        }

        cohortGroups.get(cohortKey).push(item);

    });

    // =====================================
    // COHORT-WISE SUMMARY
    // =====================================

    let cohortHTML = "";

    cohortGroups.forEach((items, cohortKey) => {

        const parts = String(cohortKey).split("|");

        const department = parts[2] || "Unknown";

        const paperCode = parts[3] || "";

        const registers = items.map(item =>
            item.registerNumber
        );

        const ranges = formatRegisterRanges(registers);

        cohortHTML += `
            <tr>
                <td>
                    <strong>${escapeHtml(department)}</strong>
                    <br>
                    <small>${escapeHtml(paperCode)}</small>
                </td>

                <td>
                    ${items.length}
                </td>

                <td>
                    ${escapeHtml(ranges)}
                </td>
            </tr>
        `;

    });

    // =====================================
    // INDIVIDUAL BENCH DETAILS
    // =====================================

    let benchHTML = "";

    plan.plannedBenches.forEach((bench, index) => {

        const studentsHTML = bench.students.map((student, i) => {

            const seat = bench.seats[i];

            return `
                <div class="small border-bottom py-1">

                    <strong>
                        ${escapeHtml(getRegisterNumber(student))}
                    </strong>

                    — ${escapeHtml(student.name || "Unknown")}

                    <span class="text-muted">
                        | ${seat.column}-${seat.bench}-${seat.seat}
                    </span>

                </div>
            `;

        }).join("");

        benchHTML += `
            <div class="border rounded p-2 mb-2">

                <strong>
                    Bench ${index + 1}
                    (${bench.benchKey})
                </strong>

                ${studentsHTML}

            </div>
        `;

    });

    // =====================================
    // DISPLAY COMPLETE PREVIEW
    // =====================================

    content.innerHTML = `

        <div class="alert alert-success py-2">

            <strong>
                Allocation calculated successfully!
            </strong>

            <br>

            Review the cohort-wise allocation before confirming.

        </div>

        <h6>ROOM ${escapeHtml(String(plan.roomNumber))} — SUMMARY</h6>

        <div class="row g-2 mb-3">

            <div class="col-4">
                <div class="border rounded p-2 text-center">
                    <strong>${capacity}</strong>
                    <br>
                    <small>Capacity</small>
                </div>
            </div>

            <div class="col-4">
                <div class="border rounded p-2 text-center">
                    <strong class="text-success">${allocated}</strong>
                    <br>
                    <small>Allocated</small>
                </div>
            </div>

            <div class="col-4">
                <div class="border rounded p-2 text-center">
                    <strong>${remainingSeats}</strong>
                    <br>
                    <small>Empty Seats</small>
                </div>
            </div>

        </div>

        <h6>COHORT-WISE ALLOCATION</h6>

        <div class="table-responsive">

            <table class="table table-bordered table-sm">

                <thead>
                    <tr>
                        <th>Cohort</th>
                        <th>Allocated</th>
                        <th>Register Numbers</th>
                    </tr>
                </thead>

                <tbody>
                    ${cohortHTML}
                </tbody>

            </table>

        </div>

        <div class="alert alert-warning py-2">

            <strong>Selected students not allocated in this room:</strong>

            ${plan.unallocatedCount || 0}

            <br>

            These students remain available for subsequent rooms.

        </div>

        <h6>BENCH-WISE STUDENT DETAILS</h6>

        ${benchHTML}

        ${
            plan.confirmed
                ? `
                    <div class="alert alert-success">
                        <strong>Room allocation confirmed.</strong>
                    </div>
                `
                : `
                    <button
                        type="button"
                        class="btn btn-success btn-sm confirm-room-btn mt-2"
                        data-room-id="${roomId}"
                    >
                        <i class="bi bi-check-circle"></i>
                        Confirm This Room
                    </button>
                `
        }

    `;

    if (summary) {

        summary.innerHTML = `

            <span>Physical Capacity: ${capacity}</span>

            <span>Allocated: ${allocated}</span>

            <span>Empty Seats: ${remainingSeats}</span>

        `;

    }

}

/* ==========================================
   RENDER ACTUAL ROOM-WISE ALLOCATION
========================================== */

function updateRoomAllocationPreview(sourceSeating = seating) {

    const studentMap = new Map();

    students.forEach(student => {

        const registerNumber =
            getRegisterNumber(student);

        if (registerNumber) {
            studentMap.set(registerNumber, student);
        }

    });

    document
        .querySelectorAll(".room-cohort-card")
        .forEach(card => {

            const roomId =
                String(card.dataset.roomId || "");

            const room = rooms.find(room =>
                String(room._id || room.id) === roomId
            );

            if (!room) return;

            const roomNumber =
                String(room.roomNumber || "");

            const roomSeating = sourceSeating.filter(item => {

                return (
                    String(item.roomId || "") === roomId ||
                    (
                        !item.roomId &&
                        String(item.roomNumber || "") === roomNumber
                    )
                );

            });

            const capacity =
                getRoomCapacity(room);

            const allocated =
                roomSeating.length;

            const remaining =
                Math.max(0, capacity - allocated);

            const cohortGroups = new Map();

            roomSeating.forEach(item => {

                const registerNumber =
                    String(item.registerNumber || "")
                        .trim()
                        .toUpperCase();

                const student =
                    studentMap.get(registerNumber);

                if (!student) {
                    console.warn(
                        "Student not found for allocation preview:",
                        registerNumber
                    );
                    return;
                }

                const cohortKey =
                    getStudentCohortKey(student);

                if (!cohortKey) return;

                if (!cohortGroups.has(cohortKey)) {
                    cohortGroups.set(cohortKey, []);
                }

                cohortGroups.get(cohortKey).push(registerNumber);

            });

            const content =
                card.querySelector(
                    ".allocation-preview-content"
                );

            if (!content) return;

            if (!allocated) {

                content.innerHTML = `
                    <span class="text-muted">
                        Seating not generated yet.
                    </span>
                `;

            } else {

                let rows = "";

                cohortGroups.forEach((registers, key) => {

                    const parts = key.split("|");

                    const department =
                        parts[2] || "Unknown";

                    const paperCode =
                        parts[3] || "";

                    const ranges =
                        formatRegisterRanges(registers);

                    rows += `
                        <div class="allocation-cohort-row">

                            <div class="allocation-cohort-name">
                                <strong>
                                    ${escapeHtml(department)}
                                </strong>

                                <small>
                                    ${escapeHtml(paperCode)}
                                </small>
                            </div>

                            <div class="allocation-cohort-count">
                                ${registers.length} students
                            </div>

                            <div class="allocation-register-range">
                                ${escapeHtml(ranges)}
                            </div>

                        </div>
                    `;

                });

                content.innerHTML = rows || `
                    <span class="text-warning">
                        Unable to identify cohort details.
                    </span>
                `;

            }

            const summary =
                card.querySelector(".room-allocation-preview");

            if (summary) {

                summary.innerHTML = `

                    <span>
                        Physical Capacity:
                        ${capacity}
                    </span>

                    <span>
                        Allocated:
                        ${allocated}
                    </span>

                    <span>
                        Remaining:
                        ${remaining}
                    </span>

                `;

            }

        });

}
/* ==========================================
   LOAD MASTER STUDENTS
========================================== */

async function loadMasterStudents() {

    try {

        const response =
            await fetch(
                STUDENTS_API,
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
                "Unable to load students."
            );

        }


        if (Array.isArray(data)) {

            masterStudents = data;

        }

        else if (
            Array.isArray(data.students)
        ) {

            masterStudents =
                data.students;

        }

        else if (
            Array.isArray(data.data)
        ) {

            masterStudents =
                data.data;

        }

        else {

            masterStudents = [];

        }


        console.log(
            `✅ ${masterStudents.length} master students loaded.`
        );

    }

    catch (error) {

        console.error(
            "❌ Master students loading error:",
            error
        );

        masterStudents = [];

        showAlert(
            "Unable to Load Students",
            error.message,
            "error"
        );

    }

}


/* ==========================================
   ADDITIONAL ENTRIES
========================================== */

function loadAdditionalEntries() {

    try {

        const saved =
            JSON.parse(
                localStorage.getItem(
                    "nominalRolls"
                )
            );


        if (!Array.isArray(saved)) {

            return [];

        }


        return saved;

    }

    catch (error) {

        console.error(
            "❌ Additional Entries error:",
            error
        );

        return [];

    }

}


/* ==========================================
   NORMALIZE DEPARTMENT
========================================== */

function normalizeDepartment(
    department
) {

    return String(
        department || ""
    )
        .trim()
        .toUpperCase();

}


/* ==========================================
   REGISTER NUMBER
========================================== */

function getRegisterNumber(
    student
) {

    return String(
        student?.registerNumber ||
        student?.regNo ||
        ""
    )
        .trim()
        .toUpperCase();

}


/* ==========================================
   GET EXAM DEPARTMENTS
========================================== */

function getExamDepartments(exam) {

    const departments = [];

    if (Array.isArray(exam?.subjects)) {

        exam.subjects.forEach(subject => {

            const normalized =
                normalizeDepartment(
                    subject?.department
                );

            if (
                normalized &&
                !departments.includes(normalized)
            ) {
                departments.push(normalized);
            }

        });

    }

    return departments;
}

/* ==========================================
   ALLOWED MASTER DEPARTMENTS
========================================== */

function getAllowedStudentDepartments(
    examDepartments
) {

    const allowed =
        new Set();


    examDepartments.forEach(
        department => {

            /*
               Examination uses:

               BCOM.CA/CP

               Master students use:

               BCOM.CA
               BCOM.CP
            */

            if (
                department ===
                "BCOM.CA/CP"
            ) {

                allowed.add(
                    "BCOM.CA"
                );

                allowed.add(
                    "BCOM.CP"
                );

            }

            else {

                allowed.add(
                    department
                );

            }

        }
    );


    return allowed;

}


/* ==========================================
   GET ADDITIONAL STUDENTS
========================================== */

function getAdditionalStudents(
    examId
) {

    const entries =
        loadAdditionalEntries();


    const currentEntry =
        entries.find(
            entry =>
                String(
                    entry.examId
                ) ===
                String(
                    examId
                )
        );


    if (
        currentEntry &&
        Array.isArray(
            currentEntry.students
        )
    ) {

        return currentEntry.students;

    }


    return [];

}

/* ==========================================
   GET ID VALUE
========================================== */

function getIdValue(value) {

    if (!value) {
        return "";
    }


    if (
        typeof value === "object" &&
        value._id
    ) {

        return String(
            value._id
        );

    }


    return String(
        value
    );

}


/* ==========================================
   GET STUDENT BATCH ID
========================================== */

function getStudentBatchId(student) {

    if (!student) {
        return "";
    }


    if (student.batch) {

        if (
            typeof student.batch ===
            "object" &&
            student.batch._id
        ) {

            return String(
                student.batch._id
            );

        }


        return String(
            student.batch
        );

    }


    if (student.batchId) {

        return String(
            student.batchId
        );

    }


    if (student.admissionBatch) {

    return `SUPP-${String(student.admissionBatch)}`;

}

return "";

}


/* ==========================================
   GET PAPER KEY
========================================== */

function getPaperKey(paper) {

    if (!paper) {
        return "";
    }


    const code =
        String(
            paper.subjectCode || ""
        )
            .trim()
            .toUpperCase();


    const name =
        String(
            paper.subjectName || ""
        )
            .trim()
            .toLowerCase()
            .replace(
                /\s+/g,
                " "
            );


    /*
       Prefer subject code.

       If no code exists, use subject name.
    */

    return (
        code ||
        name
    );

}

/* ==========================================
   CREATE MIXED STUDENT ORDER
========================================== */

function createMixedStudentOrder(
    studentList
) {

    if (
        !Array.isArray(studentList) ||
        studentList.length === 0
    ) {

        return [];

    }


    /*
       Group students by department.
    */

    const departmentGroups = {};

    studentList.forEach(
        student => {

            const department =
                normalizeDepartment(
                    student?.department
                ) || "UNKNOWN";


            if (
                !departmentGroups[
                    department
                ]
            ) {

                departmentGroups[
                    department
                ] = [];

            }


            departmentGroups[
                department
            ].push(student);

        }
    );


    /*
       Shuffle every department group.
    */

    Object.values(
        departmentGroups
    ).forEach(
        group => {

            for (
                let i =
                    group.length - 1;
                i > 0;
                i--
            ) {

                const j =
                    Math.floor(
                        Math.random() *
                        (i + 1)
                    );


                [
                    group[i],
                    group[j]
                ] = [
                    group[j],
                    group[i]
                ];

            }

        }
    );


    /*
       Arrange departments in a
       rotating order.

       This prevents the students
       from one department appearing
       together in the initial order.
    */

    const departments =
        Object.keys(
            departmentGroups
        );


    /*
       Shuffle department order.
    */

    for (
        let i =
            departments.length - 1;
        i > 0;
        i--
    ) {

        const j =
            Math.floor(
                Math.random() *
                (i + 1)
            );


        [
            departments[i],
            departments[j]
        ] = [
            departments[j],
            departments[i]
        ];

    }


    /*
       Build the final mixed list.
    */

    const result = [];

    let remaining = true;

    while (remaining) {

        remaining = false;


        for (
            const department
            of departments
        ) {

            const group =
                departmentGroups[
                    department
                ];


            if (
                group &&
                group.length > 0
            ) {

                result.push(
                    group.shift()
                );

                remaining = true;

            }

        }

    }


    return result;

}
/* ==========================================
   FIND STUDENT EXAM PAPER
========================================== */

function findStudentExamPaper(
    student,
    exam
) {

    if (
        !student ||
        !exam ||
        !Array.isArray(
            exam.subjects
        )
    ) {

        return null;

    }


    const studentBatchId =
        getStudentBatchId(
            student
        );


    const studentSemester =
        Number(
            student.semester
        );


    const studentDepartment =
        normalizeDepartment(
            student.department
        );


    if (
        !studentBatchId ||
        !studentSemester ||
        !studentDepartment
    ) {

        return null;

    }


    const paper =
        exam.subjects.find(
            subject => {

                const subjectBatchId =
                    getIdValue(
                        subject.batch
                    );


                const subjectSemester =
                    Number(
                        subject.semester
                    );


                const subjectDepartment =
                    normalizeDepartment(
                        subject.department
                    );


                /*
                   Normal department match
                */

                if (
                    subjectDepartment ===
                    studentDepartment
                ) {

                    return (

                        subjectBatchId ===
                        studentBatchId

                        &&

                        subjectSemester ===
                        studentSemester

                    );

                }


                /*
                   Backward compatibility
                   for BCOM.CA/CP.
                */

                if (
                    subjectDepartment ===
                    "BCOM.CA/CP"
                ) {

                    return (

                        (
                            studentDepartment ===
                                "BCOM.CA"

                            ||

                            studentDepartment ===
                                "BCOM.CP"
                        )

                        &&

                        subjectBatchId ===
                        studentBatchId

                        &&

                        subjectSemester ===
                        studentSemester

                    );

                }


                return false;

            }
        );


    return paper || null;

}



/* ==========================================
   UPDATE SELECTED EXAM
========================================== */

function updateSelectedExam() {

    if (!examSelect) return;


    selectedExamId =
        examSelect.value;


    selectedExam =
        exams.find(
            exam =>
                String(exam._id) ===
                String(selectedExamId)
        );

    // Update room-wise cohorts
    roomCohortSelections = {};

    // Reset all previous room allocation data
// whenever a different examination is selected.

roomAllocationState = {
    confirmedByRoom: {},
    pendingByRoom: {}
};

activeRoomPlanning = {
    currentRoomIndex: 0,
    roomOrder: [],
    confirmedRooms: [],
    pendingPlan: null,
    allocatedRegisters: new Set()
};

cachedAllocationPlan = null;

    renderRoomCohortConfiguration();

    /* --------------------------------------
       NO EXAM SELECTED
    -------------------------------------- */

    if (!selectedExam) {

        students = [];

        seating = [];

        localStorage.removeItem(
            "smartseatGeneratedReport"
        );

        updateStatistics();

        updateAdditionalStatus();

        renderSeatingTable();

        return;

    }


    /* --------------------------------------
   EXAMINATION DATA
-------------------------------------- */

const participating =
    Array.isArray(selectedExam.participatingSemesters)
        ? selectedExam.participatingSemesters
        : [];

const examSubjects =
    Array.isArray(selectedExam.subjects)
        ? selectedExam.subjects
        : [];

const supplementaryParticipants =
    Array.isArray(selectedExam.supplementaryParticipants)
        ? selectedExam.supplementaryParticipants
        : [];


/* --------------------------------------
   CHECK EXAMINATION PARTICIPANTS
-------------------------------------- */

if (
    !examSubjects.length &&
    !supplementaryParticipants.length
) {

    students = [];

    seating = [];

    updateStatistics();

    renderSeatingTable();

    showAlert(
        "No Examination Participants",
        "This examination has neither regular subjects nor selected supplementary participants.",
        "warning"
    );

    return;

}


/* --------------------------------------
   FIND ELIGIBLE REGULAR STUDENTS
-------------------------------------- */

const examStudents = [];

if (
    participating.length > 0 &&
    examSubjects.length > 0
) {

    masterStudents.forEach(student => {

        const studentBatchId =
            getStudentBatchId(student);

        const studentSemester =
            Number(student.semester);

        const studentDepartment =
            normalizeDepartment(student.department);

        if (
            !studentBatchId ||
            !studentSemester ||
            !studentDepartment
        ) {
            return;
        }


        const participant =
            participating.find(item => {

                const participantBatchId =
                    getIdValue(item.batch);

                return (
                    participantBatchId === studentBatchId &&
                    Number(item.semester) === studentSemester
                );

            });


        if (!participant) return;


        const paper =
            findStudentExamPaper(
                student,
                selectedExam
            );


        if (!paper) {

            examStudents.push({

                ...student,

                __paperMissing: true,

                __paper: null

            });

            return;

        }


        examStudents.push({

            ...student,

            __paperMissing: false,

            __paper: paper

        });

    });

}


/* --------------------------------------
   CHECK MISSING REGULAR PAPER INFORMATION
-------------------------------------- */

const studentsWithoutPaper =
    examStudents.filter(
        student => student.__paperMissing
    );

if (studentsWithoutPaper.length > 0) {

    console.error(
        "Students without examination paper:",
        studentsWithoutPaper
    );

    students = [];

    seating = [];

    updateStatistics();

    renderSeatingTable();

    showAlert(
        "Paper Information Missing",
        `${studentsWithoutPaper.length} student(s) could not be matched to an examination paper for their batch, semester and department. Seating cannot be generated safely.`,
        "error"
    );

    return;

}


/* --------------------------------------
   PREPARE SUPPLEMENTARY STUDENTS
-------------------------------------- */

const supplementaryStudents =
    supplementaryParticipants.map(participant => {

        const admissionBatch =
            String(participant.admissionBatch || "Unknown Batch");

        const paper = {

            subjectCode: participant.paperCode,

            subjectName: participant.paperName,

            paperCode: participant.paperCode,

            paperName: participant.paperName,

            department: participant.department,

            semester: normalizeSemester(participant.semester)

        };

        return {

            _id: String(participant.supplementaryStudentId),

            supplementaryStudentId:
                participant.supplementaryStudentId,

            registerNumber:
                participant.registerNumber,

            name:
                participant.name,

            department:
                participant.department,

            programme:
                participant.programme,

            semester:
    normalizeSemester(participant.semester),
            admissionBatch,

            // Synthetic ID keeps supplementary groups
            // separate from regular MongoDB batch IDs.
            batchId: `SUPP-${admissionBatch}`,

            batchName: admissionBatch,

            __supplementaryEntry: true,

            __paperMissing: false,

            __paper: paper

        };

    });
    
   /* --------------------------------------
   COMBINE WITHOUT DUPLICATES
-------------------------------------- */

const combinedStudents = [

    ...examStudents

];


const existingRegisters = new Set();


/* ======================================
   ADD REGULAR STUDENT REGISTER NUMBERS
====================================== */

combinedStudents.forEach(student => {

    const registerNumber =
        getRegisterNumber(student);

    if (registerNumber) {

        existingRegisters.add(
            String(registerNumber).trim().toUpperCase()
        );

    }

});


/* ======================================
   ADD SUPPLEMENTARY STUDENTS
====================================== */

supplementaryStudents.forEach(student => {

    const registerNumber =
        getRegisterNumber(student);

    const normalizedRegister =
        String(registerNumber || "")
            .trim()
            .toUpperCase();

    if (
        normalizedRegister &&
        !existingRegisters.has(normalizedRegister)
    ) {

        combinedStudents.push(student);

        existingRegisters.add(normalizedRegister);

    }

});


/* ======================================
   ADDITIONAL ENTRIES
====================================== */

const additionalStudents =
    getAdditionalStudents(selectedExam._id);


additionalStudents.forEach(student => {

    student.__additionalEntry = true;

    const paper =
        findStudentExamPaper(
            student,
            selectedExam
        );

    student.__paper = paper || null;

    student.__paperMissing = !paper;

});


const additionalWithoutPaper =
    additionalStudents.filter(
        student => student.__paperMissing
    );


if (additionalWithoutPaper.length > 0) {

    console.warn(
        "Additional entries without paper information:",
        additionalWithoutPaper
    );

}


additionalStudents
    .filter(student => !student.__paperMissing)
    .forEach(student => {

        const registerNumber =
            getRegisterNumber(student);

        const normalizedRegister =
            String(registerNumber || "")
                .trim()
                .toUpperCase();

        if (
            normalizedRegister &&
            !existingRegisters.has(normalizedRegister)
        ) {

            combinedStudents.push(student);

            existingRegisters.add(normalizedRegister);

        }

    });

    /* --------------------------------------
       SAVE CURRENT STUDENTS
    -------------------------------------- */

    students =
        combinedStudents;

    // Refresh room-wise cohort counts
// using the newly loaded student records.

renderRoomCohortConfiguration();


    /* --------------------------------------
       CLEAR OLD SEATING
    -------------------------------------- */

    seating = [];


    localStorage.removeItem(
        "smartseatGeneratedReport"
    );


    updateStatistics();

    updateAdditionalStatus();

    renderSeatingTable();


    /* --------------------------------------
       DEBUG INFORMATION
    -------------------------------------- */

    console.log(
        "================================"
    );

    console.log(
        "Selected Examination:",
        selectedExam.examName
    );

    console.log(
        "Participating Batch/Semesters:",
        participating
    );

    console.log(
        "Exam Subjects:",
        examSubjects
    );

    console.log(
        "Master Students:",
        masterStudents.length
    );

    console.log(
        "Eligible Students:",
        examStudents.length
    );

    console.log(
        "Additional Entries:",
        additionalStudents.length
    );

    console.log(
        "Total Students for Seating:",
        students.length
    );

    console.log(
        "================================"
    );

}


/* ==========================================
   ROOM CAPACITY
========================================== */

function getRoomCapacity(
    room
) {

    const left =
        Number(
            room?.rowsLeft || 0
        );


    const right =
        Number(
            room?.rowsRight || 0
        );


    const perBench =
        Number(
            room?.studentsPerBench || 0
        );


    return (
        (left + right) *
        perBench
    );

}

/* =========================================================
   SEAT LABELS
========================================================= */

function getSeatLabelsForCapacity(capacity) {

    const count =
        Math.max(
            0,
            Number(capacity) || 0
        );

    /*
       SmartSeat physical seat order:

       1 student  → A

       2 students → A, B

       3 students → A, C, B
    */

    if (count === 1) {
        return ["A"];
    }

    if (count === 2) {
        return ["A", "B"];
    }

    if (count === 3) {
        return ["A", "C", "B"];
    }

    const labels = [
        "A",
        "C",
        "B",
        "D",
        "E",
        "F",
        "G",
        "H",
        "I",
        "J"
    ];

    return labels.slice(
        0,
        count
    );
}

/* ==========================================
   CREATE PHYSICAL SEATS
========================================== */

function createRoomSeats(
    room
) {

    const seats = [];

    const rowsLeft =
        Number(room?.rowsLeft || 0);

    const rowsRight =
        Number(room?.rowsRight || 0);

    const studentsPerBench =
        Number(room?.studentsPerBench || 0);

    if (studentsPerBench <= 0) {
        return seats;
    }

    const seatLabels =
        getSeatLabelsForCapacity(
            studentsPerBench
        );

    function addColumnSeats(column, rows) {

        for (
            let bench = 1;
            bench <= rows;
            bench++
        ) {

            seatLabels.forEach(
                seat => {

                    seats.push({

                        roomId: room._id,

                        roomNumber:
                            room.roomNumber,

                        column,

                        bench,

                        seat

                    });

                }
            );

        }

    }

    addColumnSeats("A", rowsLeft);
    addColumnSeats("B", rowsRight);

    return seats;

}


/* ==========================================
   GROUP STUDENTS BY DEPARTMENT
========================================== */

function groupStudentsByDepartment(
    studentList
) {

    const groups = {};


    studentList.forEach(
        student => {

            const department =
                normalizeDepartment(
                    student.department
                );


            const key =
                department ||
                "UNKNOWN";


            if (
                !groups[key]
            ) {

                groups[key] = [];

            }


            groups[key].push(
                student
            );

        }
    );


    return groups;

}

/* ==========================================
   GET STUDENT PAPER
========================================== */

function getStudentPaperKey(student) {

    /*
       First use the paper already matched
       during updateSelectedExam().
    */

    if (
        student &&
        student.__paper
    ) {

        const paperKey =
            getPaperKey(
                student.__paper
            );

        if (paperKey) {
            return paperKey;
        }

    }


    /*
       Fallback:
       determine the paper directly from
       the student's department.
    */

    if (
        !selectedExam ||
        !Array.isArray(
            selectedExam.subjects
        )
    ) {

        return "UNKNOWN_PAPER";

    }


    const studentDepartment =
        normalizeDepartment(
            student?.department
        );


    if (!studentDepartment) {

        return "UNKNOWN_PAPER";

    }


    const matchingSubject =
        selectedExam.subjects.find(
            subject => {

                const subjectDepartment =
    normalizeDepartment(
        subject?.department
    );

/*
   BCOM.CA/CP represents
   both BCOM.CA and BCOM.CP.
*/

if (
    subjectDepartment ===
    "BCOM.CA/CP"
) {
    return (
        studentDepartment === "BCOM.CA" ||
        studentDepartment === "BCOM.CP"
    );
}

return (
    subjectDepartment ===
    studentDepartment
);

            }
        );


    if (!matchingSubject) {

        return "UNKNOWN_PAPER";

    }


    /*
       Prefer subject code.
    */

    if (
        matchingSubject.subjectCode &&
        String(
            matchingSubject.subjectCode
        ).trim()
    ) {

        return String(
            matchingSubject.subjectCode
        )
            .trim()
            .toUpperCase();

    }


    /*
       Otherwise use subject name.
    */

    if (
        matchingSubject.subjectName &&
        String(
            matchingSubject.subjectName
        ).trim()
    ) {

        return String(
            matchingSubject.subjectName
        )
            .trim()
            .toUpperCase();

    }


    return "UNKNOWN_PAPER";

}

function normalizeSemester(value) {

    if (value === null || value === undefined) {
        return null;
    }

    const semester = String(value).trim().toUpperCase();

    const romanSemesters = {
        I: 1,
        II: 2,
        III: 3,
        IV: 4,
        V: 5,
        VI: 6,
        VII: 7,
        VIII: 8
    };

    if (romanSemesters[semester]) {
        return romanSemesters[semester];
    }

    const numericSemester = Number(semester);

    if (
        Number.isInteger(numericSemester) &&
        numericSemester > 0
    ) {
        return numericSemester;
    }

    return null;
}
/* ==========================================
   GET STUDENT COHORT KEY
========================================== */

function getStudentCohortKey(student) {

    if (!student || !selectedExam) {
        return null;
    }

    const isSupplementary =
        Boolean(student.__supplementaryEntry);

    const paper = student.__paper;

    if (!paper) {
        return null;
    }

    const batchId = isSupplementary
        ? getStudentBatchId(student)
        : (
            getIdValue(paper.batch) ||
            String(paper.batchId || "")
        );

    const semester = normalizeSemester(
    paper.semester ?? student.semester
);

    const department = normalizeDepartment(
        paper.department ||
        paper.departmentName ||
        paper.program ||
        paper.course ||
        paper.subjectDepartment ||
        student.department
    );

    const paperCode = String(
        paper.paperCode ||
        paper.subjectCode ||
        paper.code ||
        paper.courseCode ||
        ""
    ).trim();

    if (
        !batchId ||
        !semester ||
        !department ||
        !paperCode
    ) {
        return null;
    }

    return [
        String(batchId),
        String(semester),
        department,
        paperCode
    ].join("|");

}

/* ==========================================
   CHECK BENCH COMPATIBILITY
========================================== */

function canSitTogether(
    firstStudent,
    secondStudent,
    currentBenchStudents = []
) {

    const studentsOnBench = [
        ...currentBenchStudents
    ];

    /*
       --------------------------------------
       RULE 1
       Different departments only
       --------------------------------------
    */

    const firstDepartment =
        normalizeDepartment(
            firstStudent?.department
        );

    const secondDepartment =
        normalizeDepartment(
            secondStudent?.department
        );

    if (
        firstDepartment &&
        secondDepartment &&
        firstDepartment ===
            secondDepartment
    ) {

        return false;

    }


    /*
       --------------------------------------
       RULE 2
       Same paper cannot share bench
       --------------------------------------
    */

    const firstPaper =
        getStudentPaperKey(
            firstStudent
        );

    const secondPaper =
        getStudentPaperKey(
            secondStudent
        );

    if (
        firstPaper &&
        secondPaper &&
        firstPaper === secondPaper
    ) {

        return false;

    }


    /*
       --------------------------------------
       Check against every student already
       placed on this bench.
       --------------------------------------
    */

    for (
        const existingStudent
        of studentsOnBench
    ) {

        const existingDepartment =
            normalizeDepartment(
                existingStudent?.department
            );

        const existingPaper =
            getStudentPaperKey(
                existingStudent
            );


        /*
           Same department
        */

        if (
            existingDepartment &&
            firstDepartment &&
            existingDepartment ===
                firstDepartment
        ) {

            return false;

        }


        /*
           Same paper
        */

        if (
            existingPaper &&
            firstPaper &&
            existingPaper ===
                firstPaper
        ) {

            return false;

        }

    }


    return true;

}


/* ==========================================
   CREATE VALID BENCH GROUP
========================================== */

function createBenchGroup(
    availableStudents,
    benchSize
) {

    if (
        !Array.isArray(
            availableStudents
        ) ||
        availableStudents.length === 0
    ) {

        return null;

    }


    /*
       Start with the student who has the
       highest number of remaining students
       from the same department.

       This helps prevent one department
       getting stranded near the end.
    */

    const departmentCounts = {};

    availableStudents.forEach(
        student => {

            const department =
                normalizeDepartment(
                    student?.department
                ) || "UNKNOWN";

            departmentCounts[department] =
                (
                    departmentCounts[
                        department
                    ] || 0
                ) + 1;

        }
    );


    const sortedStudents =
        [...availableStudents].sort(
            (a, b) => {

                const deptA =
                    normalizeDepartment(
                        a?.department
                    ) || "UNKNOWN";

                const deptB =
                    normalizeDepartment(
                        b?.department
                    ) || "UNKNOWN";

                return (
                    departmentCounts[deptB] -
                    departmentCounts[deptA]
                );

            }
        );


    /*
       Try each possible first student.

       This gives us a much better chance of
       finding a valid combination than simply
       taking students in database order.
    */

    for (
        const firstStudent
        of sortedStudents
    ) {

        const group = [
            firstStudent
        ];


        /*
           Candidates must be compatible with
           everybody already on the bench.
        */

        const candidates =
            availableStudents
                .filter(
                    student =>
                        student !==
                        firstStudent
                )
                .filter(
                    student =>
                        canSitTogether(
                            student,
                            firstStudent,
                            group
                        )
                );


        /*
           Prefer candidates whose department
           and paper are less represented in the
           remaining students.
        */

        candidates.sort(
            (a, b) => {

                const deptA =
                    normalizeDepartment(
                        a?.department
                    ) || "UNKNOWN";

                const deptB =
                    normalizeDepartment(
                        b?.department
                    ) || "UNKNOWN";

                return (
                    (
                        departmentCounts[
                            deptB
                        ] || 0
                    ) -
                    (
                        departmentCounts[
                            deptA
                        ] || 0
                    )
                );

            }
        );


        for (
            const candidate
            of candidates
        ) {

            if (
                canSitTogether(
                    candidate,
                    firstStudent,
                    group
                )
            ) {

                group.push(
                    candidate
                );

            }


            if (
                group.length >=
                benchSize
            ) {

                return group;

            }

        }

    }


    /*
       No valid group found.
    */

    return null;

}


/* ==========================================
   BUILD COMPLETE VALID SEATING
========================================== */

function createValidSeatingOrder(
    studentList,
    benchDefinitions
) {

    if (
        !Array.isArray(studentList) ||
        !Array.isArray(benchDefinitions)
    ) {

        return null;

    }


    let remainingStudents =
        [...studentList];

    const result = [];


    /*
       Process each physical bench.
    */

    for (
        const bench
        of benchDefinitions
    ) {

        if (
            remainingStudents.length === 0
        ) {

            break;

        }


        const benchSize =
            bench.seats.length;


        /*
           If fewer students remain than
           the physical bench size, we can
           use the remaining students only if
           the room physically permits it.
        */

        const actualBenchSize =
            Math.min(
                benchSize,
                remainingStudents.length
            );


        const group =
            createBenchGroup(
                remainingStudents,
                actualBenchSize
            );


        if (!group) {

            return {
                success: false,

                reason:
                    `Unable to create a valid bench in Room ${bench.roomNumber}, Column ${bench.column}, Bench ${bench.bench}.`
            };

        }


        /*
           Add students to the result in the
           exact physical seat order.
        */

        group.forEach(
            (student, index) => {

                const physicalSeat =
                    bench.seats[index];

                result.push({

                    student,

                    physicalSeat

                });

            }
        );


        /*
           Remove allocated students.
        */

        const allocatedRegisters =
            new Set(
                group.map(
                    student =>
                        getRegisterNumber(
                            student
                        )
                )
            );


        remainingStudents =
            remainingStudents.filter(
                student =>
                    !allocatedRegisters.has(
                        getRegisterNumber(
                            student
                        )
                    )
            );

    }


    /*
       If anybody remains, capacity/rules
       could not accommodate them.
    */

    if (
        remainingStudents.length > 0
    ) {

        return {

            success: false,

            reason:
                `${remainingStudents.length} students could not be seated while maintaining the seating rules.`

        };

    }


    return {

        success: true,

        allocations: result

    };

}

/* ==========================================
   CHECK IF STUDENTS CAN SHARE A BENCH
========================================== */

function canShareBench(existingStudents, candidate) {

    if (!Array.isArray(existingStudents)) {
        return true;
    }

    const candidateDepartment =
        normalizeDepartment(
            candidate?.department
        );

    const candidatePaper =
        getStudentPaperKey(candidate);

    const candidateBatch =
        getStudentBatchId(candidate);

    for (const existingStudent of existingStudents) {

        /*
           Additional / supplementary entries must not
           occupy the middle position of a 3-seat bench.
           Therefore never allow three additional entries
           to form the same 3-seat bench.
        */

        if (
            candidate?.__additionalEntry &&
            existingStudents.filter(
                student =>
                    student?.__additionalEntry
            ).length >= 2
        ) {

            return false;

        }

        const existingDepartment =
            normalizeDepartment(
                existingStudent?.department
            );

        const existingPaper =
            getStudentPaperKey(existingStudent);

        const existingBatch =
            getStudentBatchId(existingStudent);

        /* ======================================
           RULE 1 — SAME PAPER = NEVER
        ====================================== */

        if (
            candidatePaper &&
            existingPaper &&
            candidatePaper !== "UNKNOWN" &&
            existingPaper !== "UNKNOWN" &&
            candidatePaper === existingPaper
        ) {

            return false;

        }


        /* ======================================
           RULE 2 — SAME DEPARTMENT
           SAME BATCH = NOT ALLOWED
        ====================================== */

        if (
            candidateDepartment &&
            existingDepartment &&
            candidateDepartment === existingDepartment
        ) {

            /*
               Different batches are allowed
               on the same bench.
            */

            if (
                !candidateBatch ||
                !existingBatch ||
                candidateBatch === existingBatch
            ) {

                return false;

            }

        }

    }

    return true;

}

/* ==========================================
   GENERATION PROGRESS
========================================== */

function showGenerationProgress() {

    if (
        typeof Swal === "undefined"
    ) {

        return;

    }


    Swal.fire({

        title:
            "Generating Seating Arrangement",

        html: `

            <div
                style="
                    text-align:center;
                    padding:10px;
                "
            >

                <div
                    id="seatingProgressText"
                    style="
                        font-size:16px;
                        font-weight:600;
                        margin-bottom:15px;
                    "
                >
                    Preparing students...
                </div>


                <div
                    style="
                        width:100%;
                        height:10px;
                        background:#e5e7eb;
                        border-radius:10px;
                        overflow:hidden;
                    "
                >

                    <div
                        id="seatingProgressBar"
                        style="
                            width:0%;
                            height:100%;
                            background:#1687f8;
                            transition:width .4s ease;
                        "
                    ></div>

                </div>


                <div
                    id="seatingProgressPercent"
                    style="
                        margin-top:10px;
                        font-size:14px;
                    "
                >
                    0%
                </div>

            </div>

        `,

        allowOutsideClick:
            false,

        allowEscapeKey:
            false,

        showConfirmButton:
            false

    });

}


/* ==========================================
   UPDATE PROGRESS
========================================== */

function updateGenerationProgress(
    percent,
    message
) {

    const bar =
        document.getElementById(
            "seatingProgressBar"
        );


    const text =
        document.getElementById(
            "seatingProgressText"
        );


    const percentage =
        document.getElementById(
            "seatingProgressPercent"
        );


    if (bar) {

        bar.style.width =
            `${percent}%`;

    }


    if (text) {

        text.textContent =
            message;

    }


    if (percentage) {

        percentage.textContent =
            `${percent}%`;

    }

}


/* ==========================================
   DELAY
========================================== */

function wait(
    milliseconds
) {

    return new Promise(
        resolve =>
            setTimeout(
                resolve,
                milliseconds
            )
    );

}

async function saveSeatingToDatabase() {
    if (!selectedExam || !selectedExam._id) {
        console.error("❌ No selected exam found.");
        return false;
    }

    if (!Array.isArray(seating)) {
        console.error("❌ Seating data is invalid.");
        return false;
    }

    const token = localStorage.getItem("token");

    if (!token) {
        console.error("❌ Teacher authentication token not found.");
        return false;
    }

    try {
        const response = await fetch(`${SEATING_API}/save`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify({
                examId: selectedExam._id,
                seating: seating
            })
        });

        const data = await response.json();

        if (!response.ok) {
            console.error("❌ Failed to save seating:", data);
            return false;
        }

        console.log("✅ Seating saved to MongoDB.");

        return true;

    } catch (error) {
        console.error("❌ Seating database error:", error);
        return false;
    }
}

function compareRegisterNumbers(a, b) {

    const regA =
        String(
            getRegisterNumber(a) || ""
        ).toUpperCase();

    const regB =
        String(
            getRegisterNumber(b) || ""
        ).toUpperCase();


    const matchA =
        regA.match(/^(.*?)(\d+)$/);

    const matchB =
        regB.match(/^(.*?)(\d+)$/);


    if (
        matchA &&
        matchB
    ) {

        const prefixA =
            matchA[1];

        const prefixB =
            matchB[1];


        if (
            prefixA !== prefixB
        ) {

            return prefixA.localeCompare(
                prefixB
            );

        }


        return (
            Number(matchA[2]) -
            Number(matchB[2])
        );

    }


    return regA.localeCompare(
        regB,
        undefined,
        {
            numeric: true
        }
    );

}

function chooseSeedStudent(pool) {

    if (!pool.length) {
        return null;
    }

    const groupCounts = new Map();

    pool.forEach(item => {

        const count =
            groupCounts.get(item.groupKey) || 0;

        groupCounts.set(
            item.groupKey,
            count + 1
        );

    });

    const sorted = [...pool].sort((a, b) => {

        const countA =
            groupCounts.get(a.groupKey) || 0;

        const countB =
            groupCounts.get(b.groupKey) || 0;

        // Preserve the existing largest-group priority.
        if (countA !== countB) {
            return countB - countA;
        }

        // Always choose the earliest register number.
        return compareRegisterNumbers(
            a.student,
            b.student
        );

    });

    // No random selection.
    return sorted[0];

}

function chooseCompatibleStudent(
    currentBench,
    pool,
    excludedKeys
) {

    const candidates = [];

    for (const item of pool) {

        if (excludedKeys.has(item.student)) {
            continue;
        }

        if (
            canShareBench(
                currentBench,
                item.student
            )
        ) {
            candidates.push(item);
        }

    }

    if (!candidates.length) {
        return null;
    }

    const groupCounts = new Map();

    pool.forEach(item => {

        const count =
            groupCounts.get(item.groupKey) || 0;

        groupCounts.set(
            item.groupKey,
            count + 1
        );

    });

    candidates.sort((a, b) => {

        const countA =
            groupCounts.get(a.groupKey) || 0;

        const countB =
            groupCounts.get(b.groupKey) || 0;

        if (countA !== countB) {
            return countB - countA;
        }

        return compareRegisterNumbers(
            a.student,
            b.student
        );

    });

    // Choose the earliest compatible candidate.
    return candidates[0];

}

function createValidBench(
    pool,
    capacity
) {

    if (
        !pool.length
    ) {

        return null;

    }


    const seed =
        chooseSeedStudent(
            pool
        );


    if (
        !seed
    ) {

        return null;

    }


    const benchStudents = [
        seed.student
    ];


    const used =
        new Set();


    used.add(
        seed.student
    );


    while (
        benchStudents.length <
        capacity
    ) {

        const next =
            chooseCompatibleStudent(
                benchStudents,
                pool,
                used
            );


        if (
            !next
        ) {

            /*
               This bench could not be filled.
            */

            return null;

        }


        benchStudents.push(
            next.student
        );


        used.add(
            next.student
        );

    }


    /*
       Final strict validation.
    */

    for (
        let i = 0;
        i <
        benchStudents.length;
        i++
    ) {

        for (
            let j = i + 1;
            j <
            benchStudents.length;
            j++
        ) {

            if (
                !canShareBench(
                    [benchStudents[i]],
                    benchStudents[j]
                )
            ) {

                return null;

            }

        }

    }


    return benchStudents;

}

function removeBenchStudents(
    pool,
    benchStudents
) {

    const used =
        new Set(
            benchStudents
        );


    return pool.filter(
        item =>
            !used.has(
                item.student
            )
    );

}

function getRoomEligibleRemainingStudents(roomId) {

    const selectedKeys =
        roomCohortSelections[String(roomId)] || [];

    if (!selectedKeys.length) {
        return [];
    }

    const allocatedRegisters =
        getAllocatedRegisterNumbers();

    const normalizeKey = key => {

        const parts = String(key).split("|");

        if (parts.length !== 4) {
            return "";
        }

        return [
            parts[0].trim(),
            Number(parts[1]),
            normalizeDepartment(parts[2]),
            parts[3].trim().toUpperCase()
        ].join("|");

    };

    const normalizedSelectedKeys =
        new Set(selectedKeys.map(normalizeKey));

    return students.filter(student => {

        const registerNumber =
            getRegisterNumber(student);

        if (!registerNumber) {
            return false;
        }

        // Never include students confirmed in earlier rooms.
        if (allocatedRegisters.has(registerNumber)) {
            return false;
        }

        const cohortKey =
            getStudentCohortKey(student);

        if (!cohortKey) {
            return false;
        }

        return normalizedSelectedKeys.has(
            normalizeKey(cohortKey)
        );

    });

}

/* ==========================================
   ROOM-WISE ALLOCATION OPTIMIZER
   Bounded look-ahead search
========================================== */

function getCohortLeftoverPenalty(pool, initialPool) {

    const remainingCounts = new Map();
    const initialCounts = new Map();

    initialPool.forEach(item => {

        const key = item.groupKey;

        initialCounts.set(
            key,
            (initialCounts.get(key) || 0) + 1
        );

    });

    pool.forEach(item => {

        const key = item.groupKey;

        remainingCounts.set(
            key,
            (remainingCounts.get(key) || 0) + 1
        );

    });

    let penalty = 0;

    for (const [key, remaining] of remainingCounts) {

        if (!remaining) continue;

        const originalCount = initialCounts.get(key) || 1;

        // Every incomplete cohort receives a penalty.
        // Smaller cohorts receive stronger protection.
        const cohortWeight = 100000 / originalCount;

        // Penalize both splitting a cohort and
        // the number of students left behind.
        penalty += cohortWeight;

        penalty += (
            remaining / originalCount
        ) * 100000;

    }

    return penalty;

}

function getRoomPlanScore(state, initialPool) {

    const allocated =
        state.benches.reduce(
            (total, bench) =>
                total + bench.students.length,
            0
        );

    const leftoverPenalty =
        getCohortLeftoverPenalty(
            state.remaining,
            initialPool
        );

    // Penalize benches containing only one student
    // when a better pairing can be found.
    const singletonPenalty =
        state.benches.reduce(
            (total, bench) =>
                total + (
                    bench.students.length === 1
                        ? 100000
                        : 0
                ),
            0
        );

    return (
        allocated * 1000000 -
        leftoverPenalty -
        singletonPenalty
    );

}

// ==========================================
// GENERATE MULTIPLE COMPATIBLE PAIR OPTIONS
// ==========================================

function createRoomPairCandidates(pool) {

    const candidates = new Map();
    const cohortGroups = new Map();

    const MAX_PAIR_OPTIONS_PER_COHORT_COMBINATION = 4;

    // Group actual students by cohort.
    pool.forEach(item => {

        if (!cohortGroups.has(item.groupKey)) {
            cohortGroups.set(item.groupKey, []);
        }

        cohortGroups.get(item.groupKey).push(item);

    });

    // Keep register order inside every cohort.
    cohortGroups.forEach(group => {

        group.sort((a, b) =>
            compareRegisterNumbers(a.student, b.student)
        );

    });

    const groups = [...cohortGroups.entries()];

    // Compare pairs using the same ordering as the previous version.
    function comparePairOptions(a, b) {

        const regA1 = a.registerA.match(/^(.*?)(\d+)$/);
        const regA2 = a.registerB.match(/^(.*?)(\d+)$/);

        const regB1 = b.registerA.match(/^(.*?)(\d+)$/);
        const regB2 = b.registerB.match(/^(.*?)(\d+)$/);

        if (regA1 && regA2 && regB1 && regB2) {

            const distanceA =
                Math.abs(Number(regA1[2]) - Number(regA2[2]));

            const distanceB =
                Math.abs(Number(regB1[2]) - Number(regB2[2]));

            if (distanceA !== distanceB) {
                return distanceA - distanceB;
            }

        }

        return (
            compareRegisterNumbers(
                { registerNumber: a.registerA },
                { registerNumber: b.registerA }
            ) ||
            compareRegisterNumbers(
                { registerNumber: a.registerB },
                { registerNumber: b.registerB }
            )
        );

    }

    // Explore every pair of cohorts.
    for (let i = 0; i < groups.length; i++) {

        for (let j = i + 1; j < groups.length; j++) {

            const groupA = groups[i][1];
            const groupB = groups[j][1];

            // Keep only the best four compatible pairs.
            const bestPairs = [];

            for (const itemA of groupA) {

                for (const itemB of groupB) {

                    if (
                        !canShareBench(
                            [itemA.student],
                            itemB.student
                        )
                    ) {
                        continue;
                    }

                    const pair = {
                        students: [
                            itemA.student,
                            itemB.student
                        ],
                        registerA: getRegisterNumber(itemA.student),
                        registerB: getRegisterNumber(itemB.student)
                    };

                    // Find where this pair belongs in the
                    // small, already-sorted bestPairs array.
                    let insertAt = bestPairs.findIndex(existing =>
                        comparePairOptions(pair, existing) < 0
                    );

                    if (insertAt === -1) {
                        bestPairs.push(pair);
                    } else {
                        bestPairs.splice(insertAt, 0, pair);
                    }

                    // Discard anything outside the best four.
                    if (
                        bestPairs.length >
                        MAX_PAIR_OPTIONS_PER_COHORT_COMBINATION
                    ) {
                        bestPairs.pop();
                    }

                }

            }

            // Add the retained pairs to the candidate map.
            bestPairs.forEach(pair => {

                const key = pair.students
                    .map(getRegisterNumber)
                    .sort()
                    .join("|");

                candidates.set(key, pair.students);

            });

        }

    }

    // Allow singleton allocation only when a student
    // has no compatible partner in the remaining pool.
    pool.forEach(item => {

        const hasCompatiblePartner = pool.some(other => {

            if (other.student === item.student) {
                return false;
            }

            return canShareBench(
                [item.student],
                other.student
            );

        });

        if (!hasCompatiblePartner) {

            const key = getRegisterNumber(item.student);

            candidates.set(key, [item.student]);

        }

    });

    return [...candidates.values()];

}

// ==========================================
// GENERATE CANDIDATES FOR LARGER BENCHES
// ==========================================

function createRoomBenchCandidates(pool, capacity) {

    if (!pool.length) {
        return [];
    }

    // Two-seat benches retain the existing pair search.
    if (capacity === 2) {
        return createRoomPairCandidates(pool);
    }

    const candidates = new Map();

    // Calculate cohort counts only once.
    const cohortCounts = new Map();

    pool.forEach(item => {

        cohortCounts.set(
            item.groupKey,
            (cohortCounts.get(item.groupKey) || 0) + 1
        );

    });

    const getCount = item =>
        cohortCounts.get(item.groupKey) || 0;

    const sortedSeeds = [...pool].sort((a, b) => {

        const countA = getCount(a);
        const countB = getCount(b);

        if (countA !== countB) {
            return countB - countA;
        }

        return compareRegisterNumbers(
            a.student,
            b.student
        );

    });

    const seedLimit =
        Math.min(sortedSeeds.length, 16);

    const strategies = [
        "largest",
        "smallest",
        "earliest"
    ];

    // ==========================================
    // HELPER: SAVE A VALID BENCH CANDIDATE
    // ==========================================

    function addCandidate(bench) {

        if (!bench.length) return;

        // Validate every student against every other student.
        for (let i = 0; i < bench.length; i++) {

            for (let j = i + 1; j < bench.length; j++) {

                if (
                    !canShareBench(
                        [bench[i]],
                        bench[j]
                    )
                ) {
                    return;
                }

            }

        }

        const key = bench
            .map(getRegisterNumber)
            .sort()
            .join("|");

        candidates.set(key, bench);

    }

    // ==========================================
    // SEARCH 1: EXISTING BOUNDED GREEDY SEARCH
    // ==========================================

    for (
        let seedIndex = 0;
        seedIndex < seedLimit;
        seedIndex++
    ) {

        const seed = sortedSeeds[seedIndex];

        for (const strategy of strategies) {

            const bench = [seed.student];

            const used = new Set([seed.student]);

            while (bench.length < capacity) {

                const compatible = pool.filter(item => {

                    if (used.has(item.student)) {
                        return false;
                    }

                    return canShareBench(
                        bench,
                        item.student
                    );

                });

                if (!compatible.length) {
                    break;
                }

                compatible.sort((a, b) => {

                    const countA = getCount(a);
                    const countB = getCount(b);

                    if (
                        strategy === "largest" &&
                        countA !== countB
                    ) {
                        return countB - countA;
                    }

                    if (
                        strategy === "smallest" &&
                        countA !== countB
                    ) {
                        return countA - countB;
                    }

                    return compareRegisterNumbers(
                        a.student,
                        b.student
                    );

                });

                const next = compatible[0];

                bench.push(next.student);
                used.add(next.student);

            }

            addCandidate(bench);

        }

    }

    // ==========================================
    // SEARCH 2: TARGETED EXHAUSTIVE TRIPLE SEARCH
    // ==========================================

    /*
       When only a small number of students remain,
       greedy selection can miss a valid combination.

       Example:
       A + B = incompatible
       A + C = incompatible
       B + C + D = valid

       Search all possible triples in small pools.

       This is deliberately bounded to avoid freezing
       the browser during large-room calculations.
    */

    if (capacity >= 3 && pool.length <= 12) {

        const students = pool.map(item => item.student);

        for (let i = 0; i < students.length; i++) {

            for (let j = i + 1; j < students.length; j++) {

                if (
                    !canShareBench(
                        [students[i]],
                        students[j]
                    )
                ) {
                    continue;
                }

                for (let k = j + 1; k < students.length; k++) {

                    const triple = [
                        students[i],
                        students[j],
                        students[k]
                    ];

                    // Check all three students together.
                    if (
                        canShareBench(
                            triple.slice(0, 2),
                            triple[2]
                        )
                    ) {

                        addCandidate(triple);

                    }

                }

            }

        }

    }

    return [...candidates.values()];

}

// ==========================================
// ROOM-WIDE BENCH ALLOCATION OPTIMIZER
// ==========================================

function optimizeRoomBenchAllocation(
    eligibleStudents,
    physicalBenches
) {

    const initialPool = eligibleStudents.map(student => ({
        student,
        groupKey: getStudentCohortKey(student)
    }));

    // Cache candidate generation for identical remaining pools.
const benchCandidateCache = new Map();

function getCachedBenchCandidates(pool, capacity) {

    const registerSignature = pool
        .map(item => getRegisterNumber(item.student))
        .sort()
        .join("|");

    const cacheKey = `${capacity}::${registerSignature}`;

    if (benchCandidateCache.has(cacheKey)) {
        return benchCandidateCache.get(cacheKey);
    }

    const candidates = createRoomBenchCandidates(
        pool,
        capacity
    );

    benchCandidateCache.set(cacheKey, candidates);

    return candidates;
}

    let beam = [{
        remaining: initialPool,
        benches: []
    }];

    const BEAM_WIDTH = 35;

    for (const [benchKey, benchSeats] of physicalBenches) {

        const nextBeam = [];

        for (const state of beam) {

            if (!state.remaining.length) {

                nextBeam.push(state);
                continue;

            }

            // Option 1: leave this physical bench unused.
            nextBeam.push({
                remaining: state.remaining,
                benches: state.benches
            });

            const candidates = getCachedBenchCandidates(
    state.remaining,
    benchSeats.length
);

            for (const candidate of candidates) {

                const used = new Set(candidate);

                const remaining =
                    state.remaining.filter(
                        item => !used.has(item.student)
                    );

                nextBeam.push({

                    remaining,

                    benches: [
                        ...state.benches,
                        {
                            benchKey,
                            students: candidate,
                            seats: benchSeats.slice(
                                0,
                                candidate.length
                            )
                        }
                    ]

                });

            }

        }

        // Deduplicate equivalent cohort distributions.
        const uniqueStates = new Map();

        nextBeam.forEach(state => {

            const cohortCounts = new Map();

            state.remaining.forEach(item => {

                const key = item.groupKey;

                if (!cohortCounts.has(key)) {
                    cohortCounts.set(key, {
                        regular: 0,
                        additional: 0
                    });
                }

                const counts = cohortCounts.get(key);

                if (item.student?.__additionalEntry) {
                    counts.additional++;
                } else {
                    counts.regular++;
                }

            });

            // Different remaining register numbers must remain
// different optimizer states, even when cohort counts match.
const signature = state.remaining
    .map(item => getRegisterNumber(item.student))
    .sort()
    .join("||");

            const existing = uniqueStates.get(signature);

            if (
                !existing ||
                getRoomPlanScore(state, initialPool) >
                getRoomPlanScore(existing, initialPool)
            ) {

                uniqueStates.set(signature, state);

            }

        });

        beam = [...uniqueStates.values()]
            .sort((a, b) =>
                getRoomPlanScore(b, initialPool) -
                getRoomPlanScore(a, initialPool)
            )
            .slice(0, BEAM_WIDTH);

    }

    beam.sort((a, b) =>
        getRoomPlanScore(b, initialPool) -
        getRoomPlanScore(a, initialPool)
    );

    return beam[0] || {
        remaining: initialPool,
        benches: []
    };

}

// ==========================================
// GLOBAL SUGGESTED ALLOCATION PLANNER
// ==========================================

function buildSuggestedAllocationPlan() {

    if (!selectedExam) {
        throw new Error(
            "Please select an examination first."
        );
    }

    if (!students.length) {
        throw new Error(
            "No eligible students are available."
        );
    }

    if (!rooms.length) {
        throw new Error(
            "No examination rooms are configured."
        );
    }

    // --------------------------------------
    // STEP 1: BUILD ALL PHYSICAL BENCHES
    // --------------------------------------

    const allPhysicalBenches = new Map();

    rooms.forEach(room => {

        const roomId = String(
            room._id || room.id
        );

        const physicalSeats =
            createRoomSeats(room);

        physicalSeats.forEach(seat => {

            const benchKey = [
                roomId,
                seat.column,
                seat.bench
            ].join("|");

            if (!allPhysicalBenches.has(benchKey)) {
                allPhysicalBenches.set(
                    benchKey,
                    []
                );
            }

            allPhysicalBenches
                .get(benchKey)
                .push(seat);

        });

    });

    const physicalCapacity = [
        ...allPhysicalBenches.values()
    ].reduce(
        (total, benchSeats) =>
            total + benchSeats.length,
        0
    );

    if (students.length > physicalCapacity) {

        throw new Error(
            `${students.length} students require seats, but only ${physicalCapacity} physical seats are available.`
        );

    }

    // --------------------------------------
    // STEP 2: RUN GLOBAL BENCH OPTIMIZATION
    // --------------------------------------

    const optimizedPlan =
        optimizeRoomBenchAllocation(
            students,
            allPhysicalBenches
        );

    // --------------------------------------
    // STEP 3: PREPARE ROOM-WISE RESULTS
    // --------------------------------------

    const roomPlans = rooms.map(room => {

        const roomId = String(
            room._id || room.id
        );

        const roomSeats =
            createRoomSeats(room);

        return {

            roomId,

            roomNumber: room.roomNumber,

            capacity: roomSeats.length,

            allocated: 0,

            emptySeats: roomSeats.length,

            benches: [],

            allocations: []

        };

    });

    const roomPlanMap = new Map(
        roomPlans.map(plan => [
            plan.roomId,
            plan
        ])
    );

    const assignedRegisters = new Set();

    // --------------------------------------
    // STEP 4: PLACE OPTIMIZED BENCHES
    // --------------------------------------

    optimizedPlan.benches.forEach(bench => {

        if (!bench.seats.length) {
            return;
        }

        const firstSeat = bench.seats[0];

        const roomId = String(
            firstSeat.roomId
        );

        const roomPlan =
            roomPlanMap.get(roomId);

        if (!roomPlan) {
            throw new Error(
                "Optimizer returned an invalid room assignment."
            );
        }

        const benchStudents = bench.students;

        const benchAllocations = [];

        benchStudents.forEach((student, index) => {

            const registerNumber = String(
                getRegisterNumber(student) || ""
            ).trim().toUpperCase();

            if (!registerNumber) {
                throw new Error(
                    "A student has no register number."
                );
            }

            if (assignedRegisters.has(registerNumber)) {
                throw new Error(
                    `Duplicate student detected: ${registerNumber}`
                );
            }

            const seat = bench.seats[index];

            if (!seat) {
                throw new Error(
                    `Missing physical seat for ${registerNumber}.`
                );
            }

            assignedRegisters.add(registerNumber);

            const allocation = {

                registerNumber,

                name: student.name,

                department: student.department,

                semester: student.semester,

                roomId,

                roomNumber: roomPlan.roomNumber,

                column: seat.column,

                bench: seat.bench,

                seat: seat.seat,

                student

            };

            benchAllocations.push(allocation);

            roomPlan.allocations.push(allocation);

        });

        roomPlan.benches.push({

            column: firstSeat.column,

            bench: firstSeat.bench,

            capacity: bench.seats.length,

            allocated: benchStudents.length,

            students: benchAllocations

        });

        roomPlan.allocated += benchStudents.length;

    });

    // --------------------------------------
    // STEP 5: CALCULATE EMPTY SEATS
    // --------------------------------------

    roomPlans.forEach(roomPlan => {

        roomPlan.emptySeats =
            roomPlan.capacity -
            roomPlan.allocated;

    });

    // --------------------------------------
    // STEP 6: FIND UNALLOCATED STUDENTS
    // --------------------------------------

    const unallocatedStudents =
        optimizedPlan.remaining.map(
            item => item.student
        );

    // --------------------------------------
    // STEP 7: VALIDATE COMPLETE ALLOCATION
    // --------------------------------------

    const expectedRegisters = new Set(
        students.map(student =>
            String(
                getRegisterNumber(student) || ""
            ).trim().toUpperCase()
        )
    );

    const missingRegisters = [
        ...expectedRegisters
    ].filter(register =>
        !assignedRegisters.has(register)
    );

    const unexpectedRegisters = [
        ...assignedRegisters
    ].filter(register =>
        !expectedRegisters.has(register)
    );

    const allocatedCount =
        assignedRegisters.size;

    const isComplete =
        unallocatedStudents.length === 0 &&
        missingRegisters.length === 0 &&
        unexpectedRegisters.length === 0 &&
        allocatedCount === expectedRegisters.size;

    return {

        success: true,

        isComplete,

        totalStudents: students.length,

        totalCapacity: physicalCapacity,

        allocatedCount,

        unallocatedCount:
            unallocatedStudents.length,

        roomPlans,

        unallocatedStudents,

        missingRegisters,

        unexpectedRegisters,

        generatedAt: new Date().toISOString()

    };

}

// ==========================================
// SUGGESTED ALLOCATION HTML HELPERS
// ==========================================

function escapeSuggestedHtml(value) {

    return String(value ?? "").replace(
        /[&<>"']/g,
        character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[character]
    );

}


// ==========================================
// GET REGISTER NUMBER RANGES
// ==========================================

function getSuggestedRegisterRanges(registerNumbers) {

    const sorted = [...registerNumbers]
        .filter(Boolean)
        .sort((a, b) =>
            compareRegisterNumbers(a, b)
        );

    if (!sorted.length) {
        return "None";
    }

    return sorted.join(", ");

}


// ==========================================
// RENDER SUGGESTED ALLOCATION
// ==========================================

function renderSuggestedAllocation(plan) {

    const status =
        document.getElementById(
            "suggestedAllocationStatus"
        );

    const summary =
        document.getElementById(
            "suggestedAllocationSummary"
        );

    const roomsContainer =
        document.getElementById(
            "suggestedAllocationRooms"
        );

    const unallocatedContainer =
        document.getElementById(
            "suggestedAllocationUnallocated"
        );

    const confirmContainer =
        document.getElementById(
            "confirmSuggestedAllocationContainer"
        );

    const confirmButton =
        document.getElementById(
            "confirmSuggestedAllocationBtn"
        );

    if (
        !status ||
        !summary ||
        !roomsContainer ||
        !unallocatedContainer ||
        !confirmContainer ||
        !confirmButton
    ) {
        console.error(
            "Suggested Allocation HTML elements are missing."
        );

        return;
    }

    // --------------------------------------
    // STATUS
    // --------------------------------------

    status.style.display = "block";

    status.className = plan.isComplete
        ? "suggested-allocation-status alert alert-success"
        : "suggested-allocation-status alert alert-warning";

    status.textContent = plan.isComplete
        ? "Complete allocation found. Review every room before confirming."
        : "Incomplete allocation. Some students could not be placed. Confirmation is disabled.";

    // --------------------------------------
    // SUMMARY
    // --------------------------------------

    summary.style.display = "block";

    summary.innerHTML = `

        <div class="alert alert-light border mt-4">

            <div class="row text-center g-3">

                <div class="col-md-3">
                    <h4>${plan.totalStudents}</h4>
                    <small>Total Students</small>
                </div>

                <div class="col-md-3">
                    <h4>${plan.totalCapacity}</h4>
                    <small>Physical Capacity</small>
                </div>

                <div class="col-md-3">
                    <h4>${plan.allocatedCount}</h4>
                    <small>Allocated Students</small>
                </div>

                <div class="col-md-3">
                    <h4>${plan.unallocatedCount}</h4>
                    <small>Unallocated Students</small>
                </div>

            </div>

        </div>

    `;

    // --------------------------------------
    // ROOM-WISE DETAILS
    // --------------------------------------

    roomsContainer.style.display = "block";

    roomsContainer.innerHTML = `

        <h4 class="mt-4 mb-3">
            Room-wise Suggested Plan
        </h4>

        <div class="table-responsive">

            <table class="table table-bordered table-hover">

                <thead class="table-light">

                    <tr>
                        <th>Room</th>
                        <th>Capacity</th>
                        <th>Allocated</th>
                        <th>Empty Seats</th>
                    </tr>

                </thead>

                <tbody>

                    ${plan.roomPlans.map((room, index) => `

                        <tr>
                            <td>
                                ${escapeSuggestedHtml(room.roomNumber)}
                            </td>

                            <td>${room.capacity}</td>

                            <td>
                                <strong>${room.allocated}</strong>
                            </td>

                            <td>${room.emptySeats}</td>
                        </tr>

                        <tr>
                            <td colspan="4">

                                <details>

                                    <summary>
                                        Inspect Room ${escapeSuggestedHtml(room.roomNumber)}
                                    </summary>

                                    <div class="mt-3">

                                        ${renderSuggestedRoomDetails(room, index)}

                                    </div>

                                </details>

                            </td>
                        </tr>

                    `).join("")}

                </tbody>

            </table>

        </div>

    `;

    // --------------------------------------
    // UNALLOCATED STUDENTS
    // --------------------------------------

    unallocatedContainer.style.display = "block";

    if (plan.unallocatedStudents.length) {

        unallocatedContainer.innerHTML = `

            <div class="alert alert-danger mt-4">

                <h5>
                    Unallocated Students:
                    ${plan.unallocatedStudents.length}
                </h5>

                <div class="table-responsive">

                    <table class="table table-sm">

                        <thead>
                            <tr>
                                <th>Register Number</th>
                                <th>Name</th>
                                <th>Department</th>
                            </tr>
                        </thead>

                        <tbody>

                            ${plan.unallocatedStudents.map(student => `

                                <tr>

                                    <td>
                                        ${escapeSuggestedHtml(getRegisterNumber(student))}
                                    </td>

                                    <td>
                                        ${escapeSuggestedHtml(student.name)}
                                    </td>

                                    <td>
                                        ${escapeSuggestedHtml(student.department)}
                                    </td>

                                </tr>

                            `).join("")}

                        </tbody>

                    </table>

                </div>

            </div>

        `;

    } else {

        unallocatedContainer.innerHTML = `
            <div class="alert alert-success mt-3">
                All students have been assigned to physical seats.
            </div>
        `;

    }

    // --------------------------------------
    // CONFIRMATION CONTROL
    // --------------------------------------

    confirmContainer.style.display = "block";

    confirmButton.disabled = !plan.isComplete;

}


// ==========================================
// RENDER ONE ROOM'S DETAILED PLAN
// ==========================================

function renderSuggestedRoomDetails(room, roomIndex) {

    if (!room.benches.length) {

        return `
            <p class="text-muted">
                No students allocated to this room.
            </p>
        `;

    }

    const cohortGroups = new Map();

    room.allocations.forEach(allocation => {

        const student = allocation.student;

        const cohortKey = [

            normalizeDepartment(student.department),

            student.semester,

            getStudentBatchId(student),

            getStudentPaperKey(student)

        ].join(" | ");

        if (!cohortGroups.has(cohortKey)) {
            cohortGroups.set(cohortKey, []);
        }

        cohortGroups.get(cohortKey).push(
            allocation.registerNumber
        );

    });

    const cohortHtml = [...cohortGroups.entries()]
        .map(([cohort, registers]) => `

            <tr>

                <td>${escapeSuggestedHtml(cohort)}</td>

                <td>${registers.length}</td>

                <td>
                    ${escapeSuggestedHtml(
                        getSuggestedRegisterRanges(registers)
                    )}
                </td>

            </tr>

        `).join("");

    const benchHtml = room.benches.map(bench => `

        <div class="border rounded p-3 mb-3">

            <h6>
                Column ${escapeSuggestedHtml(bench.column)}
                — Bench ${bench.bench}
            </h6>

            <p class="text-muted mb-2">
                ${bench.allocated} / ${bench.capacity} seats occupied
            </p>

            <div class="table-responsive">

                <table class="table table-sm table-bordered">

                    <thead>
                        <tr>
                            <th>Seat</th>
                            <th>Register No</th>
                            <th>Name</th>
                            <th>Department</th>
                        </tr>
                    </thead>

                    <tbody>

                        ${bench.students.map(allocation => `

                            <tr>

                                <td>
                                    ${escapeSuggestedHtml(allocation.seat)}
                                </td>

                                <td>
                                    ${escapeSuggestedHtml(allocation.registerNumber)}
                                </td>

                                <td>
                                    ${escapeSuggestedHtml(allocation.name)}
                                </td>

                                <td>
                                    ${escapeSuggestedHtml(allocation.department)}
                                </td>

                            </tr>

                        `).join("")}

                    </tbody>

                </table>

            </div>

        </div>

    `).join("");

    return `

        <h6>Cohort-wise Allocation</h6>

        <div class="table-responsive mb-4">

            <table class="table table-sm table-bordered">

                <thead>
                    <tr>
                        <th>Cohort</th>
                        <th>Students</th>
                        <th>Register Numbers</th>
                    </tr>
                </thead>

                <tbody>
                    ${cohortHtml}
                </tbody>

            </table>

        </div>

        <h6>Physical Bench Arrangement</h6>

        ${benchHtml}

    `;

}

// ==========================================
// GENERATE SUGGESTED ALLOCATION
// ==========================================

function generateSuggestedAllocation() {

    const button =
        document.getElementById(
            "generateSuggestedBtn"
        );

    try {

        if (!selectedExam) {
            showAlert(
                "Select Examination",
                "Please select an examination first.",
                "warning"
            );

            return;
        }

        if (
            Object.keys(
                roomAllocationState.confirmedByRoom
            ).length > 0
        ) {

            showAlert(
                "Existing Allocations Found",
                "Please clear the existing confirmed room allocations before generating a complete suggested plan.",
                "warning"
            );

            return;

        }

        button.disabled = true;

        button.textContent =
            "Calculating Suggested Allocation...";

        suggestedAllocationPlan = null;

        suggestedAllocationConfirmed = false;

        const plan =
            buildSuggestedAllocationPlan();

        suggestedAllocationPlan = plan;

        renderSuggestedAllocation(plan);

        console.log(
            "Suggested Allocation Result:",
            plan
        );

        if (!plan.isComplete) {

            console.warn(
                "Suggested allocation is incomplete.",
                plan.unallocatedStudents
            );

        }

    } catch (error) {

        console.error(
            "Suggested Allocation Error:",
            error
        );

        showAlert(
            "Allocation Calculation Failed",
            error.message ||
                "Unable to calculate suggested allocation.",
            "error"
        );

    } finally {

        button.disabled = false;

        button.textContent =
            "✨ Generate Suggested Allocation";

    }

}

function buildRoomSpecificBenchPlan(roomId) {

    const room = rooms.find(item =>
        String(item._id || item.id) === String(roomId)
    );

    if (!room) {
        return {
            success: false,
            reason: "Selected room was not found."
        };
    }

    const eligibleStudents =
        getRoomEligibleRemainingStudents(roomId);

    console.log("========== ROOM ALLOCATION DIAGNOSTIC ==========");

console.log("Eligible students:", eligibleStudents.length);

console.table(
    [...eligibleStudents.reduce((map, student) => {

        const key = [
            student.department,
            student.semester,
            getStudentBatchId(student),
            getStudentPaperKey(student)
        ].join(" | ");

        map.set(key, (map.get(key) || 0) + 1);

        return map;

    }, new Map())].map(([cohort, count]) => ({
        cohort,
        count
    }))
);

console.log("Room:", room);
console.log("================================================");

    if (!eligibleStudents.length) {
        return {
            success: false,
            reason: "No remaining students are eligible for this room."
        };
    }

    const physicalSeats = createRoomSeats(room);

    if (!physicalSeats.length) {
        return {
            success: false,
            reason: "This room has no valid physical seats."
        };
    }

    // Group physical seats by their actual bench.
    const physicalBenches = new Map();

    physicalSeats.forEach(seat => {

        const benchKey =
            `${seat.column}|${seat.bench}`;

        if (!physicalBenches.has(benchKey)) {
            physicalBenches.set(benchKey, []);
        }

        physicalBenches.get(benchKey).push(seat);

    });

    // Run the room-wide optimizer.
    const optimizedPlan =
        optimizeRoomBenchAllocation(
            eligibleStudents,
            physicalBenches
        );

    const plannedBenches =
        optimizedPlan.benches;

    const unallocatedStudents =
        optimizedPlan.remaining.map(item => item.student);

    if (!plannedBenches.length) {
        return {
            success: false,
            reason:
                "No students could be placed in this room without violating bench rules.",
            unallocatedStudents
        };
    }

    return {

        success: true,

        roomId: String(roomId),

        roomNumber: room.roomNumber,

        plannedBenches,

        studentCount: plannedBenches.reduce(
            (total, bench) =>
                total + bench.students.length,
            0
        ),

        benchCount: plannedBenches.length,

        unallocatedCount: unallocatedStudents.length,

        unallocatedStudents,

        allocations: plannedBenches.flatMap(bench =>

            bench.students.map((student, index) => ({

                registerNumber: getRegisterNumber(student),

                name: student.name,

                department: student.department,

                semester: student.semester,

                roomId: String(roomId),

                roomNumber: room.roomNumber,

                column: bench.seats[index].column,

                bench: bench.seats[index].bench,

                seat: bench.seats[index].seat

            }))

        )

    };

}

function findBenchForRoomSlot(slot) {

    const slotCapacity =
        Number(slot.capacity) || 0;

    const roomId =
        String(slot.roomId);

    for (
        let i = 0;
        i < remainingBenchGroups.length;
        i++
    ) {

        const group =
            remainingBenchGroups[i];

        if (
            group.students.length >
            slotCapacity
        ) {
            continue;
        }

        const allCohortsAllowed =
            group.students.every(
                student =>
                    isCohortAllowedInRoom(
                        student,
                        roomId
                    )
            );

        if (!allCohortsAllowed) {
            continue;
        }

        return remainingBenchGroups.splice(
            i,
            1
        )[0];

    }

    return null;

}
/* ==========================================
   GENERATE SEATING
========================================== */

async function generateSeating(previewOnly = false) {

    const previousSeating = [...seating];

    /* --------------------------------------
       VALIDATION
    -------------------------------------- */

    if (!selectedExam) {

        await showAlert(
            "Select Examination",
            "Please select an examination first.",
            "warning"
        );

        return;

    }


    if (!students.length) {

        await showAlert(
            "No Students",
            "No students are available for this examination.",
            "warning"
        );

        return;

    }


    if (!rooms.length) {

        await showAlert(
            "No Rooms",
            "No examination rooms are configured.",
            "warning"
        );

        return;

    }

    /* --------------------------------------
   VERIFY CONFIRMED ROOM ALLOCATIONS
-------------------------------------- */

const confirmedAllocations =
    getAllConfirmedRoomAllocations();

const expectedRegisters = new Set(
    students.map(student =>
        String(getRegisterNumber(student) || "")
            .trim()
            .toUpperCase()
    ).filter(Boolean)
);

const confirmedMap = new Map();
let invalidRoomAllocation = false;

confirmedAllocations.forEach(item => {

    const registerNumber =
        String(item.registerNumber || "")
            .trim()
            .toUpperCase();

    const roomId =
        String(item.roomId || "");

    const roomExists = rooms.some(room =>
        String(room._id || room.id) === roomId
    );

    if (
        !registerNumber ||
        !expectedRegisters.has(registerNumber) ||
        !roomExists ||
        confirmedMap.has(registerNumber)
    ) {
        invalidRoomAllocation = true;
        return;
    }

    confirmedMap.set(registerNumber, roomId);

});

const missingRegisters = [...expectedRegisters].filter(
    registerNumber => !confirmedMap.has(registerNumber)
);

if (
    invalidRoomAllocation ||
    missingRegisters.length > 0 ||
    confirmedMap.size !== expectedRegisters.size
) {

    await showAlert(
        "Room Allocations Incomplete",
        `${missingRegisters.length} student(s) still need confirmed room allocations. Please complete and confirm the room plans before generating final seating.`,
        "warning"
    );

    console.warn("Confirmed room allocation verification:", {
        expectedStudents: expectedRegisters.size,
        confirmedStudents: confirmedMap.size,
        missingRegisters,
        invalidRoomAllocation
    });

    return;

}

// Store the verified mapping for the generator.
confirmedRoomByRegister = confirmedMap;


    /* --------------------------------------
       OPEN PROGRESS
    -------------------------------------- */

    showGenerationProgress();


    /* --------------------------------------
       STEP 1
    -------------------------------------- */

    updateGenerationProgress(
        10,
        `Preparing ${students.length} students...`
    );

    await wait(400);


    /* --------------------------------------
       STEP 2
    -------------------------------------- */

    updateGenerationProgress(
        25,
        `Checking ${rooms.length} examination rooms...`
    );

    await wait(400);


    /* --------------------------------------
       STEP 3
    -------------------------------------- */

    updateGenerationProgress(
        40,
        "Creating physical seating positions..."
    );


    const allSeats = [];


    rooms.forEach(
        room => {

            const roomSeats =
                createRoomSeats(
                    room
                );


            allSeats.push(
                ...roomSeats
            );

        }
    );


    await wait(500);


    /* --------------------------------------
       CAPACITY CHECK
    -------------------------------------- */

    if (
        students.length >
        allSeats.length
    ) {

        Swal.close();


        await showAlert(
            "Insufficient Capacity",
            `${students.length} students require seats, but only ${allSeats.length} physical seats are available.`,
            "error"
        );

        return;

    }


    /* --------------------------------------
       STEP 4
    -------------------------------------- */

    updateGenerationProgress(
        55,
        "Arranging students by department..."
    );


    const orderedStudents =
        createMixedStudentOrder(
            [...students]
        );


    await wait(500);

/* --------------------------------------
   STEP 5
-------------------------------------- */

updateGenerationProgress(
    70,
    "Creating valid mixed benches..."
);

seating = [];


/* =========================================================
   NATURAL REGISTER NUMBER SORT
========================================================= */

function compareRegisterNumbers(a, b) {

    const regA =
        String(
            getRegisterNumber(a) || ""
        ).toUpperCase();

    const regB =
        String(
            getRegisterNumber(b) || ""
        ).toUpperCase();


    const matchA =
        regA.match(/^(.*?)(\d+)$/);

    const matchB =
        regB.match(/^(.*?)(\d+)$/);


    if (
        matchA &&
        matchB
    ) {

        const prefixA =
            matchA[1];

        const prefixB =
            matchB[1];


        if (
            prefixA !== prefixB
        ) {

            return prefixA.localeCompare(
                prefixB
            );

        }


        return (
            Number(matchA[2]) -
            Number(matchB[2])
        );

    }


    return regA.localeCompare(
        regB,
        undefined,
        {
            numeric: true
        }
    );

}


/* =========================================================
   STUDENT GROUP KEY
========================================================= */

function getLocalStudentGroupKey(student) {

    const department =
        normalizeDepartment(
            student?.department
        ) ||
        "UNKNOWN_DEPARTMENT";


    const batch =
        getStudentBatchId(
            student
        ) ||
        "UNKNOWN_BATCH";


    const paper =
        getStudentPaperKey(
            student
        ) ||
        "UNKNOWN_PAPER";


    return [
        department,
        batch,
        paper
    ].join("|");

}


/* =========================================================
   ROOM BLOCK KEY
=========================================================

   Seating rules use Department + Batch + Paper.
   Room placement uses Department + Batch only.

   This keeps one class in sensible room blocks while
   still allowing different papers to be mixed on benches.
========================================================= */

function getRoomBlockKey(student) {

    const department =
        normalizeDepartment(
            student?.department
        ) ||
        "UNKNOWN_DEPARTMENT";

    const batch =
        getStudentBatchId(
            student
        ) ||
        "UNKNOWN_BATCH";

    return [
        department,
        batch
    ].join("|");
}


/* =========================================================
   CREATE ALL PHYSICAL BENCH SLOTS
=========================================================

   IMPORTANT:

   At this stage we IGNORE rooms.

   We only care about the physical number
   of seats available.

   Rooms will be assigned AFTER valid benches
   are created.
========================================================= */

const physicalBenchSlots = [];


rooms.forEach(
    room => {

        const rowsLeft =
            Number(
                room?.rowsLeft || 0
            );


        const rowsRight =
            Number(
                room?.rowsRight || 0
            );


        const studentsPerBench =
            Number(
                room?.studentsPerBench || 0
            );


        if (
            studentsPerBench <= 0
        ) {

            return;

        }


        /*
           COLUMN A
        */

        for (
            let bench = 1;
            bench <= rowsLeft;
            bench++
        ) {

            physicalBenchSlots.push({

                roomId:
                    room._id,

                roomNumber:
                    room.roomNumber,

                column:
                    "A",

                bench,

                capacity:
                    studentsPerBench

            });

        }


        /*
           COLUMN B
        */

        for (
            let bench = 1;
            bench <= rowsRight;
            bench++
        ) {

            physicalBenchSlots.push({

                roomId:
                    room._id,

                roomNumber:
                    room.roomNumber,

                column:
                    "B",

                bench,

                capacity:
                    studentsPerBench

            });

        }

    }
);


/* =========================================================
   CAPACITY CHECK
========================================================= */

const physicalCapacity =
    physicalBenchSlots.reduce(
        (
            total,
            bench
        ) =>
            total +
            bench.capacity,
        0
    );


if (
    students.length >
    physicalCapacity
) {

    Swal.close();


    await showAlert(
        "Insufficient Capacity",
        `${students.length} students require seats, but only ${physicalCapacity} physical seats are available.`,
        "error"
    );


    return;

}


/* =========================================================
   GROUP STUDENTS
========================================================= */

const groupedStudents =
    new Map();


students.forEach(
    student => {

        const key =
            getLocalStudentGroupKey(
                student
            );


        if (
            !groupedStudents.has(key)
        ) {

            groupedStudents.set(
                key,
                []
            );

        }


        groupedStudents
            .get(key)
            .push(student);

    }
);


/*
   Sort every group naturally.

   This is important because later, when
   we put class blocks into rooms, the
   register numbers remain natural.
*/

groupedStudents.forEach(
    group => {

        group.sort(
            compareRegisterNumbers
        );

    }
);


/* =========================================================
   BUILD WORKING STUDENT POOL
========================================================= */

function createWorkingPool() {

    const pool = [];


    students.forEach(
        student => {

            pool.push({

                student,

                groupKey:
                    getLocalStudentGroupKey(
                        student
                    )

            });

        }
    );


    return pool;

}


/* =========================================================
   FIND BEST FIRST STUDENT
=========================================================

   We prefer students belonging to the largest
   remaining group.

   This prevents a small class from becoming
   stranded at the end.
========================================================= */



/* =========================================================
   FIND COMPATIBLE STUDENT
========================================================= */

/* =========================================================
   BUILD ONE COMPLETE VALID BENCH
========================================================= */

function createValidBench(
    pool,
    capacity
) {

    if (
        !pool.length
    ) {

        return null;

    }


    const seed =
        chooseSeedStudent(
            pool
        );


    if (
        !seed
    ) {

        return null;

    }


    const benchStudents = [
        seed.student
    ];


    const used =
        new Set();


    used.add(
        seed.student
    );


    while (
        benchStudents.length <
        capacity
    ) {

        const next =
            chooseCompatibleStudent(
                benchStudents,
                pool,
                used
            );


        if (
            !next
        ) {

            /*
               This bench could not be filled.
            */

            return null;

        }


        benchStudents.push(
            next.student
        );


        used.add(
            next.student
        );

    }


    /*
       Final strict validation.
    */

    for (
        let i = 0;
        i <
        benchStudents.length;
        i++
    ) {

        for (
            let j = i + 1;
            j <
            benchStudents.length;
            j++
        ) {

            if (
                !canShareBench(
                    [benchStudents[i]],
                    benchStudents[j]
                )
            ) {

                return null;

            }

        }

    }


    return benchStudents;

}


/* =========================================================
   REMOVE STUDENTS FROM POOL
========================================================= */



/* =========================================================
   GLOBAL VALID SEATING GENERATION
=========================================================

   IMPORTANT:

   We build benches from CLASS GROUP QUEUES.

   Each group is:

   Department + Batch + Paper

   Students inside every group are already sorted
   naturally by register number.

   Example:

   BCOM.CA | Batch 2024 | Paper X

   MD24CCAR001
   MD24CCAR002
   MD24CCAR003
   MD24CCAR004
   ...

   We always consume them in this order.

========================================================= */


/* =========================================================
   BUILD GROUP QUEUES
========================================================= */

function createGroupQueues() {

    return [
        ...groupedStudents.entries()
    ]
    .map(
        (
            [key, groupStudents]
        ) => ({

            key,

            students:
                [...groupStudents],

            index:
                0

        })
    );

}


/* =========================================================
   REMAINING STUDENTS IN GROUP
========================================================= */

function getGroupRemaining(
    group
) {

    return (
        group.students.length -
        group.index
    );

}


/* =========================================================
   GET NEXT STUDENT FROM GROUP
========================================================= */

function getGroupHead(
    group
) {

    if (
        !group ||
        group.index >=
        group.students.length
    ) {

        return null;

    }

    return group.students[
        group.index
    ];

}


/* =========================================================
   CHECK GROUP COMPATIBILITY
========================================================= */

function canGroupJoinBench(
    selectedGroups,
    candidateGroup
) {

    const candidate =
        getGroupHead(candidateGroup);

    if (!candidate) {
        return false;
    }

    // Get the confirmed room of a student.
    const getConfirmedRoom = student => {

        const registerNumber =
            String(getRegisterNumber(student) || "")
                .trim()
                .toUpperCase();

        if (!registerNumber) {
            return null;
        }

        return confirmedRoomByRegister.get(registerNumber) || null;
    };

    const candidateRoom =
        getConfirmedRoom(candidate);

    // Every student must have a confirmed room.
    if (!candidateRoom) {
        return false;
    }

    const currentStudents =
        selectedGroups
            .map(group => getGroupHead(group))
            .filter(Boolean);

    // Never combine students confirmed for different rooms.
    const sameRoom =
        currentStudents.every(student =>
            String(getConfirmedRoom(student)) ===
            String(candidateRoom)
        );

    if (!sameRoom) {
        return false;
    }

    // Preserve the existing bench compatibility rules.
    return canShareBench(
        currentStudents,
        candidate
    );

}

/* =========================================================
   FIND COMPATIBLE GROUP COMBINATION
========================================================= */

function findCompatibleGroupCombination(
    queues,
    capacity,
    preferredRoomBlockKey = "",
    roomBlockOrder = [],
    roomBlockIndex = 0
) {

    const activeGroups =
        queues.filter(
            group =>
                getGroupRemaining(group) > 0
        );


    if (
        activeGroups.length < capacity
    ) {
        return null;
    }


    const getGroupRoomBlock =
        group => {

            const head =
                getGroupHead(group);

            if (!head) {
                return "";
            }

            return getRoomBlockKey(head);
        };


    /*
       =====================================================
       FUTURE CLASS PROTECTION
       =====================================================

       Classes after the current class in the dynamic
       room-block order are protected.

       Example:

       BBA.TTM
       BCOM.CP
       BCOM.CA
       BBA.AVH
       BA.ENG
       BCA

       While processing BCOM.CA, BCA should NOT be used
       as a convenient filler when another valid student
       is available.
    */

    const futureRoomBlocks =
        new Set(
            roomBlockOrder.slice(
                roomBlockIndex + 1
            )
        );


    const preferredGroups =
        preferredRoomBlockKey
            ? activeGroups.filter(
                  group =>
                      getGroupRoomBlock(group) ===
                      preferredRoomBlockKey
              )
            : [];


    const nonPreferredGroups =
        activeGroups.filter(
            group =>
                !preferredRoomBlockKey ||
                getGroupRoomBlock(group) !==
                    preferredRoomBlockKey
        );


    /*
       =====================================================
       SEED ORDER
       =====================================================

       Always try the current class first.
    */

    const seedGroups = [
        ...preferredGroups,
        ...nonPreferredGroups
    ].sort(
        (a, b) => {

            const aPreferred =
                preferredRoomBlockKey &&
                getGroupRoomBlock(a) ===
                    preferredRoomBlockKey;

            const bPreferred =
                preferredRoomBlockKey &&
                getGroupRoomBlock(b) ===
                    preferredRoomBlockKey;


            if (
                aPreferred !==
                bPreferred
            ) {
                return aPreferred
                    ? -1
                    : 1;
            }


            const remainingDifference =
                getGroupRemaining(b) -
                getGroupRemaining(a);


            if (
                remainingDifference !== 0
            ) {
                return remainingDifference;
            }


            return compareRegisterNumbers(
                getGroupHead(a),
                getGroupHead(b)
            );
        }
    );


    /*
       =====================================================
       TRY CURRENT CLASS FIRST
       =====================================================
    */

    const maxSeeds =
        Math.min(
            30,
            seedGroups.length
        );


    for (
        let seedIndex = 0;
        seedIndex < maxSeeds;
        seedIndex++
    ) {

        const seed =
            seedGroups[seedIndex];


        /*
           If the current room-block class has students,
           don't switch to another class as the seed.
        */

        if (
            preferredRoomBlockKey &&
            preferredGroups.length > 0 &&
            seedIndex >= preferredGroups.length
        ) {
            break;
        }


        const selected = [
            seed
        ];


        /*
           =================================================
           RECURSIVE SEARCH
           =================================================
        */

        function searchCombination() {

            if (
                selected.length ===
                capacity
            ) {
                return [
                    ...selected
                ];
            }


            let candidates =
                activeGroups.filter(
                    group =>
                        !selected.includes(group) &&
                        canGroupJoinBench(
                            selected,
                            group
                        )
                );


            /*
               =================================================
               STRONG FUTURE CLASS PROTECTION
               =================================================

               If we are currently processing a class and
               there is ANY compatible student from a
               current/previous class, future classes are
               completely removed from the candidate list.

               This is what prevents BCA from becoming the
               "easy filler" everywhere.
            */

            if (
                preferredRoomBlockKey &&
                futureRoomBlocks.size > 0
            ) {

                const safeCandidates =
                    candidates.filter(
                        group =>
                            !futureRoomBlocks.has(
                                getGroupRoomBlock(group)
                            )
                    );


                if (
                    safeCandidates.length > 0
                ) {
                    candidates =
                        safeCandidates;
                }
            }


            /*
               =================================================
               CURRENT CLASS PREFERENCE
               =================================================
            */

            const anchorKey =
                preferredRoomBlockKey ||
                getGroupRoomBlock(seed);


            candidates.sort(
    (a, b) => {

        /*
           =================================================
           SMALL-PAPER AVOIDANCE

           1 student  = STRICTLY avoid if another valid
                        candidate exists.

           2 students = strongly avoid.

           3 students = mildly avoid.

           4+         = normal.
           =================================================
        */

        const getSmallPaperPenalty =
            group => {

                const strength =
                    Number(
                        group.students.length
                    ) || 0;

                if (strength === 1) {
                    return 1000000;
                }

                if (strength === 2) {
                    return 10000;
                }

                if (strength === 3) {
                    return 100;
                }

                return 0;
            };


        const aPenalty =
            getSmallPaperPenalty(a);

        const bPenalty =
            getSmallPaperPenalty(b);


        /*
           Prefer larger-paper candidates.

           The penalty is ONLY a priority.
           It does NOT make the candidate invalid.
        */

        if (
            aPenalty !==
            bPenalty
        ) {
            return (
                aPenalty -
                bPenalty
            );
        }


        /*
           Keep the existing
           current-class preference.
        */

        const aSameBlock =
            getGroupRoomBlock(a) ===
            anchorKey;

        const bSameBlock =
            getGroupRoomBlock(b) ===
            anchorKey;

        if (
            aSameBlock !==
            bSameBlock
        ) {
            return aSameBlock
                ? -1
                : 1;
        }


        /*
           Larger remaining groups first.
        */

        const remainingDifference =
            getGroupRemaining(b) -
            getGroupRemaining(a);

        if (
            remainingDifference !== 0
        ) {
            return remainingDifference;
        }


        return compareRegisterNumbers(
            getGroupHead(a),
            getGroupHead(b)
        );
    }
);
            /*
               =================================================
               TRY EACH CANDIDATE
               =================================================
            */

            for (
                const candidate
                of candidates
            ) {

                selected.push(
                    candidate
                );


                const result =
                    searchCombination();


                if (result) {
                    return result;
                }


                selected.pop();
            }


            return null;
        }


        const result =
            searchCombination();


        if (result) {
            return result;
        }
    }


    return null;
}

/* =========================================================
   BUILD CAPACITY PLAN
=========================================================

   The number of students per bench is NEVER fixed
   in SmartSeat. It comes from each room's configuration.

   A physical bench may be filled completely or partially.
   Example: a 3-seat bench may hold 3, 2, or 1 student.
========================================================= */

function buildBenchCapacityPlan() {

    let remaining =
        students.length;

    if (remaining <= 0) {
        return [];
    }

    const capacities =
        physicalBenchSlots
            .map(slot => Number(slot.capacity) || 0)
            .filter(capacity => capacity > 0)
            .sort((a, b) => b - a);

    const plan = [];

    for (const capacity of capacities) {

        if (remaining <= 0) {
            break;
        }

        const studentsOnBench =
            Math.min(capacity, remaining);

        plan.push(studentsOnBench);
        remaining -= studentsOnBench;

    }

    return remaining === 0
        ? plan
        : null;

}

/* =========================================================
   FIND PHYSICAL SLOT FOR BENCH
========================================================= */

function findPhysicalSlotForCapacity(
    availableSlots,
    requiredCapacity
) {

    /*
       Exact capacity first.
    */

    let index =
        availableSlots.findIndex(
            slot =>
                slot.capacity ===
                requiredCapacity
        );


    if (
        index !== -1
    ) {

        return availableSlots.splice(
            index,
            1
        )[0];

    }


    /*
       A smaller group can use a larger
       physical bench.
    */

    index =
        availableSlots.findIndex(
            slot =>
                slot.capacity >=
                requiredCapacity
        );


    if (
        index !== -1
    ) {

        return availableSlots.splice(
            index,
            1
        )[0];

    }


    return null;

}

/* =========================================================
   GLOBAL GENERATION
========================================================= */

let successfulBenchGroups =
    null;


const MAX_GLOBAL_ATTEMPTS =
    500;


const capacityPlan =
    buildBenchCapacityPlan();


if (
    !capacityPlan
) {

    Swal.close();


    await showAlert(
        "Capacity Configuration Error",
        "SmartSeat could not create a valid bench-size plan from the configured rooms.",
        "error"
    );


    seating = [];


    updateStatistics();

    renderSeatingTable();


    return;

}


/* =========================================================
   TRY GLOBAL ARRANGEMENT
========================================================= */

for (
    let attempt = 1;

    attempt <=
    MAX_GLOBAL_ATTEMPTS;

    attempt++
) {

    if (
        attempt === 1 ||
        attempt % 25 === 0
    ) {

        updateGenerationProgress(
            70,
            `Creating valid class-wise benches... ${attempt}/${MAX_GLOBAL_ATTEMPTS}`
        );

    }


const queues =
    createGroupQueues();


/* =========================================================
   BUILD DYNAMIC CLASS / ROOM-BLOCK ORDER
========================================================= */

const roomBlockCounts =
    new Map();


students.forEach(
    student => {

        const key =
            getRoomBlockKey(
                student
            );

        roomBlockCounts.set(
            key,
            (
                roomBlockCounts.get(
                    key
                ) || 0
            ) + 1
        );

    }
);


const roomBlockOrder =
    [
        ...roomBlockCounts.entries()
    ]
    .sort(
        (
            a,
            b
        ) => {

            /*
               Larger classes first.

               This is dynamic.
               Nothing is hard-coded.
            */

            if (
                b[1] !==
                a[1]
            ) {

                return (
                    b[1] -
                    a[1]
                );

            }


            return String(
                a[0]
            ).localeCompare(
                String(
                    b[0]
                )
            );

        }
    )
    .map(
        entry =>
            entry[0]
    );


let roomBlockIndex =
    0;


const generatedBenches =
    [];

    let failed =
        false;


    /*
       Build every bench.

       Students are taken from the HEAD
       of their class group queue.

       Therefore:

       001 → 002 → 003 → 004

       is preserved.
    */

   
for (
    const capacity
    of capacityPlan
) {

    if (
        queues.every(
            group =>
                getGroupRemaining(
                    group
                ) === 0
        )
    ) {

        break;

    }


    /*
       =====================================================
       FIND CURRENT CLASS
       =====================================================

       We finish one Department + Batch block
       as much as possible before moving to
       the next class.
    */

    function getRemainingForRoomBlock(
        roomBlockKey
    ) {

        return queues.reduce(
            (
                total,
                group
            ) => {

                const head =
                    getGroupHead(
                        group
                    );


                if (!head) {
                    return total;
                }


                if (
                    getRoomBlockKey(
                        head
                    ) !==
                    roomBlockKey
                ) {

                    return total;

                }


                return (
                    total +
                    getGroupRemaining(
                        group
                    )
                );

            },
            0
        );

    }


    /*
       Move to the next class only when
       the current class has no students left.
    */

    while (
        roomBlockIndex <
            roomBlockOrder.length &&
        getRemainingForRoomBlock(
            roomBlockOrder[
                roomBlockIndex
            ]
        ) === 0
    ) {

        roomBlockIndex++;

    }


    const preferredRoomBlockKey =
        roomBlockOrder[
            roomBlockIndex
        ] || "";


    /*
       Build a bench while prioritizing
       the current Department + Batch.
    */

    const selectedGroups =
    findCompatibleGroupCombination(
        queues,
        capacity,
        preferredRoomBlockKey,
        roomBlockOrder,
        roomBlockIndex
    );

        if (
            !selectedGroups
        ) {

            failed =
                true;

            break;

        }


        const benchStudents =
            selectedGroups.map(
                group => {

                    const student =
                        getGroupHead(
                            group
                        );


                    group.index++;


                    return student;

                }
            );


        /*
           Strict validation immediately.
        */

        let valid =
            true;


        for (
            let i = 0;

            i <
            benchStudents.length;

            i++
        ) {

            for (
                let j = i + 1;

                j <
                benchStudents.length;

                j++
            ) {

                if (
                    !canShareBench(
                        [benchStudents[i]],
                        benchStudents[j]
                    )
                ) {

                    valid =
                        false;

                    break;

                }

            }


            if (
                !valid
            ) {

                break;

            }

        }


        if (
            !valid
        ) {

            failed =
                true;

            break;

        }


        /*
           The first group becomes the
           room-order anchor.

           This is what allows us to create
           visible class blocks later.
        */

    generatedBenches.push({
        capacity,
        students:
            benchStudents,

    /*
       The current room-block class owns
       this bench for room ordering.

       Do NOT use benchStudents[0],
       because the first student may be
       a filler from another class.
    */

    primaryGroup:
        preferredRoomBlockKey ||
        getRoomBlockKey(
            benchStudents[0]
        )
});
    }


    if (
        failed
    ) {

        continue;

    }


    /*
       Verify that every student was consumed.
    */

    const remainingStudents =
        queues.reduce(
            (
                total,
                group
            ) =>
                total +
                getGroupRemaining(
                    group
                ),
            0
        );


    if (
        remainingStudents !== 0
    ) {

        continue;

    }


    /*
       Verify total count.
    */

    const generatedCount =
        generatedBenches.reduce(
            (
                total,
                bench
            ) =>
                total +
                bench.students.length,
            0
        );


    if (
        generatedCount !==
        students.length
    ) {

        continue;

    }


    /*
       Final strict bench validation.
    */

    let allValid =
        true;


    for (
        const bench
        of generatedBenches
    ) {

        for (
            let i = 0;

            i <
            bench.students.length;

            i++
        ) {

            for (
                let j = i + 1;

                j <
                bench.students.length;

                j++
            ) {

                if (
                    !canShareBench(
                        [bench.students[i]],
                        bench.students[j]
                    )
                ) {

                    allValid =
                        false;

                    break;

                }

            }


            if (
                !allValid
            ) {

                break;

            }

        }


        if (
            !allValid
        ) {

            break;

        }

    }


    if (
        allValid
    ) {

        successfulBenchGroups =
            generatedBenches;

        break;

    }

}


/* =========================================================
   GLOBAL GENERATION FAILED
========================================================= */

if (
    !successfulBenchGroups
) {

    Swal.close();


    await showAlert(
        "Seating Rules Could Not Be Satisfied",
        "SmartSeat could not create a valid combination of department, batch and paper groups. No students were partially allocated.",
        "error"
    );


    seating = [];


    updateStatistics();

    renderSeatingTable();


    return;

}

/* =========================================================
   ARRANGE VALID BENCHES INTO ROOMS
========================================================= */

updateGenerationProgress(
    84,
    "Arranging valid benches into class-wise room blocks..."
);


/*
   IMPORTANT:

   The benches are already valid.

   We DO NOT change the students sitting
   together on a bench here.

   We only decide which room each valid
   bench should go into.
*/


/* =========================================================
   COUNT STUDENTS IN EACH ROOM GROUP
========================================================= */

const roomGroupCounts =
    new Map();

successfulBenchGroups.forEach(
    group => {

        group.students.forEach(
            student => {

                const key =
                    getRoomBlockKey(
                        student
                    );

                roomGroupCounts.set(
                    key,
                    (
                        roomGroupCounts.get(
                            key
                        ) || 0
                    ) + 1
                );

            }
        );

    }
);


/* =========================================================
   FIND THE MAIN ROOM GROUP OF A BENCH
========================================================= */

function getBenchRoomPriority(
    group
) {

    const benchGroups =
        new Map();

    group.students.forEach(
        student => {

            const key =
                getRoomBlockKey(
                    student
                );

            benchGroups.set(
                key,
                (
                    benchGroups.get(
                        key
                    ) || 0
                ) + 1
            );

        }
    );


    let bestGroup =
        "";

    let bestCount =
        -1;

    let bestTotal =
        -1;


    benchGroups.forEach(
        (
            count,
            key
        ) => {

            const total =
                roomGroupCounts.get(
                    key
                ) || 0;


            /*
               First prefer the group that has
               more students on this bench.

               If tied, prefer the larger
               overall class.
            */

            if (
                count > bestCount ||
                (
                    count === bestCount &&
                    total > bestTotal
                )
            ) {

                bestGroup =
                    key;

                bestCount =
                    count;

                bestTotal =
                    total;

            }

        }
    );


    return {
        key: bestGroup,
        total: bestTotal
    };

}

/* =========================================================
   CLASS-AWARE ROOM BLOCK ALLOCATION
========================================================= */

/*
   IMPORTANT:

   The benches are already valid.

   We DO NOT change who is sitting together.

   We only decide which room each already-valid
   bench should occupy.

   GOAL:

   - Keep a class inside the smallest practical
     number of consecutive rooms.
   - Give smaller classes priority to finish their
     room block instead of scattering them.
   - Continue the same class into the next room
     until its benches are finished.
   - Use other valid benches only when the current
     class cannot fill the next physical slot.
   - Preserve all existing bench rules.
*/


/* =========================================================
   KEEP ALL VALID BENCHES AVAILABLE
========================================================= */

let remainingBenchGroups =
    [...successfulBenchGroups];


/* =========================================================
   BUILD CLASS STATISTICS
========================================================= */

const classStatistics =
    new Map();


remainingBenchGroups.forEach(
    group => {

        const classCounts =
            new Map();


        group.students.forEach(
            student => {

                const key =
                    getRoomBlockKey(
                        student
                    );


                classCounts.set(
                    key,
                    (
                        classCounts.get(key) ||
                        0
                    ) + 1
                );


                if (
                    !classStatistics.has(key)
                ) {

                    classStatistics.set(
                        key,
                        {
                            students: 0,
                            benches: 0,
                            firstRegister: null
                        }
                    );

                }


                const stats =
                    classStatistics.get(
                        key
                    );


                stats.students++;


                const register =
                    getRegisterNumber(
                        student
                    );


                if (
                    !stats.firstRegister ||
                    compareRegisterNumbers(
                        student,
                        {
                            registerNumber:
                                stats.firstRegister
                        }
                    ) < 0
                ) {

                    stats.firstRegister =
                        register;

                }

            }
        );


        /*
           Store how many students from each
           class are present on this bench.
        */

        group.__classCounts =
            classCounts;

    }
);


/* =========================================================
   COUNT HOW MANY BENCHES EACH CLASS USES
========================================================= */

remainingBenchGroups.forEach(
    group => {

        group.__classCounts.forEach(
            (
                count,
                classKey
            ) => {

                const stats =
                    classStatistics.get(
                        classKey
                    );


                if (stats) {
                    stats.benches++;
                }

            }
        );

    }
);


/* =========================================================
   CLASS ORDER

   Smaller classes are handled first.

   This is intentional:

   Example:

   BCA       25
   BBA.AVH   34
   BA.ENG    38
   BBA.TTM   70
   BCOM.CA   70
   BCOM.CP   70

   This prevents BCA from becoming filler
   throughout the whole examination.
========================================================= */

const classOrder =
    [...classStatistics.entries()]
        .sort(
            (
                [keyA, statsA],
                [keyB, statsB]
            ) => {

                if (
                    statsA.students !==
                    statsB.students
                ) {

                    return (
                        statsA.students -
                        statsB.students
                    );

                }


                return String(
                    keyA
                ).localeCompare(
                    String(
                        keyB
                    )
                );

            }
        )
        .map(
            entry =>
                entry[0]
        );


/* =========================================================
   PHYSICAL ROOM ORDER
========================================================= */

const roomOrderMap =
    new Map();


physicalBenchSlots.forEach(
    slot => {

        const roomKey =
            String(
                slot.roomNumber
            );


        if (
            !roomOrderMap.has(
                roomKey
            )
        ) {

            roomOrderMap.set(
                roomKey,
                []
            );

        }


        roomOrderMap
            .get(roomKey)
            .push(slot);

    }
);


/* =========================================================
   SORT EACH ROOM'S PHYSICAL SLOTS

   LEFT COLUMN first,
   then RIGHT COLUMN,
   benches from top to bottom.
========================================================= */

roomOrderMap.forEach(
    slots => {

        slots.sort(
            (
                a,
                b
            ) => {

                if (
                    a.column !==
                    b.column
                ) {

                    return (
                        a.column === "A"
                            ? -1
                            : 1
                    );

                }


                return (
                    Number(a.bench) -
                    Number(b.bench)
                );

            }
        );

    }
);


/* =========================================================
   SORT ROOMS NATURALLY
========================================================= */

const roomEntries =
    [...roomOrderMap.entries()]
        .sort(
            (
                [roomA],
                [roomB]
            ) =>
                roomA.localeCompare(
                    roomB,
                    undefined,
                    {
                        numeric: true
                    }
                )
        );


/* =========================================================
   HELPER — CHECK WHETHER A BENCH
   CONTAINS A PARTICULAR CLASS
========================================================= */

function benchContainsClass(
    group,
    classKey
) {

    return (
        group.__classCounts &&
        group.__classCounts.has(
            classKey
        )
    );

}


/* =========================================================
   HELPER — FIND BEST BENCH FOR A CLASS
========================================================= */

function findBestBenchForClass(
    classKey,
    slotCapacity
) {

    let bestIndex =
        -1;

    let bestClassStudents =
        -1;

    let bestRegisterStudent =
        null;


    for (
        let i = 0;
        i < remainingBenchGroups.length;
        i++
    ) {

        const group =
            remainingBenchGroups[i];


        /*
           The physical bench must fit
           inside this room slot.
        */

        if (
            group.students.length >
            slotCapacity
        ) {

            continue;

        }


        if (
            !benchContainsClass(
                group,
                classKey
            )
        ) {

            continue;

        }


        const classStudents =
            group.__classCounts.get(
                classKey
            ) || 0;


        const firstStudent =
            group.students[0];


        /*
           Prefer the bench containing
           MORE students from the target class.
        */

        if (
            classStudents >
            bestClassStudents
        ) {

            bestIndex =
                i;

            bestClassStudents =
                classStudents;

            bestRegisterStudent =
                firstStudent;

            continue;

        }


        /*
           If tied, preserve register order.
        */

        if (
            classStudents ===
                bestClassStudents &&
            bestRegisterStudent &&
            firstStudent &&
            compareRegisterNumbers(
                firstStudent,
                bestRegisterStudent
            ) < 0
        ) {

            bestIndex =
                i;

            bestRegisterStudent =
                firstStudent;

        }

    }


    if (
        bestIndex === -1
    ) {

        return null;

    }


    return remainingBenchGroups.splice(
        bestIndex,
        1
    )[0];

}


/* =========================================================
   HELPER — FIND ANY VALID BENCH FOR SLOT
========================================================= */

function findAnyBenchForSlot(
    slotCapacity,
    preferredClassKey = ""
) {

    /*
       First try benches containing the
       preferred class.
    */

    if (
        preferredClassKey
    ) {

        const preferred =
            findBestBenchForClass(
                preferredClassKey,
                slotCapacity
            );


        if (
            preferred
        ) {

            return preferred;

        }

    }


    /*
       Otherwise use the best remaining
       bench that physically fits.

       Prefer larger benches first so we
       don't create unnecessary tiny
       fragments.
    */

    let bestIndex =
        -1;


    for (
        let i = 0;
        i < remainingBenchGroups.length;
        i++
    ) {

        const group =
            remainingBenchGroups[i];


        if (
            group.students.length >
            slotCapacity
        ) {

            continue;

        }


        if (
            bestIndex === -1 ||
            group.students.length >
                remainingBenchGroups[
                    bestIndex
                ].students.length
        ) {

            bestIndex =
                i;

        }

    }


    if (
        bestIndex === -1
    ) {

        return null;

    }


    return remainingBenchGroups.splice(
        bestIndex,
        1
    )[0];

}


/* =========================================================
   FIND CURRENT CLASS FOR ROOM BLOCK
========================================================= */

function findNextClassWithRemainingBenches() {

    for (
        const classKey
        of classOrder
    ) {

        const exists =
            remainingBenchGroups.some(
                group =>
                    benchContainsClass(
                        group,
                        classKey
                    )
            );


        if (
            exists
        ) {

            return classKey;

        }

    }


    return "";

}

/* =========================================================
   ROOM-AWARE BENCH SELECTION
========================================================= */

function isCohortAllowedInRoom(student, roomId) {

    const registerNumber =
        String(getRegisterNumber(student) || "")
            .trim()
            .toUpperCase();

    if (!registerNumber) {
        return false;
    }

    const confirmedRoomId =
        confirmedRoomByRegister.get(registerNumber);

    if (!confirmedRoomId) {
        return false;
    }

    return String(confirmedRoomId) === String(roomId);

}

// ==========================================
// GET REMAINING STUDENTS ELIGIBLE FOR A ROOM
// ==========================================



// ==========================================
// BUILD VALID BENCHES FOR ONE ROOM ONLY
// ==========================================


/* =========================================================
   FINAL ROOM ASSIGNMENTS
========================================================= */

const finalBenchAssignments =
    [];


/*
   This remains active across rooms.

   If BCA starts in one room and still has
   BCA-containing benches remaining, the next
   room continues BCA instead of jumping to
   another class.
*/

let activeClassKey =
    "";


for (
    const [
        roomNumber,
        roomSlots
    ]
    of roomEntries
) {

    /*
       If the current class has no benches
       left, select the next class.
    */

    const activeStillExists =
        activeClassKey &&
        remainingBenchGroups.some(
            group =>
                benchContainsClass(
                    group,
                    activeClassKey
                )
        );


    if (
        !activeStillExists
    ) {

        activeClassKey =
            findNextClassWithRemainingBenches();

    }


    /*
       Fill this physical room.

       We process every physical slot
       in the actual room order.
    */

    for (
        const slot
        of roomSlots
    ) {

        if (
            remainingBenchGroups.length ===
            0
        ) {

            break;

        }


        let selectedBench =
    null;

/*
   PHASE 1:
   Preserve the exact order in which
   valid benches were generated.

   This gives us:

   Bench 1 → first generated bench
   Bench 2 → second generated bench
   Bench 3 → third generated bench
   ...
*/
selectedBench =
    findBenchForRoomSlot(slot);

        /*
           No suitable bench.
        */

        if (!selectedBench) {

    // No eligible bench for this room slot.
    // Try the next physical slot instead.
    continue;

}

        /*
           Save assignment.
        */

        finalBenchAssignments.push({
            slot,
            students:
                selectedBench.students
        });

    }

}

/* =========================================================
   VERIFY ALL BENCHES WERE ALLOCATED
========================================================= */

if (remainingBenchGroups.length > 0) {

    const unallocatedStudents =
        remainingBenchGroups.reduce(
            (total, group) =>
                total + group.students.length,
            0
        );

    const unallocatedCohorts = [
        ...new Set(
            remainingBenchGroups.flatMap(
                group =>
                    group.students.map(student =>
                        getStudentCohortKey(student)
                    )
            )
        )
    ];

    console.error(
        "Room-wise allocation incomplete:",
        {
            unallocatedStudents,
            unallocatedCohorts,
            remainingBenchGroups
        }
    );

    Swal.close();

    await showAlert(
        "Room Capacity / Cohort Selection Issue",
        `${unallocatedStudents} student(s) could not be allocated. Check whether their cohorts are selected in enough rooms with available capacity.`,
        "error"
    );

    seating = [];

    updateStatistics();
    renderSeatingTable();

    return;

}

/* =========================================================
   B-SEAT PAPER BLOCK ORDER

   A seats are NEVER changed.

   B seats are arranged by:
   1. Paper with the largest number of students in room
   2. Same paper stays together
   3. Register number ascending inside each paper
   4. Every candidate must remain compatible with A
   5. No student is ever reused
========================================================= */

const roomNumbersForBOrder = [
    ...new Set(
        finalBenchAssignments.map(
            assignment =>
                String(
                    assignment.slot.roomNumber
                )
        )
    )
];

for (
    const roomNumber
    of roomNumbersForBOrder
) {

    const roomAssignments =
        finalBenchAssignments
            .filter(
                assignment =>
                    String(
                        assignment.slot.roomNumber
                    ) === roomNumber
            )
            .filter(
                assignment =>
                    Number(
                        assignment.slot.capacity
                    ) === 2 &&
                    assignment.students.length === 2
            )
            .sort(
                (a, b) =>
                    Number(a.slot.bench) -
                    Number(b.slot.bench)
            );

    if (
        roomAssignments.length === 0
    ) {
        continue;
    }


    /*
       -------------------------------------------------------
       GROUP CURRENT B STUDENTS BY PAPER
       -------------------------------------------------------
    */

    const paperGroups = new Map();

    roomAssignments.forEach(
        assignment => {

            const student =
                assignment.students[1];

            const paper =
                getStudentPaperKey(
                    student
                ) || "UNKNOWN";

            if (
                !paperGroups.has(paper)
            ) {
                paperGroups.set(
                    paper,
                    []
                );
            }

            paperGroups
                .get(paper)
                .push(student);
        }
    );


    /*
       -------------------------------------------------------
       SORT EACH PAPER BY REGISTER NUMBER
       -------------------------------------------------------
    */

    paperGroups.forEach(
        students => {

            students.sort(
                compareRegisterNumbers
            );

        }
    );


    /*
       -------------------------------------------------------
       LARGEST PAPER FIRST
       -------------------------------------------------------
    */

    const paperOrder =
        [...paperGroups.keys()].sort(
            (a, b) => {

                const difference =
                    paperGroups.get(b).length -
                    paperGroups.get(a).length;

                if (
                    difference !== 0
                ) {
                    return difference;
                }

                return String(a)
                    .localeCompare(
                        String(b)
                    );
            }
        );


    /*
       -------------------------------------------------------
       BUILD PAPER-BLOCK LIST
       -------------------------------------------------------
    */

    const candidates = [];

    paperOrder.forEach(
        paper => {

            candidates.push(
                ...paperGroups.get(
                    paper
                )
            );

        }
    );


    /*
       -------------------------------------------------------
       MATCH B STUDENTS TO A SEATS

       We choose the FIRST compatible student
       from the preferred paper order.

       This means we do NOT partially swap students.
       -------------------------------------------------------
    */

    const unused =
        [...candidates];

    const newBStudents = [];

    let validBOrdering = true;

    for (
        const assignment
        of roomAssignments
    ) {

        const aStudent =
            assignment.students[0];

        let selectedIndex =
            -1;


        /*
           First try to continue the
           same paper as the previous B seat.
        */

        if (
            newBStudents.length > 0
        ) {

            const previousB =
                newBStudents[
                    newBStudents.length - 1
                ];

            const previousPaper =
                getStudentPaperKey(
                    previousB
                );

            for (
                let i = 0;
                i < unused.length;
                i++
            ) {

                const candidate =
                    unused[i];

                const candidatePaper =
                    getStudentPaperKey(
                        candidate
                    );

                if (
                    candidatePaper ===
                        previousPaper &&
                    canShareBench(
                        [aStudent],
                        candidate
                    )
                ) {

                    selectedIndex =
                        i;

                    break;
                }
            }
        }


        /*
           If same-paper continuation is impossible,
           choose the first compatible candidate.
        */

        if (
            selectedIndex === -1
        ) {

            for (
                let i = 0;
                i < unused.length;
                i++
            ) {

                const candidate =
                    unused[i];

                if (
                    canShareBench(
                        [aStudent],
                        candidate
                    )
                ) {

                    selectedIndex =
                        i;

                    break;
                }
            }
        }


        /*
   If no compatible B exists,
   DO NOT reuse the original student.

   Abort the complete B reorder and
   keep the original B arrangement.
*/

if (
    selectedIndex === -1
) {
    validBOrdering = false;
    break;
}

        const selected =
            unused.splice(
                selectedIndex,
                1
            )[0];

        newBStudents.push(
            selected
        );
    }


    /*
       -------------------------------------------------------
       APPLY COMPLETE B COLUMN
       -------------------------------------------------------
    */

    if (
    validBOrdering &&
    newBStudents.length ===
        roomAssignments.length
) {
    roomAssignments.forEach(
        (
            assignment,
            index
        ) => {

            assignment.students[1] =
                newBStudents[index];

        }
    );
}
}
/* =========================================================
   FINAL SAFETY CHECK
========================================================= */

if (
    remainingBenchGroups.length > 0
) {

    Swal.close();


    await showAlert(
        "Room Allocation Error",
        "Some valid benches could not be assigned to physical room slots.",
        "error"
    );


    seating = [];


    updateStatistics();
    renderSeatingTable();


    return;

}

/* =========================================================
   FINAL B-SEAT ROOM OPTIMIZATION

   PERMANENT RULES:

   1. A seats NEVER change.
   2. C seats NEVER change.
   3. Only eligible B students can move.
   4. 1-student room fragments are strongly avoided.
   5. 2-student room fragments are avoided where possible.
   6. 3+ students in a room are acceptable.
   7. Register-number continuity is strongly protected.
   8. Bench compatibility must remain valid.
   9. Supplementary/additional students are NEVER moved
      from their fixed seat.
   10. No student can ever be duplicated.
========================================================= */


/*
   ---------------------------------------------------------
   ELIGIBLE B-SEAT ASSIGNMENTS

   IMPORTANT CHANGE:

   Previously we optimized only 2-seat benches.

   Now we can optimize B seats from BOTH:

       A | B

   and:

       A | C | B

   This gives the optimizer more safe candidates to remove
   avoidable one-student room fragments.

   A and C are still completely protected.
   ---------------------------------------------------------
*/

const bOptimizationAssignments =
    finalBenchAssignments.filter(
        assignment => {

            if (
                !assignment ||
                !Array.isArray(
                    assignment.students
                )
            ) {
                return false;
            }

            /*
               A B-seat must actually exist.
            */

            const bStudent =
                assignment.students[1];

            if (
                !bStudent
            ) {
                return false;
            }

            /*
               Supplementary/additional students
               must keep their fixed seat.
            */

            if (
                bStudent.__additionalEntry
            ) {
                return false;
            }

            /*
               Need at least:

               A + B

               or:

               A + C + B
            */

            if (
                assignment.students.length <
                2
            ) {
                return false;
            }

            return true;
        }
    );


/*
   ---------------------------------------------------------
   SAFE B-SEAT OPTIMIZATION
   ---------------------------------------------------------

   Only B students are exchanged.

   A and C remain exactly where they are.

   For a 2-seat bench:

       A | B

   compatibility is checked against A.

   For a 3-seat bench:

       A | C | B

   compatibility is checked against BOTH A and C.
   ---------------------------------------------------------
*/

let optimizationImproved =
    true;

let optimizationPass =
    0;

const MAX_B_OPTIMIZATION_PASSES =
    12;


while (
    optimizationImproved &&
    optimizationPass <
        MAX_B_OPTIMIZATION_PASSES
) {

    optimizationImproved =
        false;

    optimizationPass++;


    const currentScore =
        getBOptimizationScore(
            bOptimizationAssignments
        );


    let bestScore =
        currentScore;

    let bestFirstIndex =
        -1;

    let bestSecondIndex =
        -1;


    /*
       ------------------------------------------------------
       TRY EVERY SAFE B-TO-B SWAP
       ------------------------------------------------------
    */

    for (
        let i = 0;
        i <
            bOptimizationAssignments.length - 1;
        i++
    ) {

        for (
            let j = i + 1;
            j <
                bOptimizationAssignments.length;
            j++
        ) {

            const firstAssignment =
                bOptimizationAssignments[i];

            const secondAssignment =
                bOptimizationAssignments[j];


            if (
                firstAssignment ===
                secondAssignment
            ) {
                continue;
            }


            const firstB =
                firstAssignment.students[1];

            const secondB =
                secondAssignment.students[1];


            if (
                !firstB ||
                !secondB
            ) {
                continue;
            }

            /* ------------------------------------------
   ROOM COHORT PROTECTION

   Never move a student into a room
   that does not allow their cohort.
------------------------------------------ */

const firstRoomId =
    String(firstAssignment.slot.roomId);

const secondRoomId =
    String(secondAssignment.slot.roomId);

if (
    !isCohortAllowedInRoom(
        secondB,
        firstRoomId
    ) ||
    !isCohortAllowedInRoom(
        firstB,
        secondRoomId
    )
) {
    continue;
}


            /*
               Never move supplementary/additional
               students through this optimizer.
            */

            if (
                firstB.__additionalEntry ||
                secondB.__additionalEntry
            ) {
                continue;
            }


            /*
               Swapping students from the same
               class/paper block cannot improve
               the room distribution.
            */

            if (
                getBOptimizationKey(
                    firstB
                ) ===
                getBOptimizationKey(
                    secondB
                )
            ) {
                continue;
            }


            /*
               ------------------------------------------------
               FIXED STUDENTS

               Everything except B is protected.

               2-seat bench:

                   students = [A, B]

               fixed = [A]

               3-seat bench:

                   students = [A, C, B]

               fixed = [A, C]
               ------------------------------------------------
            */

            const firstFixedStudents =
                firstAssignment.students
                    .filter(
                        (
                            student,
                            index
                        ) =>
                            index !== 1 &&
                            student
                    );


            const secondFixedStudents =
                secondAssignment.students
                    .filter(
                        (
                            student,
                            index
                        ) =>
                            index !== 1 &&
                            student
                    );


            /*
               ------------------------------------------------
               SAFETY CHECK 1

               Can second B student occupy
               first bench?
               ------------------------------------------------
            */

            let firstSwapValid =
                true;

            for (
                const fixedStudent
                of firstFixedStudents
            ) {

                if (
                    !canShareBench(
                        [fixedStudent],
                        secondB
                    )
                ) {
                    firstSwapValid =
                        false;

                    break;
                }
            }


            if (
                !firstSwapValid
            ) {
                continue;
            }


            /*
               ------------------------------------------------
               SAFETY CHECK 2

               Can first B student occupy
               second bench?
               ------------------------------------------------
            */

            let secondSwapValid =
                true;

            for (
                const fixedStudent
                of secondFixedStudents
            ) {

                if (
                    !canShareBench(
                        [fixedStudent],
                        firstB
                    )
                ) {
                    secondSwapValid =
                        false;

                    break;
                }
            }


            if (
                !secondSwapValid
            ) {
                continue;
            }


            /*
               ------------------------------------------------
               FULL BENCH SAFETY CHECK

               This additionally checks the complete
               fixed group together.

               This is especially important for:

                   A | C | B
               ------------------------------------------------
            */

            if (
                !canShareBench(
                    firstFixedStudents,
                    secondB
                )
            ) {
                continue;
            }


            if (
                !canShareBench(
                    secondFixedStudents,
                    firstB
                )
            ) {
                continue;
            }


            /*
               ------------------------------------------------
               TRY THE SWAP
               ------------------------------------------------
            */

            firstAssignment.students[1] =
                secondB;

            secondAssignment.students[1] =
                firstB;


            const testScore =
                getBOptimizationScore(
                    bOptimizationAssignments
                );


            /*
               Undo immediately.
            */

            firstAssignment.students[1] =
                firstB;

            secondAssignment.students[1] =
                secondB;


            /*
               Keep ONLY a genuine improvement.

               This protects the already-perfect
               register ranges.
            */

            if (
                testScore <
                bestScore
            ) {

                bestScore =
                    testScore;

                bestFirstIndex =
                    i;

                bestSecondIndex =
                    j;
            }
        }
    }


    /*
       -------------------------------------------------------
       APPLY BEST SWAP
       -------------------------------------------------------
    */

    if (
        bestFirstIndex !== -1 &&
        bestSecondIndex !== -1
    ) {

        const firstAssignment =
            bOptimizationAssignments[
                bestFirstIndex
            ];

        const secondAssignment =
            bOptimizationAssignments[
                bestSecondIndex
            ];


        const tempB =
            firstAssignment.students[1];


        firstAssignment.students[1] =
            secondAssignment.students[1];

        secondAssignment.students[1] =
            tempB;


        optimizationImproved =
            true;
    }
}


/*
   =========================================================
   FINAL B-SEAT SAFETY CHECK
   =========================================================
*/


/*
   ---------------------------------------------------------
   1. NO DUPLICATE B REGISTERS
   ---------------------------------------------------------
*/

const optimizedBRegisters =
    bOptimizationAssignments.map(
        assignment =>
            getRegisterNumber(
                assignment.students[1]
            )
    );


const optimizedBUniqueRegisters =
    new Set(
        optimizedBRegisters
    );


if (
    optimizedBUniqueRegisters.size !==
    optimizedBRegisters.length
) {

    throw new Error(
        "B-seat optimization created duplicate registers."
    );
}


/*
   ---------------------------------------------------------
   2. FINAL COMPLETE BENCH COMPATIBILITY CHECK
   ---------------------------------------------------------

   Check B against ALL fixed seats.

   For:

       A | B

   fixed = A

   For:

       A | C | B

   fixed = A + C
   ---------------------------------------------------------
*/

bOptimizationAssignments.forEach(
    assignment => {

        const bStudent =
            assignment.students[1];

        const fixedStudents =
            assignment.students
                .filter(
                    (
                        student,
                        index
                    ) =>
                        index !== 1 &&
                        student
                );


        if (
            !canShareBench(
                fixedStudents,
                bStudent
            )
        ) {

            throw new Error(
                "B-seat optimization created an invalid bench."
            );
        }
    }
);


/*
   Class + paper is used as the block key.

   This is important because BCOM.CA and BCOM.CP
   can have the same subject but are still different
   classes in the seating report.
*/
function getBOptimizationKey(
    student
) {

    const department =
        normalizeDepartment(
            student?.department
        ) || "";

    const paper =
        getStudentPaperKey(
            student
        ) || "";

    return `${department}||${paper}`;
}


/*
   Calculate how "bad" the current B distribution is.

   IMPORTANT:
   - A/C seats are NOT changed by the optimizer.
   - The score checks the COMPLETE room distribution.
   - Class + paper is treated as one block.
   - Register-number continuity across rooms is strongly protected.
*/
function getBOptimizationScore(
    assignments
) {

    const roomPaperCounts =
        new Map();

    const blockTotals =
        new Map();

    const blockRoomRegisters =
        new Map();


    /*
       -------------------------------------------------------
       ROOM ORDER

       This converts:

       I BCOM.CA
       I BCOM.CO
       II BCOM.CA
       II BCOM.CO
       III BCOM.CO
       ROOM 6
       ROOM 7
       ...

       into a proper physical room order.
       -------------------------------------------------------
    */

    function getRoomOptimizationOrder(
        roomNumber
    ) {

        const value =
            String(
                roomNumber || ""
            )
            .trim()
            .toUpperCase();

        const roomMatch =
            value.match(
                /ROOM\s+(\d+)/
            );

        if (
            roomMatch
        ) {
            return (
                1000 +
                Number(
                    roomMatch[1]
                )
            );
        }

        const romanMatch =
            value.match(
                /^(I{1,3}|IV|V|VI|VII|VIII|IX|X)\b/
            );

        if (
            romanMatch
        ) {

            const romanValues = {
                I: 1,
                II: 2,
                III: 3,
                IV: 4,
                V: 5,
                VI: 6,
                VII: 7,
                VIII: 8,
                IX: 9,
                X: 10
            };

            return (
                romanValues[
                    romanMatch[1]
                ] || 999
            );
        }

        const numericMatch =
            value.match(
                /^\d+/
            );

        if (
            numericMatch
        ) {
            return Number(
                numericMatch[0]
            );
        }

        return 2000;
    }


    /*
       -------------------------------------------------------
       GET REGISTER NUMBER

       Used only for continuity comparison.
       -------------------------------------------------------
    */

    function getRegisterNumericValue(
        student
    ) {

        const register =
            String(
                getRegisterNumber(
                    student
                ) || ""
            );

        const match =
            register.match(
                /(\d+)$/
            );

        if (
            match
        ) {
            return Number(
                match[1]
            );
        }

        return Number.MAX_SAFE_INTEGER;
    }


    /*
       -------------------------------------------------------
       COUNT THE COMPLETE ROOM

       VERY IMPORTANT:

       We count A + C + B here.

       Therefore the optimizer does NOT judge a room
       using only B students.
       -------------------------------------------------------
    */

    finalBenchAssignments.forEach(
        assignment => {

            const roomKey =
                String(
                    assignment.slot.roomNumber
                );

            if (
                !roomPaperCounts.has(
                    roomKey
                )
            ) {
                roomPaperCounts.set(
                    roomKey,
                    new Map()
                );
            }

            const roomCounts =
                roomPaperCounts.get(
                    roomKey
                );

            assignment.students.forEach(
                student => {

                    if (
                        !student
                    ) {
                        return;
                    }

                    const blockKey =
                        getBOptimizationKey(
                            student
                        );

                    roomCounts.set(
                        blockKey,
                        (
                            roomCounts.get(
                                blockKey
                            ) || 0
                        ) + 1
                    );

                    blockTotals.set(
                        blockKey,
                        (
                            blockTotals.get(
                                blockKey
                            ) || 0
                        ) + 1
                    );


                    /*
                       Store the register number
                       inside its room.
                    */

                    if (
                        !blockRoomRegisters.has(
                            blockKey
                        )
                    ) {
                        blockRoomRegisters.set(
                            blockKey,
                            new Map()
                        );
                    }

                    const blockRooms =
                        blockRoomRegisters.get(
                            blockKey
                        );

                    if (
                        !blockRooms.has(
                            roomKey
                        )
                    ) {
                        blockRooms.set(
                            roomKey,
                            []
                        );
                    }

                    blockRooms
                        .get(roomKey)
                        .push(
                            getRegisterNumericValue(
                                student
                            )
                        );
                }
            );
        }
    );


    let score = 0;


    /*
       =======================================================
       PRIORITY 1
       ROOM FRAGMENT PENALTY

       1 student  = VERY BAD
       2 students = BAD
       3+         = ACCEPTABLE

       A class/paper with only ONE student in the
       entire exam is unavoidable, so don't penalize it.
       =======================================================
    */

    roomPaperCounts.forEach(
        roomCounts => {

            roomCounts.forEach(
                (
                    count,
                    blockKey
                ) => {

                    const total =
                        blockTotals.get(
                            blockKey
                        ) || 0;

                    if (
                        total <= 1
                    ) {
                        return;
                    }


                    /*
                       STRICTLY avoid
                       one-student fragments.
                    */

                    if (
                        count === 1
                    ) {
                        score +=
                            100000;
                    }


                    /*
                       Strongly avoid
                       two-student fragments.
                    */

                    else if (
                        count === 2
                    ) {
                        score +=
                            1000;
                    }

                    /*
                       3+ is completely acceptable.
                    */
                }
            );
        }
    );


    /*
       =======================================================
       PRIORITY 2
       REGISTER-NUMBER CONTINUITY ACROSS ROOMS

       Example:

       GOOD:

       Room III  -> 001 002
       Room 7    -> 003 004
       Room 8    -> 005 006 007

       BAD:

       Room III  -> 001 002 017
       Room 7    -> 003 004 018

       The BAD arrangement receives a huge penalty because
       register 017 appears before 003.

       This is the exact problem we are fixing.
       =======================================================
    */

    blockRoomRegisters.forEach(
        (
            roomMap,
            blockKey
        ) => {

            const roomEntries =
                [
                    ...roomMap.entries()
                ]
                .map(
                    (
                        [
                            roomKey,
                            registers
                        ]
                    ) => {

                        const sortedRegisters =
                            [
                                ...registers
                            ]
                            .sort(
                                (
                                    a,
                                    b
                                ) =>
                                    a - b
                            );

                        return {
                            roomKey,
                            roomOrder:
                                getRoomOptimizationOrder(
                                    roomKey
                                ),
                            registers:
                                sortedRegisters
                        };
                    }
                )
                .sort(
                    (
                        a,
                        b
                    ) =>
                        a.roomOrder -
                        b.roomOrder
                );


            /*
               Compare each room with the next room.

               The highest register of the previous room
               should normally be smaller than the lowest
               register of the next room.
            */

            for (
                let i = 0;
                i <
                    roomEntries.length - 1;
                i++
            ) {

                const previousRoom =
                    roomEntries[i];

                const nextRoom =
                    roomEntries[
                        i + 1
                    ];

                if (
                    !previousRoom
                        .registers
                        .length ||
                    !nextRoom
                        .registers
                        .length
                ) {
                    continue;
                }


                const previousMax =
                    previousRoom
                        .registers[
                            previousRoom
                                .registers
                                .length - 1
                        ];

                const nextMin =
                    nextRoom
                        .registers[0];


                /*
                   PERFECT:

                   previousMax < nextMin
                */

                if (
                    previousMax <
                    nextMin
                ) {

                    /*
                       Small gap is okay only when
                       those registers are actually
                       present later.

                       No penalty here.
                    */

                    continue;
                }


                /*
                   BAD:

                   Previous room contains a later
                   register than the next room.

                   Example:

                   Room III -> 001 002 017
                   Room 7   -> 003 004 018

                   017 > 003

                   Give this a HUGE penalty.
                */

                const inversionSize =
                    (
                        previousMax -
                        nextMin +
                        1
                    );

                score +=
                    50000 +
                    (
                        inversionSize *
                        100
                    );
            }


            /*
               ------------------------------------------------
               ALSO CHECK REGISTER ORDER INSIDE EACH ROOM
               ------------------------------------------------

               This catches:

               001, 017, 003

               even if room-to-room order happens
               to look acceptable.
               ------------------------------------------------
            */

            roomEntries.forEach(
                roomEntry => {

                    const registers =
                        roomEntry.registers;

                    for (
                        let i = 0;
                        i <
                            registers.length - 1;
                        i++
                    ) {

                        if (
                            registers[i] >
                            registers[i + 1]
                        ) {

                            score +=
                                5000;
                        }
                    }
                }
            );
        }
    );


    /*
       =======================================================
       PRIORITY 3
       SAME CLASS/PAPER BLOCK CONTINUITY
       =======================================================

       Keep the same class/paper together where possible.

       This is a SMALL penalty compared with register
       inversion, so register continuity wins.
       =======================================================
    */

    const roomColumnGroups =
        new Map();

    assignments.forEach(
        assignment => {

            const roomKey =
                String(
                    assignment.slot.roomNumber
                );

            const column =
                String(
                    assignment.slot.column
                );

            const key =
                `${roomKey}||${column}`;

            if (
                !roomColumnGroups.has(
                    key
                )
            ) {
                roomColumnGroups.set(
                    key,
                    []
                );
            }

            roomColumnGroups
                .get(key)
                .push(
                    assignment
                );
        }
    );


    roomColumnGroups.forEach(
        assignmentsInColumn => {

            assignmentsInColumn.sort(
                (
                    a,
                    b
                ) =>
                    Number(
                        a.slot.bench
                    ) -
                    Number(
                        b.slot.bench
                    )
            );

            let previousBlock =
                null;

            assignmentsInColumn.forEach(
                assignment => {

                    const student =
                        assignment.students[1];

                    if (
                        !student
                    ) {
                        return;
                    }

                    const block =
                        getBOptimizationKey(
                            student
                        );

                    if (
                        previousBlock !== null &&
                        previousBlock !== block
                    ) {
                        score +=
                            25;
                    }

                    previousBlock =
                        block;
                }
            );
        }
    );


    /*
       =======================================================
       PRIORITY 4
       REGISTER ORDER INSIDE SAME PAPER/CLASS
       =======================================================

       Very small penalty.

       This means the optimizer will prefer:

       014
       015
       016
       017
       018

       over:

       017
       014
       018
       015
       =======================================================
    */

    roomColumnGroups.forEach(
        assignmentsInColumn => {

            for (
                let i = 0;
                i <
                    assignmentsInColumn.length - 1;
                i++
            ) {

                const first =
                    assignmentsInColumn[i]
                        .students[1];

                const second =
                    assignmentsInColumn[
                        i + 1
                    ].students[1];

                if (
                    !first ||
                    !second
                ) {
                    continue;
                }

                const firstBlock =
                    getBOptimizationKey(
                        first
                    );

                const secondBlock =
                    getBOptimizationKey(
                        second
                    );

                if (
                    firstBlock ===
                    secondBlock
                ) {

                    if (
                        compareRegisterNumbers(
                            first,
                            second
                        ) > 0
                    ) {

                        score +=
                            1;
                    }
                }
            }
        }
    );


    return score;
}

/* =========================================================
   FINAL SINGLETON ROOM FIX

   PERMANENT RULE:
   - Avoid a class/paper appearing only once in a room
   - Never hardcode a register number
   - A and C seats never move
   - Only B seats may be exchanged
   - Supplementary/additional students never move
   - Never create duplicate registers
   - Only keep a swap if it removes a singleton
========================================================= */

function getActualBIndex(assignment) {
    if (
        !assignment ||
        !Array.isArray(assignment.students)
    ) {
        return -1;
    }

    const seats =
        getSeatLabelsForCapacity(
            assignment.slot?.capacity
        );

    return seats.indexOf("B");
}


function getRoomKeyForAssignment(assignment) {
    return String(
        assignment?.slot?.roomNumber ||
        assignment?.slot?.room ||
        ""
    );
}


function getRoomBlockCounts(roomNumber) {

    const counts = new Map();

    finalBenchAssignments.forEach(
        assignment => {

            if (
                getRoomKeyForAssignment(
                    assignment
                ) !==
                String(roomNumber)
            ) {
                return;
            }

            if (
                !Array.isArray(
                    assignment.students
                )
            ) {
                return;
            }

            assignment.students.forEach(
                student => {

                    if (!student) {
                        return;
                    }

                    const key =
                        getBOptimizationKey(
                            student
                        );

                    counts.set(
                        key,
                        (
                            counts.get(key) ||
                            0
                        ) + 1
                    );
                }
            );
        }
    );

    return counts;
}


/*
   Count how many singleton blocks
   currently exist in the complete seating.
*/
function countSingletonBlocks() {

    let total = 0;

    const roomNumbers =
        new Set();

    finalBenchAssignments.forEach(
        assignment => {

            roomNumbers.add(
                getRoomKeyForAssignment(
                    assignment
                )
            );
        }
    );

    roomNumbers.forEach(
        roomNumber => {

            const counts =
                getRoomBlockCounts(
                    roomNumber
                );

            counts.forEach(
                count => {

                    if (
                        count === 1
                    ) {
                        total++;
                    }

                }
            );
        }
    );

    return total;
}


let singletonImproved =
    true;

/*
   ---------------------------------------------------------
   REGISTER CONTINUITY PROTECTION

   A singleton fix is NOT allowed to create ugly
   register-number jumps inside a room.

   Example:

       009
       010
       011
       025

   is strongly worse than:

       009
       010
       011

   The natural sequence must remain protected.
--------------------------------------------------------- */

function getRoomRegisterContinuityScore() {

    let score = 0;

    const roomBlocks =
        new Map();


    finalBenchAssignments.forEach(
        assignment => {

            const room =
                getRoomKeyForAssignment(
                    assignment
                );

            if (
                !roomBlocks.has(room)
            ) {
                roomBlocks.set(
                    room,
                    new Map()
                );
            }


            const blocks =
                roomBlocks.get(room);


            assignment.students.forEach(
                student => {

                    if (!student) {
                        return;
                    }


                    const block =
                        getBOptimizationKey(
                            student
                        );


                    if (
                        !blocks.has(block)
                    ) {
                        blocks.set(
                            block,
                            []
                        );
                    }


                    blocks
                        .get(block)
                        .push(
                            student
                        );
                }
            );
        }
    );


    roomBlocks.forEach(
        blocks => {

            blocks.forEach(
                studentsInBlock => {

                    if (
                        studentsInBlock.length <
                        2
                    ) {
                        return;
                    }


                    const numbers =
                        studentsInBlock
                            .map(
                                student =>
                                    Number(
                                        String(
                                            getRegisterNumber(
                                                student
                                            ) || ""
                                        ).match(
                                            /(\d+)$/
                                        )?.[1]
                                    )
                            )
                            .filter(
                                number =>
                                    Number.isFinite(
                                        number
                                    )
                            )
                            .sort(
                                (
                                    a,
                                    b
                                ) =>
                                    a - b
                            );


                    for (
                        let i = 1;
                        i < numbers.length;
                        i++
                    ) {

                        const gap =
                            numbers[i] -
                            numbers[i - 1];

                        /*
                           Consecutive registers:
                               001 → 002
                           gap = 1
                           penalty = 0

                           011 → 025
                           gap = 14
                           penalty = 13
                        */
                        if (
                            gap > 1
                        ) {
                            score +=
                                gap - 1;
                        }
                    }
                }
            );
        }
    );


    return score;
}

let singletonPass =
    0;

const MAX_SINGLETON_PASSES =
    10;


while (
    singletonImproved &&
    singletonPass <
        MAX_SINGLETON_PASSES
) {

    singletonImproved =
        false;

    singletonPass++;


    const beforeSingletonCount =
        countSingletonBlocks();


    let bestFirst =
        null;

    let bestSecond =
        null;

    let bestScore =
        beforeSingletonCount;

    let bestContinuityScore =
    getRoomRegisterContinuityScore();


    /*
       Try every possible B-seat exchange.
    */
    for (
        let i = 0;
        i <
            finalBenchAssignments.length;
        i++
    ) {

        const firstAssignment =
            finalBenchAssignments[i];

        const firstBIndex =
            getActualBIndex(
                firstAssignment
            );

        if (
            firstBIndex === -1
        ) {
            continue;
        }

        const firstB =
            firstAssignment.students[
                firstBIndex
            ];

        if (
            !firstB ||
            firstB.__additionalEntry
        ) {
            continue;
        }


        for (
            let j = i + 1;
            j <
                finalBenchAssignments.length;
            j++
        ) {

            const secondAssignment =
                finalBenchAssignments[j];

            const secondBIndex =
                getActualBIndex(
                    secondAssignment
                );

            if (
                secondBIndex === -1
            ) {
                continue;
            }

            const secondB =
                secondAssignment.students[
                    secondBIndex
                ];

            if (
                !secondB ||
                secondB.__additionalEntry
            ) {
                continue;
            }


            /*
               Same room does not help
               room-level singleton counts.
            */
            if (
                getRoomKeyForAssignment(
                    firstAssignment
                ) ===
                getRoomKeyForAssignment(
                    secondAssignment
                )
            ) {
                continue;
            }


            const firstA =
                firstAssignment.students[0];

            const secondA =
                secondAssignment.students[0];


            /*
               For 3-seat benches,
               C must also remain compatible.
            */
            const firstFixed =
                firstAssignment.students
                    .filter(
                        (
                            student,
                            index
                        ) =>
                            index !==
                                firstBIndex &&
                            student
                    );


            const secondFixed =
                secondAssignment.students
                    .filter(
                        (
                            student,
                            index
                        ) =>
                            index !==
                                secondBIndex &&
                            student
                    );


            /*
               SAFETY CHECK #1
            */
            if (
                !canShareBench(
                    firstFixed,
                    secondB
                )
            ) {
                continue;
            }


            /*
               SAFETY CHECK #2
            */
            if (
                !canShareBench(
                    secondFixed,
                    firstB
                )
            ) {
                continue;
            }


            /*
               Try the exchange.
            */
            firstAssignment.students[
                firstBIndex
            ] = secondB;

            secondAssignment.students[
                secondBIndex
            ] = firstB;

            const beforeContinuityScore =
    getRoomRegisterContinuityScore();


            const afterSingletonCount =
                countSingletonBlocks();

            const afterContinuityScore =
    getRoomRegisterContinuityScore();


            /*
               Undo immediately.
            */
            firstAssignment.students[
                firstBIndex
            ] = firstB;

            secondAssignment.students[
                secondBIndex
            ] = secondB;


            /*
   ---------------------------------------------------------
   ACCEPT ONLY IF:

   1. Singleton count improves
   2. Register continuity does NOT get worse

   This prevents things like:

       BAHR009
       BAHR010
       BAHR011
       BAHR025

   and:

       CCOR001
       CCOR064
       CCOR065
       CCOR066
       CCOR068
--------------------------------------------------------- */

if (
    afterSingletonCount <
        bestScore &&
    afterContinuityScore <=
        beforeContinuityScore
) {

    bestScore =
        afterSingletonCount;

    bestFirst =
        firstAssignment;

    bestSecond =
        secondAssignment;
}
        }
    }


    /*
       Apply the best singleton-removing swap.
    */
    if (
        bestFirst &&
        bestSecond
    ) {

        const firstBIndex =
            getActualBIndex(
                bestFirst
            );

        const secondBIndex =
            getActualBIndex(
                bestSecond
            );


        const tempB =
            bestFirst.students[
                firstBIndex
            ];


        bestFirst.students[
            firstBIndex
        ] =
            bestSecond.students[
                secondBIndex
            ];


        bestSecond.students[
            secondBIndex
        ] =
            tempB;


        singletonImproved =
            true;
    }
}


/*
   FINAL SINGLETON-FIX SAFETY CHECK
*/
finalBenchAssignments.forEach(
    assignment => {

        const bIndex =
            getActualBIndex(
                assignment
            );

        if (
            bIndex === -1
        ) {
            return;
        }

        const bStudent =
            assignment.students[
                bIndex
            ];

        if (!bStudent) {
            return;
        }


        const fixedStudents =
            assignment.students
                .filter(
                    (
                        student,
                        index
                    ) =>
                        index !==
                            bIndex &&
                        student
                );


        if (
            !canShareBench(
                fixedStudents,
                bStudent
            )
        ) {

            throw new Error(
                "Singleton optimization created an invalid bench."
            );
        }
    }
);

/* =========================================================
   CLEAN TEMPORARY PROPERTIES
========================================================= */

successfulBenchGroups.forEach(
    group => {

        delete group.__classCounts;

    }
);

/* =========================================================
   CREATE FINAL SEATING
========================================================= */

const generatedSeating =
    [];


finalBenchAssignments.forEach(
    assignment => {

        const slot =
            assignment.slot;


        /*
           Keep the students on the bench
           naturally ordered by register number.
        */

        const benchStudents =
    [...assignment.students];


        const seatsForBench =
            getSeatLabelsForCapacity(
                slot.capacity
            );


        benchStudents.forEach(
            (
                student,
                index
            ) => {

                const seat =
                    seatsForBench[
                        index
                    ];


                if (
                    !seat
                ) {

                    return;

                }


                generatedSeating.push({

                    registerNumber:
                        getRegisterNumber(
                            student
                        ),

                    name:
                        student.name ||
                        "",

                    department:
                        student.department ||
                        "",

                    semester:
                        student.semester ||
                        "",

                    roomId:
                        slot.roomId,

                    roomNumber:
                        slot.roomNumber,

                    bench:
                        slot.bench,

                    column:
                        slot.column,

                    seat

                });

            }
        );

    }
);

/* =========================================================
   FINAL VERIFICATION
========================================================= */

if (
    generatedSeating.length !==
    students.length
) {

    Swal.close();


    await showAlert(
        "Allocation Error",
        `Only ${generatedSeating.length} of ${students.length} students were allocated.`,
        "error"
    );


    seating = [];


    updateStatistics();

    renderSeatingTable();


    return;

}


/*
   Duplicate register check.
*/

const finalRegisters =
    generatedSeating.map(
        item =>
            item.registerNumber
    );


const finalUniqueRegisters =
    new Set(
        finalRegisters
    );


if (
    finalUniqueRegisters.size !==
    students.length
) {

    Swal.close();


    await showAlert(
        "Allocation Error",
        "Duplicate register numbers were detected.",
        "error"
    );


    seating = [];


    updateStatistics();

    renderSeatingTable();


    return;

}


/*
   Final physical seat check.
*/

const finalPhysicalKeys =
    generatedSeating.map(
        item =>
            `${item.roomId}|${item.column}|${item.bench}|${item.seat}`
    );


const finalUniquePhysicalKeys =
    new Set(
        finalPhysicalKeys
    );


if (
    finalUniquePhysicalKeys.size !==
    generatedSeating.length
) {

    Swal.close();


    await showAlert(
        "Allocation Error",
        "Duplicate physical seats were detected.",
        "error"
    );


    seating = [];


    updateStatistics();

    renderSeatingTable();


    return;

}


/*
   FINAL RULE CHECK.
*/

const finalBenchMap =
    new Map();


generatedSeating.forEach(
    item => {

        const key =
            `${item.roomId}|${item.column}|${item.bench}`;


        if (
            !finalBenchMap.has(key)
        ) {

            finalBenchMap.set(
                key,
                []
            );

        }


        finalBenchMap
            .get(key)
            .push(item);

    }
);


for (
    const benchStudents
    of finalBenchMap.values()
) {

    for (
        let i = 0;
        i < benchStudents.length;
        i++
    ) {

        for (
            let j = i + 1;
            j < benchStudents.length;
            j++
        ) {

            const originalStudentA =
                students.find(
                    student =>
                        getRegisterNumber(student) ===
                        getRegisterNumber(benchStudents[i])
                );

            const originalStudentB =
                students.find(
                    student =>
                        getRegisterNumber(student) ===
                        getRegisterNumber(benchStudents[j])
                );

            if (
            !originalStudentA ||
            !originalStudentB ||
            !canShareBench(
                [originalStudentA],
                originalStudentB
            )
        ) {


                Swal.close();


                await showAlert(
                    "Allocation Error",
                    "A final bench-rule conflict was detected. The arrangement was not accepted.",
                    "error"
                );


                seating = [];


                updateStatistics();

                renderSeatingTable();


                return;

            }

        }

    }

}


/* =========================================================
   SORT FINAL SEATING
========================================================= */

generatedSeating.sort(
    (
        a,
        b
    ) => {

        const roomCompare =
            String(
                a.roomNumber
            ).localeCompare(
                String(
                    b.roomNumber
                ),
                undefined,
                {
                    numeric: true
                }
            );


        if (
            roomCompare !== 0
        ) {

            return roomCompare;

        }


        if (
            a.column !==
            b.column
        ) {

            return a.column === "A"
                ? -1
                : 1;

        }


        if (
            a.bench !==
            b.bench
        ) {

            return (
                Number(a.bench) -
                Number(b.bench)
            );

        }


        const seatOrder = {

            A: 1,

            C: 2,

            B: 3

        };


        return (
            (
                seatOrder[a.seat] ||
                99
            ) -
            (
                seatOrder[b.seat] ||
                99
            )
        );

    }
);


/*
   SUCCESS.
*/

// Store the successfully validated allocation plan.
cachedAllocationPlan = [...generatedSeating];

// Display the proposed room allocations.
updateRoomAllocationPreview(generatedSeating);


// PREVIEW MODE — do not commit or save final seating.
if (previewOnly) {

    seating = previousSeating;

    updateGenerationProgress(
        100,
        "Allocation preview calculated!"
    );

    await wait(500);

    Swal.close();

    console.log(
        "✅ ALLOCATION PREVIEW CALCULATED",
        cachedAllocationPlan
    );

    return;

}


// NORMAL GENERATION MODE.
seating = generatedSeating;

await wait(500);

    /* --------------------------------------
       STEP 6
    -------------------------------------- */

    updateGenerationProgress(
        85,
        "Verifying student allocation..."
    );


    await wait(500);


    /* --------------------------------------
       VERIFY COUNT
    -------------------------------------- */

    const allocated =
        seating.length;


    const verificationPhysicalCapacity =
    allSeats.length;


    const remaining =
    verificationPhysicalCapacity -
    allocated;

    /* --------------------------------------
       VERIFY DUPLICATES
    -------------------------------------- */

    const registerNumbers =
        seating.map(
            item =>
                item.registerNumber
        );


    const uniqueRegisterNumbers =
        new Set(
            registerNumbers
        );


    if (
        uniqueRegisterNumbers.size !==
        seating.length
    ) {

        Swal.close();


        seating = [];


        updateStatistics();
        renderSeatingTable();
        saveGeneratedReportData();

        await showAlert(
            "Allocation Error",
            "Duplicate register numbers were detected. Seating generation was stopped.",
            "error"
        );

        return;

    }


    /* --------------------------------------
       VERIFY ALLOCATION COUNT
    -------------------------------------- */

    if (
        allocated !==
        students.length
    ) {

        Swal.close();


        seating = [];


        updateStatistics();

        renderSeatingTable();


        await showAlert(
            "Allocation Error",
            `Only ${allocated} of ${students.length} students were allocated.`,
            "error"
        );

        return;

    }


    /* --------------------------------------
       FINAL PROGRESS
    -------------------------------------- */

    updateGenerationProgress(
        100,
        "Seating arrangement completed!"
    );


    await wait(700);


    Swal.close();


    updateStatistics();

    renderSeatingTable();

/* --------------------------------------
   SAVE REPORT DATA
-------------------------------------- */

    saveGeneratedReportData();

// Save seating to MongoDB
    await saveSeatingToDatabase();

/* --------------------------------------
   SUCCESS POPUP
-------------------------------------- */

    const result =
        await Swal.fire({

            icon:
                "success",

            title:
                "Seating Generated Successfully",

            html: `

                <div
                    style="
                        font-size:16px;
                        line-height:1.8;
                    "
                >

                    <strong>
                        ${allocated}
                    </strong>

                    students allocated successfully.

                    <br>

                    <strong>
                        ${remaining}
                    </strong>

                    physical seats remaining.

                </div>

            `,

            confirmButtonText:
                "View Seating"

        });


    if (
        result.isConfirmed
    ) {

        document
            .querySelector(
                ".table-card"
            )
            ?.scrollIntoView({
                behavior:
                    "smooth"
            });

    }


    /* --------------------------------------
       DEBUG
    -------------------------------------- */

    console.log(
        "================================"
    );

    console.log(
        "✅ SEATING GENERATED"
    );

    console.log(
        "Students:",
        students.length
    );

    console.log(
    "Physical Seats:",
    verificationPhysicalCapacity
);

    console.log(
        "Allocated:",
        allocated
    );

    console.log(
        "Remaining:",
        remaining
    );

    console.log(
        "================================"
    );


    console.table(
        seating.slice(
            0,
            20
        )
    );

}


/* ==========================================
   RENDER SEATING TABLE
========================================== */

function renderSeatingTable() {

    const tableBody =
        document.getElementById(
            "seatingTable"
        );


    if (!tableBody) {

        console.error(
            "❌ #seatingTable not found."
        );

        return;

    }


    /* --------------------------------------
       EMPTY
    -------------------------------------- */

    if (!seating.length) {

        tableBody.innerHTML = `

            <tr>

                <td
                    colspan="9"
                    class="text-center"
                >

                    No Seating Generated

                </td>

            </tr>

        `;


        updateDepartmentFilter();

        updateVerificationSummary(
            0
        );

        return;

    }


    /* --------------------------------------
       FILTER DROPDOWN
    -------------------------------------- */

    updateDepartmentFilter();


    /* --------------------------------------
       SEARCH
    -------------------------------------- */

    const searchInput =
        document.getElementById(
            "seatingSearch"
        );


    const departmentSelect =
        document.getElementById(
            "departmentFilter"
        );


    const search =
        (
            searchInput?.value ||
            ""
        )
            .trim()
            .toLowerCase();


    const department =
        (
            departmentSelect?.value ||
            ""
        )
            .trim()
            .toUpperCase();


    /* --------------------------------------
       FILTER
    -------------------------------------- */

    const filtered =
        seating.filter(
            allocation => {

                const registerNumber =
                    String(
                        allocation.registerNumber ||
                        ""
                    )
                        .toLowerCase();


                const name =
                    String(
                        allocation.name ||
                        ""
                    )
                        .toLowerCase();


                const studentDepartment =
                    normalizeDepartment(
                        allocation.department
                    );


                const matchesSearch =
                    !search ||
                    registerNumber.includes(
                        search
                    ) ||
                    name.includes(
                        search
                    );


                const matchesDepartment =
                    !department ||
                    studentDepartment ===
                    department;


                return (
                    matchesSearch &&
                    matchesDepartment
                );

            }
        );


    /* --------------------------------------
       NO FILTER RESULT
    -------------------------------------- */

    if (!filtered.length) {

        tableBody.innerHTML = `

            <tr>

                <td
                    colspan="9"
                    class="text-center"
                >

                    No students found.

                </td>

            </tr>

        `;


        updateVerificationSummary(
            0
        );

        return;

    }


    /* --------------------------------------
       RENDER
    -------------------------------------- */

    tableBody.innerHTML = "";


    filtered.forEach(
        (
            allocation,
            index
        ) => {

            const row =
                document.createElement(
                    "tr"
                );


            row.innerHTML = `

                <td>
                    ${index + 1}
                </td>

                <td>
                    ${escapeHtml(
                        allocation.registerNumber
                    )}
                </td>

                <td>
                    ${escapeHtml(
                        allocation.name
                    )}
                </td>

                <td>
                    ${escapeHtml(
                        allocation.department
                    )}
                </td>

                <td>
                    ${escapeHtml(
                        allocation.semester
                    )}
                </td>

                <td>
                    ${escapeHtml(
                        allocation.roomNumber
                    )}
                </td>

                <td>
                    ${allocation.bench}
                </td>

                <td>
                    ${escapeHtml(
                        allocation.column
                    )}
                </td>

                <td>
                    <strong>
                        ${escapeHtml(
                            allocation.seat
                        )}
                    </strong>
                </td>

            `;


            tableBody.appendChild(
                row
            );

        }
    );


    /* --------------------------------------
       VERIFICATION
    -------------------------------------- */

    updateVerificationSummary(
        filtered.length
    );

}


/* ==========================================
   DEPARTMENT FILTER
========================================== */

function updateDepartmentFilter() {

    const select =
        document.getElementById(
            "departmentFilter"
        );


    if (!select) {

        return;

    }


    const currentValue =
        select.value;


    const departments =
        [
            ...new Set(
                seating
                    .map(
                        student =>
                            normalizeDepartment(
                                student.department
                            )
                    )
                    .filter(Boolean)
            )
        ]
            .sort();


    select.innerHTML = `

        <option value="">
            All Departments
        </option>

    `;


    departments.forEach(
        department => {

            const option =
                document.createElement(
                    "option"
                );


            option.value =
                department;


            option.textContent =
                department;


            select.appendChild(
                option
            );

        }
    );


    if (
        departments.includes(
            currentValue
        )
    ) {

        select.value =
            currentValue;

    }

}


/* ==========================================
   VERIFICATION SUMMARY
========================================== */

function updateVerificationSummary(
    filteredCount = seating.length
) {

    const verification =
        document.getElementById(
            "seatingVerification"
        );


    if (!verification) {

        return;

    }


    if (!seating.length) {

        verification.innerHTML = `

            <div
                class="alert alert-secondary mb-0"
            >

                <strong>
                    Seating not generated yet.
                </strong>

            </div>

        `;

        return;

    }


    const expected =
        students.length;


    const allocated =
        seating.length;


    const registerNumbers =
        seating.map(
            student =>
                getRegisterNumber(
                    student
                )
        );


    const uniqueRegisters =
        new Set(
            registerNumbers
        );


    const duplicates =
        registerNumbers.length -
        uniqueRegisters.size;


    const missingSeatData =
        seating.filter(
            student =>

                !student.roomNumber ||
                !student.bench ||
                !student.column ||
                !student.seat

        ).length;


    const allocationCorrect =
        allocated ===
        expected;


    const duplicateCorrect =
        duplicates === 0;


    const seatDataCorrect =
        missingSeatData === 0;


    const allCorrect =
        allocationCorrect &&
        duplicateCorrect &&
        seatDataCorrect;


    verification.innerHTML = `

        <div
            class="alert ${
                allCorrect
                    ? "alert-success"
                    : "alert-danger"
            } mb-0"
        >

            <div
                class="d-flex flex-wrap gap-4"
            >

                <div>

                    <strong>
                        Students:
                    </strong>

                    ${expected}

                </div>


                <div>

                    <strong>
                        Allocated:
                    </strong>

                    ${allocated}

                </div>


                <div>

                    <strong>
                        Showing:
                    </strong>

                    ${filteredCount}

                </div>


                <div>

                    <strong>
                        Unique:
                    </strong>

                    ${uniqueRegisters.size}

                </div>


                <div>

                    <strong>
                        Duplicate:
                    </strong>

                    ${duplicates}

                </div>


                <div>

                    <strong>
                        Missing Seat Data:
                    </strong>

                    ${missingSeatData}

                </div>

            </div>


            <hr>


            <strong>

                ${
                    allCorrect

                        ? "✅ Verification Passed — All students are allocated correctly."

                        : "⚠️ Verification requires attention."

                }

            </strong>

        </div>

    `;

}


/* ==========================================
   SEARCH + FILTER EVENTS
========================================== */

function setupSeatingFilters() {

    const searchInput =
        document.getElementById(
            "seatingSearch"
        );


    const departmentSelect =
        document.getElementById(
            "departmentFilter"
        );


    if (searchInput) {

        searchInput.addEventListener(
            "input",
            renderSeatingTable
        );

    }


    if (departmentSelect) {

        departmentSelect.addEventListener(
            "change",
            renderSeatingTable
        );

    }

}


/* ==========================================
   HTML ESCAPE
========================================== */

function escapeHtml(
    value
) {

    return String(
        value ?? ""
    )
        .replace(
            /&/g,
            "&amp;"
        )
        .replace(
            /</g,
            "&lt;"
        )
        .replace(
            />/g,
            "&gt;"
        )
        .replace(
            /"/g,
            "&quot;"
        )
        .replace(
            /'/g,
            "&#039;"
        );

}


/* ==========================================
   STATISTICS
========================================== */

function updateStatistics() {

    let capacity = 0;


    rooms.forEach(
        room => {

            capacity +=
                getRoomCapacity(
                    room
                );

        }
    );


    const studentCount =
        document.getElementById(
            "studentCount"
        );


    const roomCount =
        document.getElementById(
            "roomCount"
        );


    const capacityCount =
        document.getElementById(
            "capacityCount"
        );


    const allocatedCount =
        document.getElementById(
            "allocatedCount"
        );


    const remainingCount =
        document.getElementById(
            "remainingCount"
        );


    if (studentCount) {

        studentCount.textContent =
            students.length;

    }


    if (roomCount) {

        roomCount.textContent =
            rooms.length;

    }


    if (capacityCount) {

        capacityCount.textContent =
            capacity;

    }


    const confirmedStudentCount =
    getAllConfirmedRoomAllocations().length;

if (allocatedCount) {

    allocatedCount.textContent =
        confirmedStudentCount;

}

if (remainingCount) {

    remainingCount.textContent =
        Math.max(
            0,
            capacity - confirmedStudentCount
        );

}
}


/* ==========================================
   ADDITIONAL STATUS
========================================== */

function updateAdditionalStatus() {

    const status =
        document.getElementById(
            "rollStatus"
        );


    if (!status) return;


    if (!selectedExamId) {

        status.textContent =
            "No Additional Entries";

        return;

    }


    const additionalStudents =
        getAdditionalStudents(
            selectedExamId
        );


    if (
        additionalStudents.length >
        0
    ) {

        status.textContent =
            `${additionalStudents.length} Additional ${
                additionalStudents.length === 1
                    ? "Entry"
                    : "Entries"
            }`;

    }

    else {

        status.textContent =
            "No Additional Entries";

    }

}


/* ==========================================
   CLEAR SEATING
========================================== */

async function clearGeneratedSeating() {

    if (!seating.length) {

        await showAlert(
            "Nothing to Clear",
            "No seating arrangement has been generated yet.",
            "info"
        );

        return;

    }


    const result =
        await Swal.fire({

            title:
                "Clear Seating Arrangement?",

            text:
                "The generated seating arrangement will be cleared.",

            icon:
                "warning",

            showCancelButton:
                true,

            confirmButtonText:
                "Yes, Clear",

            cancelButtonText:
                "Cancel"

        });


    if (
        !result.isConfirmed
    ) {

        return;

    }


    seating = [];

    updateRoomAllocationPreview();

localStorage.removeItem(
    "smartseatGeneratedReport"
);

updateStatistics();

renderSeatingTable();


    await Swal.fire({

        icon:
            "success",

        title:
            "Seating Cleared",

        text:
            "The generated seating arrangement has been cleared."

    });

}


/* ==========================================
   MANUAL ENTRY
========================================== */

function openManualEntry() {

    if (!selectedExam) {

        showAlert(
            "Select Examination",
            "Please select an examination first.",
            "warning"
        );

        return;

    }


    const modalElement =
        document.getElementById(
            "manualModal"
        );


    if (!modalElement) {

        showAlert(
            "Manual Entry Unavailable",
            "The manual entry window could not be found.",
            "error"
        );

        return;

    }


    const modal =
        bootstrap.Modal.getOrCreateInstance(
            modalElement
        );


    modal.show();

}


/* ==========================================
   MANUAL ALLOCATION
========================================== */

async function allocateManualStudent() {

    const registerNumber =
        document.getElementById(
            "manualRegNo"
        )?.value
            .trim();


    const name =
        document.getElementById(
            "manualName"
        )?.value
            .trim();


    const semester =
        document.getElementById(
            "manualSemester"
        )?.value;


    if (!selectedExam) {

        showAlert(
            "Select Examination",
            "Please select an examination first.",
            "warning"
        );

        return;

    }


    if (
        !registerNumber ||
        !name ||
        !semester
    ) {

        showAlert(
            "Incomplete Details",
            "Please enter register number, student name and semester.",
            "warning"
        );

        return;

    }


    /* --------------------------------------
       DUPLICATE CHECK
    -------------------------------------- */

    const duplicate =
        seating.some(
            item =>
                getRegisterNumber(
                    item
                ) ===
                registerNumber
                    .toUpperCase()
        );


    if (duplicate) {

        showAlert(
            "Student Already Allocated",
            "This register number already has a seat.",
            "warning"
        );

        return;

    }


    /* --------------------------------------
       CREATE ALL PHYSICAL SEATS
    -------------------------------------- */

    const allSeats = [];


    rooms.forEach(
        room => {

            allSeats.push(
                ...createRoomSeats(
                    room
                )
            );

        }
    );


    /* --------------------------------------
       USED SEATS
    -------------------------------------- */

    const usedSeats =
        new Set(
            seating.map(
                item =>
                    `${item.roomId}|${item.column}|${item.bench}|${item.seat}`
            )
        );


    /* --------------------------------------
       FIRST FREE SEAT
    -------------------------------------- */

    const freeSeat =
        allSeats.find(
            seat =>
                !usedSeats.has(
                    `${seat.roomId}|${seat.column}|${seat.bench}|${seat.seat}`
                )
        );


    if (!freeSeat) {

        showAlert(
            "No Available Seat",
            "All physical seats are already occupied.",
            "error"
        );

        return;

    }


    /* --------------------------------------
       ADD STUDENT
    -------------------------------------- */

    seating.push({

        registerNumber:
            registerNumber.toUpperCase(),

        name,

        department:
            "Manual Entry",

        semester,

        roomId:
            freeSeat.roomId,

        roomNumber:
            freeSeat.roomNumber,

        bench:
            freeSeat.bench,

        column:
            freeSeat.column,

        seat:
            freeSeat.seat

    });


    updateStatistics();

    renderSeatingTable();

    saveGeneratedReportData();


    /* --------------------------------------
       CLOSE MODAL
    -------------------------------------- */

    const modalElement =
        document.getElementById(
            "manualModal"
        );


    if (modalElement) {

        bootstrap.Modal
            .getOrCreateInstance(
                modalElement
            )
            .hide();

    }


    /* --------------------------------------
       CLEAR FORM
    -------------------------------------- */

    const regInput =
        document.getElementById(
            "manualRegNo"
        );


    const nameInput =
        document.getElementById(
            "manualName"
        );


    const semesterInput =
        document.getElementById(
            "manualSemester"
        );


    if (regInput) {

        regInput.value = "";

    }


    if (nameInput) {

        nameInput.value = "";

    }


    if (semesterInput) {

        semesterInput.value = "";

    }


    showAlert(
        "Student Allocated",
        `${registerNumber} has been assigned a seat.`,
        "success"
    );

}


/* ==========================================
   PREVIEW
========================================== */

async function previewSeating() {

    if (!selectedExam) {

        await showAlert(
            "Select Examination",
            "Please select an examination first.",
            "warning"
        );

        return;

    }


    /*
       If seating doesn't exist,
       Preview generates it.
    */

    if (!seating.length) {

        await generateSeating();

        return;

    }


    renderSeatingTable();


    document
        .querySelector(
            ".table-card"
        )
        ?.scrollIntoView({
            behavior:
                "smooth"
        });


    await Swal.fire({

        icon:
            "info",

        title:
            "Seating Preview",

        text:
            `${seating.length} students are currently allocated.`,

        confirmButtonText:
            "View Seating"

    });


    document
        .querySelector(
            ".table-card"
        )
        ?.scrollIntoView({
            behavior:
                "smooth"
        });

}


/* ==========================================
   EXPORT EXCEL
========================================== */

function exportExcel() {

    if (!seating.length) {

        showAlert(
            "No Seating",
            "Generate seating before exporting Excel.",
            "warning"
        );

        return;

    }


    if (
        typeof XLSX === "undefined"
    ) {

        showAlert(
            "Excel Library Missing",
            "The Excel export library could not be loaded.",
            "error"
        );

        return;

    }


    const exportData =
        seating.map(
            (
                item,
                index
            ) => ({

                "SL.NO":
                    index + 1,

                "Register No":
                    item.registerNumber,

                "Name":
                    item.name,

                "Department":
                    item.department,

                "Semester":
                    item.semester,

                "Room":
                    item.roomNumber,

                "Bench":
                    item.bench,

                "Column":
                    item.column,

                "Seat":
                    item.seat

            })
        );


    const worksheet =
        XLSX.utils.json_to_sheet(
            exportData
        );


    const workbook =
        XLSX.utils.book_new();


    XLSX.utils.book_append_sheet(
        workbook,
        worksheet,
        "Seating"
    );


    const examName =
        selectedExam?.examName ||
        "SmartSeat";


    XLSX.writeFile(
        workbook,
        `${examName.replace(
            /[^a-z0-9]/gi,
            "_"
        )}_Seating.xlsx`
    );


    showAlert(
        "Excel Exported",
        "The seating arrangement has been exported successfully.",
        "success"
    );

}


/* ==========================================
   OFFICIAL PDF
========================================== */

function generateOfficialPDF() {

    if (!seating.length) {

        showAlert(
            "No Seating",
            "Generate seating before creating the PDF.",
            "warning"
        );

        return;

    }


    const examName =
        selectedExam?.examName ||
        "Examination";


    const examDate =
        selectedExam?.examDate
            ? new Date(
                selectedExam.examDate
            ).toLocaleDateString(
                "en-IN"
            )
            : "";


    const printWindow =
        window.open(
            "",
            "_blank"
        );


    if (!printWindow) {

        showAlert(
            "Popup Blocked",
            "Please allow popups to generate the PDF.",
            "warning"
        );

        return;

    }


    let rows = "";


    seating.forEach(
        (
            item,
            index
        ) => {

            rows += `

                <tr>

                    <td>
                        ${index + 1}
                    </td>

                    <td>
                        ${escapeHtml(
                            item.registerNumber
                        )}
                    </td>

                    <td>
                        ${escapeHtml(
                            item.name
                        )}
                    </td>

                    <td>
                        ${escapeHtml(
                            item.department
                        )}
                    </td>

                    <td>
                        ${item.semester}
                    </td>

                    <td>
                        ${escapeHtml(
                            item.roomNumber
                        )}
                    </td>

                    <td>
                        ${item.bench}
                    </td>

                    <td>
                        ${item.column}
                    </td>

                    <td>
                        ${item.seat}
                    </td>

                </tr>

            `;

        }
    );


    printWindow.document.write(`

        <!DOCTYPE html>

        <html>

        <head>

            <title>
    ${escapeHtml(
        examName
    )}
    - Seating Arrangement
</title>

<style>

.print-btn {
    display: inline-block;
    padding: 10px 18px;
    margin-bottom: 20px;
    border: none;
    border-radius: 6px;
    background: #333;
    color: white;
    font-size: 14px;
    cursor: pointer;
}

@media print {

    .print-btn {
        display: none !important;
    }

}

body {
    font-family: Arial, sans-serif;
    margin: 30px;
}

h1,
h2,
p {
    text-align: center;
}

table {
    width: 100%;
    border-collapse: collapse;
}

th,
td {
    border: 1px solid #333;
    padding: 7px;
    text-align: center;
}

th {
    background: #eee;
}

</style>

        </head>


        <body>
        <button onclick="window.print()" class="print-btn">
    🖨️ Print / Save as PDF
</button>

            <h1>
                SMARTSEAT
            </h1>


            <h2>
                ${escapeHtml(
                    examName
                )}
            </h2>


            <p>
                ${
                    examDate
                        ? "Date: " +
                          escapeHtml(
                              examDate
                          )
                        : ""
                }
            </p>


            <table>

                <thead>

                    <tr>

                        <th>SL.NO</th>

                        <th>Register No</th>

                        <th>Name</th>

                        <th>Department</th>

                        <th>Semester</th>

                        <th>Room</th>

                        <th>Bench</th>

                        <th>Column</th>

                        <th>Seat</th>

                    </tr>

                </thead>


                <tbody>

                    ${rows}

                </tbody>

            </table>


            <br>


            <button
                onclick="
                    window.print()
                "
            >

                Print / Save as PDF

            </button>


        </body>

        </html>

    `);


    printWindow.document.close();

}

/* ==========================================
   SAVE GENERATED REPORT DATA
========================================== */

function saveGeneratedReportData() {

    try {

        const reportData = {

            examId:
                selectedExam?._id || "",

            exam:
                selectedExam || null,

            seating:
                Array.isArray(seating)
                    ? seating
                    : [],

            generatedAt:
                new Date().toISOString()

        };


        localStorage.setItem(
            "smartseatGeneratedReport",
            JSON.stringify(reportData)
        );


        console.log(
            "✅ Generated seating saved for Reports:",
            reportData.seating.length,
            "students"
        );


    }
    catch (error) {

        console.error(
            "❌ Failed to save report data:",
            error
        );

    }

}
/* ==========================================
   BUTTON EVENTS
========================================== */

function setupButtonEvents() {

    /* --------------------------------------
       GENERATE
    -------------------------------------- */

    const generateBtn =
        document.getElementById(
            "generateBtn"
        );


    if (generateBtn) {

        generateBtn.addEventListener(
            "click",
            generateSeating
        );

    }

    // --------------------------------------
// SUGGESTED ALLOCATION
// --------------------------------------

const generateSuggestedBtn =
    document.getElementById(
        "generateSuggestedBtn"
    );

if (generateSuggestedBtn) {

    generateSuggestedBtn.addEventListener(
        "click",
        generateSuggestedAllocation
    );

}


    /* --------------------------------------
       PREVIEW
    -------------------------------------- */

    const previewBtn =
        document.getElementById(
            "previewBtn"
        );


    if (previewBtn) {

        previewBtn.addEventListener(
            "click",
            previewSeating
        );

    }


    /* --------------------------------------
       CLEAR
    -------------------------------------- */

    const clearBtn =
        document.getElementById(
            "clearBtn"
        );


    if (clearBtn) {

        clearBtn.addEventListener(
            "click",
            clearGeneratedSeating
        );

    }


    /* --------------------------------------
       MANUAL ENTRY
    -------------------------------------- */

    const manualBtn =
        document.getElementById(
            "manualBtn"
        );


    if (manualBtn) {

        manualBtn.addEventListener(
            "click",
            openManualEntry
        );

    }


    /* --------------------------------------
       MANUAL ALLOCATE
    -------------------------------------- */

    const allocateBtn =
        document.getElementById(
            "allocateBtn"
        );


    if (allocateBtn) {

        allocateBtn.addEventListener(
            "click",
            allocateManualStudent
        );

    }


    /* --------------------------------------
       PDF
    -------------------------------------- */

    const pdfBtn =
        document.getElementById(
            "pdfBtn"
        );


    if (pdfBtn) {

        pdfBtn.addEventListener(
            "click",
            generateOfficialPDF
        );

    }


    /* --------------------------------------
       EXCEL
    -------------------------------------- */

    const excelBtn =
        document.getElementById(
            "excelBtn"
        );


    if (excelBtn) {

        excelBtn.addEventListener(
            "click",
            exportExcel
        );

    }

}


/* ==========================================
   PAGE INITIALIZATION
========================================== */

document.addEventListener(
    "DOMContentLoaded",
    async () => {

        console.log(
            "📋 Initializing Seating Generator..."
        );


        /* --------------------------------------
           GET EXAM SELECT
        -------------------------------------- */

        examSelect =
            document.getElementById(
                "examSelect"
            );


        if (!examSelect) {

            console.error(
                "❌ #examSelect not found."
            );

            return;

        }


        /* --------------------------------------
           LOAD DATA
        -------------------------------------- */

        await loadExams();

        await loadRooms();

        renderRoomCohortConfiguration();

        await loadMasterStudents();


        /* --------------------------------------
           EXAM CHANGE
        -------------------------------------- */

        examSelect.addEventListener(
            "change",
            updateSelectedExam
        );


        /* --------------------------------------
           BUTTONS
        -------------------------------------- */

        setupButtonEvents();


        /* --------------------------------------
           SEARCH + DEPARTMENT FILTER
        -------------------------------------- */

        setupSeatingFilters();


        /* --------------------------------------
           INITIAL UI
        -------------------------------------- */

        updateStatistics();

        updateAdditionalStatus();

        renderSeatingTable();


        console.log(
            "================================"
        );

        console.log(
            "✅ Seating Generator Ready"
        );

        console.log(
            "Master Students:",
            masterStudents.length
        );

        console.log(
            "Rooms:",
            rooms.length
        );

        console.log(
            "Examinations:",
            exams.length
        );

        console.log(
            "================================"
        );

    }
);