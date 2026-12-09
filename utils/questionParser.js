
function parseMcqText(rawText) {

    // 1. Normalize PDF text
    const lines = String(rawText || "")
        .replace(/\r\n?/g, "\n")
        .replace(/\f/g, "\n")
        .replace(/\u00A0/g, " ")
        .split("\n")
        .map(line => line.replace(/\s+/g, " ").trim())
        .filter(Boolean);

    // 2. Detect separate answer-key section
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

    // 3. Recognize question numbering
    const questionStartRegex =
        /^(?:(?:Q(?:uestion)?\.?\s*)(?:No\.?\s*)?)?\(?(\d{1,3})\)?\s*[.):]\s*(.*)$/i;

    // 4. Recognize option formats
    // A. / A) / (A) / A: / Option A)
    const optionMarkerRegex =
        /(?:^|\s)(?:Option\s*)?(?:\(([A-D])\)|([A-D])\s*[.):])\s*/gi;

    // 5. Recognize inline answers
    const answerRegex =
        /\b(?:correct\s*answer|answer|ans)\s*(?:is\s*)?[:.)-]?\s*\(?([A-D])\)?\b/i;

    // 6. Parse separate answer-key entries
    // Supports:
    // 1. B
    // 2-A
    // 3) D
    // (4) C
    // 5 B
    // 1. B, 2. A, 3. D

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

    // 7. Extract option segments
    function extractOptionSegments(line) {

        const matches = [
            ...line.matchAll(optionMarkerRegex)
        ];

        if (matches.length === 0) {
            return null;
        }

        // A single option marker must start the line.
        // Multiple markers may indicate inline options.
        if (matches.length === 1 && matches[0].index !== 0) {
            return null;
        }

        return matches.map((match, index) => {

            const letter = (match[1] || match[2]).toUpperCase();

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

    // 8. Find question starting lines
    const questionStarts = [];

    questionLines.forEach((line, index) => {

        if (questionStartRegex.test(line)) {
            questionStarts.push(index);
        }

    });

    if (questionStarts.length === 0) {

        return {
            questions: [],
            totalQuestions: 0,
            validQuestions: 0,
            needsReview: 0,
            answerKeyDetected,
            message: "No numbered questions found."
        };
    }

    const questions = [];

    // 9. Process individual question blocks
    for (let i = 0; i < questionStarts.length; i++) {

        const start = questionStarts[i];

        const end = questionStarts[i + 1] ?? questionLines.length;

        const block = questionLines.slice(start, end);

        const match = block[0].match(questionStartRegex);

        const questionNumber = Number(match[1]);

        const questionTextLines = match[2].trim()
            ? [match[2].trim()]
            : [];

        const optionMap = new Map();

        let currentOption = null;

        let inlineCorrectLetter = null;

        // Process remaining lines
        for (const originalLine of block.slice(1)) {

            let line = originalLine;

            // Check inline answer
            const answerMatch = line.match(answerRegex);

            if (answerMatch) {

                inlineCorrectLetter =
                    answerMatch[1].toUpperCase();

                line = line.replace(answerRegex, " ").trim();
            }

            if (!line) {
                continue;
            }

            // Check options
            const optionSegments =
                extractOptionSegments(line);

            if (optionSegments) {

                for (const segment of optionSegments) {

                    const letter = segment.letter;

                    const text = segment.text;

                    if (optionMap.has(letter)) {

                        const existing = optionMap.get(letter);

                        optionMap.set(
                            letter,
                            `${existing} ${text}`.trim()
                        );

                    } else {

                        optionMap.set(letter, text);

                    }

                    currentOption = letter;
                }

                continue;
            }

            // Continuation of an option or question
            if (currentOption) {

                const existing = optionMap.get(currentOption);

                optionMap.set(
                    currentOption,
                    `${existing} ${line}`.trim()
                );

            } else {

                questionTextLines.push(line);

            }
        }

        // 10. Match separate answer key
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

        // Separate answer key takes precedence
        if (separateAnswer) {
            correctLetter = separateAnswer;
        }

        const questionText =
            questionTextLines.join(" ").trim();

        const options = ["A", "B", "C", "D"].map(
            letter => optionMap.get(letter) || ""
        );

        // 11. Validate question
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

    // 12. Calculate summary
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
