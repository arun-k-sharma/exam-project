
const addQuestionBtn = document.getElementById("addQuestionBtn");
const questionsContainer = document.getElementById("questionsContainer");
const questionTemplate = document.getElementById("questionTemplate");

if (addQuestionBtn && questionsContainer && questionTemplate) {

    addQuestionBtn.addEventListener("click", () => {

        const index = questionsContainer.children.length;

        const clone = questionTemplate.content.cloneNode(true);

        const card = clone.querySelector(".question-card");

        card.querySelector(".question-number").textContent =
            `Question ${index + 1}`;

        card.querySelector(".question-text").name =
            `questions[${index}][questionText]`;

        card.querySelectorAll(".option-input").forEach((option, i) => {
            option.name = `questions[${index}][options][${i}]`;
        });

        card.querySelector(".correct-answer").name =
            `questions[${index}][correctAnswer]`;

        card.querySelector(".question-marks").name =
            `questions[${index}][marks]`;

        questionsContainer.appendChild(clone);
    });

    // Remove question
    questionsContainer.addEventListener("click", (event) => {

        if (event.target.classList.contains("remove-question")) {

            event.target.closest(".question-card").remove();

            updateQuestionNumbers();
        }
    });

    // Update question numbers and input names
    function updateQuestionNumbers() {

        const cards = questionsContainer.querySelectorAll(".question-card");

        cards.forEach((card, index) => {

            card.querySelector(".question-number").textContent =
                `Question ${index + 1}`;

            card.querySelector(".question-text").name =
                `questions[${index}][questionText]`;

            card.querySelectorAll(".option-input").forEach((option, i) => {
                option.name = `questions[${index}][options][${i}]`;
            });

            card.querySelector(".correct-answer").name =
                `questions[${index}][correctAnswer]`;

            card.querySelector(".question-marks").name =
                `questions[${index}][marks]`;
        });
    }

    // Add first question automatically
    addQuestionBtn.click();

} else {
    console.error("Exam form elements not found. Check your HTML IDs.");
}
