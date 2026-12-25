
"use strict";

// ==========================================
// 1. DOM ELEMENTS
// ==========================================

const attemptForm = document.getElementById("attemptForm");
const saveStatus = document.getElementById("saveStatus");
const submitExamBtn = document.getElementById("submitExamBtn");

const examTimer = document.getElementById("examTimer");
const timerDisplay = document.getElementById("timer");

const csrfToken = document
    .querySelector('meta[name="csrf-token"]')
    ?.getAttribute("content");

const questionCards = Array.from(
    document.querySelectorAll(".question-card")
);

const questionButtons = Array.from(
    document.querySelectorAll(".question-number")
);

const previousQuestionBtn = document.getElementById("previousQuestionBtn");
const nextQuestionBtn = document.getElementById("nextQuestionBtn");

const questionCounter = document.getElementById("questionCounter");
const answeredCount = document.getElementById("answeredCount");
const unansweredCount = document.getElementById("unansweredCount");

// ==========================================
// 2. EXAM STATE
// ==========================================

let timerInterval = null;
let isSubmitting = false;
let currentQuestionIndex = 0;

const visitedQuestions = new Set();

let saveQueue = Promise.resolve();

// ==========================================
// 3. HELPER: READ SERVER RESPONSE
// ==========================================

async function readResponse(response) {
    const contentType = response.headers.get("content-type");

    if (contentType && contentType.includes("application/json")) {
        return await response.json();
    }

    throw new Error(
        "Unexpected server response. Please refresh the page."
    );
}

// ==========================================
// 4. CHECK ANSWER STATUS
// ==========================================

function isQuestionAnswered(index) {
    const card = questionCards[index];

    if (!card) {
        return false;
    }

    return Boolean(
        card.querySelector('input[type="radio"]:checked')
    );
}

// ==========================================
// 5. HIGHLIGHT SELECTED OPTIONS
// ==========================================

function updateSelectedOptionHighlights() {

    questionCards.forEach(card => {

        const options = card.querySelectorAll(".exam-option");

        options.forEach(label => {

            const radio = label.querySelector(
                'input[type="radio"]'
            );

            if (!radio) {
                return;
            }

            label.classList.toggle(
                "selected",
                radio.checked
            );

        });

    });

}

// ==========================================
// 6. UPDATE QUESTION PALETTE
// ==========================================

function updateQuestionPalette() {

    let totalAnswered = 0;

    questionButtons.forEach((button, index) => {

        const answered = isQuestionAnswered(index);
        const visited = visitedQuestions.has(index);

        button.classList.remove(
            "current",
            "answered",
            "visited",
            "not-visited"
        );

        if (answered) {
            totalAnswered++;
        }

        // Current question
        if (index === currentQuestionIndex) {

            button.classList.add("current");

            button.setAttribute("aria-current", "step");

        }

        // Answered question
        else if (answered) {

            button.classList.add("answered");

            button.setAttribute("aria-current", "false");

        }

        // Visited but unanswered
        else if (visited) {

            button.classList.add("visited");

            button.setAttribute("aria-current", "false");

        }

        // Not visited
        else {

            button.classList.add("not-visited");

            button.setAttribute("aria-current", "false");

        }

    });

    // Update answered count
    if (answeredCount) {

        answeredCount.textContent = totalAnswered;

    }

    // Update unanswered count
    if (unansweredCount) {

        unansweredCount.textContent =
            questionCards.length - totalAnswered;

    }

}

// ==========================================
// 7. SHOW QUESTION
// ==========================================

function showQuestion(index) {

    if (
        index < 0 ||
        index >= questionCards.length ||
        isSubmitting
    ) {
        return;
    }

    currentQuestionIndex = index;

    // Hide all other questions
    questionCards.forEach((card, cardIndex) => {

        card.style.display =
            cardIndex === index ? "block" : "none";

    });

    // Mark question as visited
    visitedQuestions.add(index);

    // Update question counter
    if (questionCounter) {

        questionCounter.textContent =
            `Question ${index + 1} of ${questionCards.length}`;

    }

    // Previous button
    if (previousQuestionBtn) {

        previousQuestionBtn.disabled = index === 0;

    }

    // Next button
    if (nextQuestionBtn) {

        nextQuestionBtn.disabled =
            index === questionCards.length - 1;

    }

    updateSelectedOptionHighlights();

    updateQuestionPalette();

}

// ==========================================
// 8. PREVIOUS QUESTION
// ==========================================

if (previousQuestionBtn) {

    previousQuestionBtn.addEventListener("click", () => {

        showQuestion(currentQuestionIndex - 1);

    });

}

// ==========================================
// 9. NEXT QUESTION
// ==========================================

if (nextQuestionBtn) {

    nextQuestionBtn.addEventListener("click", () => {

        showQuestion(currentQuestionIndex + 1);

    });

}

// ==========================================
// 10. DIRECT QUESTION NAVIGATION
// ==========================================

questionButtons.forEach(button => {

    button.addEventListener("click", () => {

        const targetIndex = Number(
            button.dataset.targetIndex
        );

        if (Number.isInteger(targetIndex)) {

            showQuestion(targetIndex);

        }

    });

});

// ==========================================
// 11. AUTOMATIC ANSWER SAVING
// ==========================================

if (attemptForm) {

    const attemptId = attemptForm.dataset.attemptId;

    attemptForm.addEventListener("change", event => {

        if (!event.target.matches('input[type="radio"]')) {
            return;
        }

        if (isSubmitting) {
            return;
        }

        const radio = event.target;

        const questionId = radio.dataset.questionId;

        const selectedAnswer = Number(radio.value);

        if (
            !questionId ||
            !Number.isInteger(selectedAnswer) ||
            selectedAnswer < 0 ||
            selectedAnswer > 3
        ) {
            return;
        }

        // Update UI immediately
        updateSelectedOptionHighlights();

        updateQuestionPalette();

        if (saveStatus) {

            saveStatus.textContent = "Saving answer...";

        }

        // Queue answer requests
        saveQueue = saveQueue.then(async () => {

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

                if (saveStatus) {

                    saveStatus.textContent =
                        "✓ Answer saved successfully";

                }

            } catch (error) {

                console.error("Answer Save Error:", error);

                if (saveStatus) {

                    saveStatus.textContent =
                        "Unable to save answer: " + error.message;

                }

            }

        });

    });

// ==========================================
// 12. SUBMIT EXAMINATION
// ==========================================

    async function submitAttempt() {

        if (!attemptForm || isSubmitting) {
            return;
        }

        isSubmitting = true;

        // Disable submit button
        if (submitExamBtn) {

            submitExamBtn.disabled = true;

            submitExamBtn.textContent = "Submitting...";

        }

        // Disable navigation
        if (previousQuestionBtn) {
            previousQuestionBtn.disabled = true;
        }

        if (nextQuestionBtn) {
            nextQuestionBtn.disabled = true;
        }

        // Disable question palette
        questionButtons.forEach(button => {

            button.disabled = true;

        });

        // Disable answer options
        attemptForm
            .querySelectorAll('input[type="radio"]')
            .forEach(input => {

                input.disabled = true;

            });

        // Stop countdown
        if (timerInterval) {

            clearInterval(timerInterval);

            timerInterval = null;

        }

        try {

            // Wait for pending answer saves
            await saveQueue;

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

            // Submission successful
            // Marks and result details are not shown to students.
            if (saveStatus) {

                saveStatus.textContent =
                    "✓ Examination submitted successfully. Your responses have been recorded.";

            }

            if (submitExamBtn) {

                submitExamBtn.textContent = "Submitted";

            }

        } catch (error) {

            console.error("Submission Error:", error);

            if (saveStatus) {

                saveStatus.textContent =
                    "Submission failed: " + error.message;

            }

            isSubmitting = false;

            // Re-enable answer options
            attemptForm
                .querySelectorAll('input[type="radio"]')
                .forEach(input => {

                    input.disabled = false;

                });

            // Re-enable question palette
            questionButtons.forEach(button => {

                button.disabled = false;

            });

            // Re-enable submit button
            if (submitExamBtn) {

                submitExamBtn.disabled = false;

                submitExamBtn.textContent = "Submit Examination";

            }

            // Restore current question and navigation
            showQuestion(currentQuestionIndex);

            // Restart timer only if time remains
            if (examTimer && timerDisplay) {

                const expiryTime = new Date(
                    examTimer.dataset.expiresAt
                ).getTime();

                if (expiryTime > Date.now()) {

                    startTimer();

                } else {

                    timerDisplay.textContent = "00:00";

                }

            }

        }

    }

// ==========================================
// 13. MANUAL SUBMISSION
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
// 14. COUNTDOWN TIMER
// ==========================================

    function startTimer() {

        if (
            !examTimer ||
            !timerDisplay ||
            isSubmitting
        ) {
            return;
        }

        // Prevent duplicate intervals
        if (timerInterval) {

            clearInterval(timerInterval);

            timerInterval = null;

        }

        const expiresAt = new Date(
            examTimer.dataset.expiresAt
        ).getTime();

        function updateTimer() {

            const remaining = expiresAt - Date.now();

            if (remaining <= 0) {

                timerDisplay.textContent = "00:00";

                if (timerInterval) {

                    clearInterval(timerInterval);

                    timerInterval = null;

                }

                // Automatically submit examination
                submitAttempt();

                return;
            }

            const totalSeconds = Math.floor(
                remaining / 1000
            );

            const minutes = Math.floor(
                totalSeconds / 60
            );

            const seconds = totalSeconds % 60;

            timerDisplay.textContent =
                `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;

        }

        updateTimer();

        if (!isSubmitting) {

            timerInterval = setInterval(
                updateTimer,
                1000
            );

        }

    }

// ==========================================
// 15. INITIALIZE EXAM
// ==========================================

    if (questionCards.length > 0) {

        showQuestion(0);

    }

    // Initialize selected option highlights
    updateSelectedOptionHighlights();

    // Initialize answer counts and palette
    updateQuestionPalette();

    // Start countdown
    startTimer();

}
