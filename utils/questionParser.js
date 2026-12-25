
function parseMcqText(rawText) {

    // 1. Normalize PDF text
    const lines = String(rawText || "")
        .replace(/\r\n?/g, "\n")
        .replace(/\f/g, "\n")
        .replace(/\u00A0/g, " ")
        .split("\n")
        .map(line => line.replace(/\s+/g, " ").trim())
        .filter(Boolean);

    // 2. Detect answer-key section
    const answerKeyHeadingRegex =
        /^(?:answer\s*key|key\s*answers|answers\s*key|correct\s*answers|answer\s*sheet)\s*[:\-]?\s*$/i;

    const answerKeyIndex = lines.findIndex(line =>
        answerKeyHeadingRegex.test(line)
    );

    const answerKeyDetected = answerKeyIndex !== -1;

    const questionLines = answerKeyDetected
        ? lines.slice(0, answerKeyIndex)
        : lines;

    const answerKeyLines = answerKeyDetected
        ? lines.slice(answerKeyIndex + 1)
        : [];

    // 3. Question numbering
    const questionStartRegex =
        /^(?:(?:Q(?:uestion)?\.?\s*)(?:No\.?\s*)?)?\(?(\d{1,3})\)?\s*[.):]\s*(.*)$/i;

    // 4. Option markers
    const optionMarkerRegex =
        /(?:^|\s)(?:Option\s*)?(?:\(([A-D])\)|([A-D])\s*[.):])\s*/gi;

    // 5. Inline answers
    const answerRegex =
        /\b(?:correct\s*answer|answer|ans)\s*(?:is\s*)?[:.)-]?\s*\(?([A-D])\)?\b/i;

    // 6. Parse answer key
    function parseAnswerKey(keyLines) {

        const answerMap = new Map();

        const entryRegex =
            /(?:^|[,;\s])(?:\(\s*(\d{1,3})\s*\)|(\d{1,3}))\s*(?:[-.):]\s*|\s+)\(?([A-D])\)?(?=$|[,;\s])/gi;

        for (const line of keyLines) {

            const matches = [...line.matchAll(entryRegex)];

            for (const match of matches) {

                const questionNumber = Number(
                    match[1] || match[2]
                );

                const answer = match[3].toUpperCase();

                if (
                    Number.isInteger(questionNumber) &&
                    questionNumber >= 1
                ) {
                    answerMap.set(questionNumber, answer);
                }
            }
        }

        return answerMap;
    }

    const answerKeyMap = parseAnswerKey(answerKeyLines);

    // 7. Extract options
    function extractOptionSegments(line) {

        const matches = [...line.matchAll(optionMarkerRegex)];

        if (!matches.length) {
            return null;
        }

        if (matches.length === 1 && matches[0].index !== 0) {
            return null;
        }

        return matches.map((match, index) => {

            const letter = (
                match[1] || match[2]
            ).toUpperCase();

            const contentStart =
                match.index + match[0].length;

            const nextStart = matches[index + 1]
                ? matches[index + 1].index
                : line.length;

            return {
                letter,
                text: line.slice(contentStart, nextStart).trim()
            };
        });
    }

    // 8. Find all possible numbered question lines
    const candidates = [];

    questionLines.forEach((line, index) => {

        const match = line.match(questionStartRegex);

        if (!match) {
            return;
        }

        const number = Number(match[1]);

        if (!Number.isInteger(number) || number < 1) {
            return;
        }

        candidates.push({
            index,
            number,
            text: match[2].trim()
        });
    });

    if (!candidates.length) {

        return {
            questions: [],
            totalQuestions: 0,
            validQuestions: 0,
            needsReview: 0,
            answerKeyDetected,
            message: "No numbered questions found."
        };
    }

    // 9. Select the strongest consecutive numbering sequence.
    // Example:
    // 1, 2, 3, 4, 1, 2, 3
    // Select 1, 2, 3, 4 rather than treating all lines as questions.

    const sequences = [];

    let currentSequence = [];

    for (const candidate of candidates) {

        if (
            currentSequence.length === 0 ||
            candidate.number ===
                currentSequence[currentSequence.length - 1].number + 1
        ) {

            currentSequence.push(candidate);

        } else {

            sequences.push(currentSequence);

            currentSequence = [candidate];

        }
    }

    if (currentSequence.length) {
        sequences.push(currentSequence);
    }

    // Prefer the longest sequence.
    // If tied, prefer the sequence beginning at question 1.
    sequences.sort((a, b) => {

        if (b.length !== a.length) {
            return b.length - a.length;
        }

        if (a[0].number === 1 && b[0].number !== 1) {
            return -1;
        }

        if (b[0].number === 1 && a[0].number !== 1) {
            return 1;
        }

        return a[0].index - b[0].index;
    });

    const questionStarts = sequences[0];

    // Reject isolated or unreliable numbering.
    if (questionStarts.length < 2) {

        return {
            questions: [],
            totalQuestions: 0,
            validQuestions: 0,
            needsReview: 0,
            answerKeyDetected,
            message: "Could not identify a reliable consecutive question sequence."
        };
    }

    // 10. Parse individual question blocks
    const questions = [];

    for (let i = 0; i < questionStarts.length; i++) {

        const start = questionStarts[i].index;

        const end = questionStarts[i + 1]?.index
            ?? questionLines.length;

        const block = questionLines.slice(start, end);

        const questionNumber = questionStarts[i].number;

        const firstLineMatch = block[0].match(questionStartRegex);

        const questionTextLines = firstLineMatch[2].trim()
            ? [firstLineMatch[2].trim()]
            : [];

        const optionMap = new Map();

        let currentOption = null;

        let inlineCorrectLetter = null;

        for (const originalLine of block.slice(1)) {

            let line = originalLine;

            // Inline answer
            const answerMatch = line.match(answerRegex);

            if (answerMatch) {

                inlineCorrectLetter =
                    answerMatch[1].toUpperCase();

                line = line.replace(answerRegex, " ").trim();
            }

            if (!line) {
                continue;
            }

            // Options
            const optionSegments = extractOptionSegments(line);

            if (optionSegments) {

                for (const segment of optionSegments) {

                    const letter = segment.letter;

                    const text = segment.text;

                    if (optionMap.has(letter)) {

                        optionMap.set(
                            letter,
                            `${optionMap.get(letter)} ${text}`.trim()
                        );

                    } else {

                        optionMap.set(letter, text);

                    }

                    currentOption = letter;
                }

                continue;
            }

            // Continuation
            if (currentOption) {

                const existing = optionMap.get(currentOption) || "";

                optionMap.set(
                    currentOption,
                    `${existing} ${line}`.trim()
                );

            } else {

                questionTextLines.push(line);

            }
        }

        // 11. Match answer key
        const separateAnswer =
            answerKeyMap.get(questionNumber) || null;

        let correctLetter = inlineCorrectLetter;

        const issues = [];

        if (
            separateAnswer &&
            inlineCorrectLetter &&
            separateAnswer !== inlineCorrectLetter
        ) {

            issues.push(
                "Inline answer conflicts with the separate answer key."
            );
        }

        if (separateAnswer) {
            correctLetter = separateAnswer;
        }

        const questionText =
            questionTextLines.join(" ").trim();

        const options = ["A", "B", "C", "D"].map(
            letter => optionMap.get(letter) || ""
        );

        // 12. Validate
        if (!questionText) {
            issues.push("Question text is missing.");
        }

        if (questionText.length > 1000) {
            issues.push("Question text exceeds 1000 characters.");
        }

        if (options.some(option => !option)) {
            issues.push("One or more options are missing.");
        }

        if (!correctLetter) {

            issues.push(
                answerKeyDetected
                    ? "Correct answer not found in the question or answer key."
                    : "Correct answer is missing."
            );
        }

        questions.push({

            questionNumber,

            questionText,

            options,

            correctAnswer: correctLetter
                ? correctLetter.charCodeAt(0) - 65
                : null,

            answerLabel: correctLetter,

            marks: 1,

            issues,

            isValid: issues.length === 0

        });
    }

    // 13. Summary
    const validQuestions =
        questions.filter(question => question.isValid).length;

    return {

        questions,

        totalQuestions: questions.length,

        validQuestions,

        needsReview: questions.length - validQuestions,

        answerKeyDetected,

        answerKeyEntries: answerKeyMap.size,

        message: "Question parsing completed."

    };
}

module.exports = { parseMcqText };
