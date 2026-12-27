const fs = require("fs");
const { parseMcqText } = require("./utils/questionParser");

const text = fs.readFileSync("./DCA-output.txt", "utf8");

const result = parseMcqText(text);

console.log("\n========== POPPLER PARSER TEST ==========\n");

console.log("Result keys:", Object.keys(result));
console.log("Total parsed questions:", result.questions?.length);

console.log("\nFirst question:");
console.dir(result.questions?.[0], { depth: null });

console.log("\nLast question:");
console.dir(result.questions?.at(-1), { depth: null });

console.log("\n=========================================\n");








const invalidQuestions = result.questions.filter(q =>
    !q.questionText ||
    q.options.length !== 4 ||
    q.options.some(option => !option.trim()) ||
    !Number.isInteger(q.correctAnswer) ||
    q.correctAnswer < 0 ||
    q.correctAnswer > 3
);

console.log("\n========== VALIDATION REPORT ==========");
console.log("Total:", result.totalQuestions);
console.log("Valid:", result.validQuestions);
console.log("Needs Review:", result.needsReview);
console.log("Invalid:", invalidQuestions.length);

if (invalidQuestions.length) {
    console.log("\nInvalid questions:");
    console.dir(invalidQuestions, { depth: null });
}