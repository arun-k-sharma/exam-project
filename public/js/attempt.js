
const attemptForm = document.getElementById("attemptForm");
const saveStatus = document.getElementById("saveStatus");
const submitExamBtn = document.getElementById("submitExamBtn");

const examTimer = document.getElementById("examTimer");
const timerDisplay = document.getElementById("timer");

const csrfToken = document.querySelector(
    'meta[name="csrf-token"]'
)?.getAttribute("content");

let timerInterval = null;
let isSubmitting = false;

// Track pending answer requests
const pendingSaveRequests = new Set();

// Queue saves so rapid answer changes are processed in order
let saveQueue = Promise.resolve();


// ==========================================
// HELPER: READ SERVER RESPONSE
// ==========================================

async function readResponse(response) {
    const contentType = response.headers.get("content-type");

    if (contentType && contentType.includes("application/json")) {
        return await response.json();
    }

    throw new Error("Unexpected server response. Please refresh the page.");
}


// ==========================================
// 1. SAVE ANSWERS AUTOMATICALLY
// ==========================================

if (attemptForm) {

    const attemptId = attemptForm.dataset.attemptId;

    attemptForm.addEventListener("change", (event) => {

        if (!event.target.matches('input[type="radio"]')) {
            return;
        }

        if (isSubmitting) {
            return;
        }

        const radio = event.target;

        const questionId = radio.dataset.questionId;
        const selectedAnswer = Number(radio.value);

        if (!questionId || !Number.isInteger(selectedAnswer)) {
            return;
        }

        saveStatus.textContent = "Saving answer...";

        const saveRequest = saveQueue.then(async () => {

            if (isSubmitting) {
                return;
            }

            try {

                const response = await fetch(
                    `/student/attempts/${attemptId}/answer`,
                    {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json",
                            "X-CSRF-Token": csrfToken
                        },
                        body: JSON.stringify({
                            questionId,
                            selectedAnswer
                        })
                    }
                );

                const result = await readResponse(response);

                if (!response.ok) {
                    throw new Error(
                        result.message || "Unable to save answer."
                    );
                }

                saveStatus.textContent =
                    "✓ Answer saved successfully";

            } catch (error) {

                console.error("Answer Save Error:", error);

                saveStatus.textContent =
                    "Unable to save answer: " + error.message;
            }
        });

        saveQueue = saveRequest;

        pendingSaveRequests.add(saveRequest);

        saveRequest.finally(() => {
            pendingSaveRequests.delete(saveRequest);
        });
    });
}


// ==========================================
// 2. SUBMIT EXAMINATION
// ==========================================

async function submitAttempt() {

    if (!attemptForm || isSubmitting) {
        return;
    }

    isSubmitting = true;

    // Disable submission button
    if (submitExamBtn) {
        submitExamBtn.disabled = true;
        submitExamBtn.textContent = "Submitting...";
    }

    // Prevent further answer changes
    attemptForm.querySelectorAll('input[type="radio"]').forEach(input => {
        input.disabled = true;
    });

    // Stop countdown
    if (timerInterval) {
        clearInterval(timerInterval);
    }

    try {

        // Wait for all pending answer saves
        await Promise.allSettled(
            Array.from(pendingSaveRequests)
        );

        const attemptId = attemptForm.dataset.attemptId;

        const response = await fetch(
            `/student/attempts/${attemptId}/submit`,
            {
                method: "POST",
                headers: {
                    "X-CSRF-Token": csrfToken
                }
            }
        );

        const result = await readResponse(response);

        if (!response.ok) {
            throw new Error(
                result.message || "Unable to submit examination."
            );
        }

        // Examination successfully submitted
        saveStatus.textContent =
            `✓ Examination submitted! Score: ${result.score}/${result.totalMarks}`;

        if (submitExamBtn) {
            submitExamBtn.textContent = "Submitted";
        }

        alert(
            `Examination submitted successfully!\nYour score: ${result.score}/${result.totalMarks}`
        );

    } catch (error) {

        console.error("Submission Error:", error);

        saveStatus.textContent =
            "Submission failed: " + error.message;

        isSubmitting = false;

        // Re-enable questions so the student can retry
        attemptForm.querySelectorAll('input[type="radio"]').forEach(input => {
            input.disabled = false;
        });

        if (submitExamBtn) {
            submitExamBtn.disabled = false;
            submitExamBtn.textContent = "Submit Examination";
        }
    }
}


// ==========================================
// 3. MANUAL SUBMISSION
// ==========================================

if (submitExamBtn) {

    submitExamBtn.addEventListener("click", () => {

        if (isSubmitting) {
            return;
        }

        const confirmed = confirm(
            "Are you sure you want to submit your examination?"
        );

        if (confirmed) {
            submitAttempt();
        }
    });
}


// ==========================================
// 4. COUNTDOWN TIMER
// ==========================================

if (examTimer && timerDisplay) {

    const expiresAt = new Date(
        examTimer.dataset.expiresAt
    ).getTime();

    function updateTimer() {

        const remaining = expiresAt - Date.now();

        if (remaining <= 0) {

            timerDisplay.textContent = "00:00";

            clearInterval(timerInterval);

            // Automatically submit examination
            submitAttempt();

            return;
        }

        const totalSeconds = Math.floor(remaining / 1000);

        const minutes = Math.floor(totalSeconds / 60);
        const seconds = totalSeconds % 60;

        timerDisplay.textContent =
            `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
    }

    updateTimer();

    timerInterval = setInterval(updateTimer, 1000);
}
