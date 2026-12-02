
const attemptForm = document.getElementById("attemptForm");
const saveStatus = document.getElementById("saveStatus");
const submitExamBtn = document.getElementById("submitExamBtn");

const examTimer = document.getElementById("examTimer");
const timerDisplay = document.getElementById("timer");

let timerInterval = null;
let isSubmitting = false;


// ==========================================
// 1. SAVE ANSWERS AUTOMATICALLY
// ==========================================

if (attemptForm) {

    const attemptId = attemptForm.dataset.attemptId;

    attemptForm.addEventListener("change", async (event) => {

        if (!event.target.matches('input[type="radio"]')) {
            return;
        }

        const radio = event.target;

        const questionId = radio.dataset.questionId;
        const selectedAnswer = Number(radio.value);

        saveStatus.textContent = "Saving answer...";

        try {

            const response = await fetch(
                `/student/attempts/${attemptId}/answer`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        questionId,
                        selectedAnswer
                    })
                }
            );

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message);
            }

            saveStatus.textContent = "✓ Answer saved successfully";

        } catch (error) {

            console.error("Answer Save Error:", error);

            saveStatus.textContent =
                "Unable to save answer: " + error.message;
        }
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

    if (submitExamBtn) {
        submitExamBtn.disabled = true;
        submitExamBtn.textContent = "Submitting...";
    }

    if (timerInterval) {
        clearInterval(timerInterval);
    }

    try {

        const attemptId = attemptForm.dataset.attemptId;

        const response = await fetch(
            `/student/attempts/${attemptId}/submit`,
            {
                method: "POST"
            }
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message);
        }

        // Disable all questions
        attemptForm.querySelectorAll("input").forEach(input => {
            input.disabled = true;
        });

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
