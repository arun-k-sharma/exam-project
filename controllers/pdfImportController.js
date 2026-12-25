
const { PDFParse } = require("pdf-parse");
const { parseMcqText } = require("../utils/questionParser");
const Exam = require("../models/Exam");

// ==========================================
// 1. PREVIEW PDF TEXT
// ==========================================

const previewPdfText = async (req, res) => {

    if (!req.file) {
        return res.status(400).json({
            success: false,
            message: "Please select a PDF file."
        });
    }

    // Verify actual PDF signature.
    const fileSignature = req.file.buffer
        .subarray(0, 5)
        .toString();

    if (fileSignature !== "%PDF-") {
        return res.status(400).json({
            success: false,
            message: "The uploaded file is not a valid PDF."
        });
    }

    let parser;

    try {

        parser = new PDFParse({
            data: req.file.buffer
        });

        // Extract original embedded PDF text.
        // Automatic OCR replacement is intentionally disabled.
        const result = await parser.getText();

        const extractedText = (result.text || "").trim();

        if (!extractedText) {
            return res.status(422).json({
                success: false,
                message:
                    "This PDF has no selectable text. Image-only PDFs need a separate OCR review process."
            });
        }

        // Parse original extracted text.
        const parsedResult = parseMcqText(extractedText);

        return res.status(200).json({

            success: true,

            message: "PDF text extracted. Please review the questions.",

            filename: req.file.originalname,

            characterCount: extractedText.length,

            extractionMethod: "embedded-text",

            text: extractedText,

            questions: parsedResult.questions,

            totalQuestions: parsedResult.totalQuestions,

            validQuestions: parsedResult.validQuestions,

            needsReview: parsedResult.needsReview,

            answerKeyDetected: parsedResult.answerKeyDetected,

            warning:
                "Automatic OCR is disabled to prevent false question detection. Hindi characters may still need manual correction."

        });

    } catch (error) {

        console.error("PDF Extraction Error:", error);

        return res.status(422).json({
            success: false,
            message: "Unable to extract text from this PDF."
        });

    } finally {

        if (parser) {
            try {
                await parser.destroy();
            } catch (error) {
                console.error("PDF cleanup error:", error);
            }
        }

    }
};


// ==========================================
// 2. SAVE IMPORTED QUESTIONS AS EXAM DRAFT
// ==========================================

const saveImportedExam = async (req, res) => {

    try {

        const {
            title,
            subject,
            description,
            duration,
            questions
        } = req.body;

        // Validate basic exam details.
        if (
            typeof title !== "string" ||
            typeof subject !== "string" ||
            !title.trim() ||
            !subject.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Exam title and subject are required."
            });
        }

        if (
            title.trim().length > 150 ||
            subject.trim().length > 100
        ) {
            return res.status(400).json({
                success: false,
                message: "Exam title or subject is too long."
            });
        }

        if (
            description !== undefined &&
            (
                typeof description !== "string" ||
                description.length > 1000
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid exam description."
            });
        }

        // Validate duration.
        const examDuration = Number(duration);

        if (
            String(duration ?? "").trim() === "" ||
            !Number.isSafeInteger(examDuration) ||
            examDuration < 1
        ) {
            return res.status(400).json({
                success: false,
                message: "Duration must be a positive integer."
            });
        }

        // Validate question count.
        if (
            !Array.isArray(questions) ||
            questions.length < 1 ||
            questions.length > 100
        ) {
            return res.status(400).json({
                success: false,
                message: "An exam must contain between 1 and 100 questions."
            });
        }

        // Validate and sanitize questions.
        const validatedQuestions = [];

        for (const question of questions) {

            if (
                !question ||
                typeof question.questionText !== "string" ||
                !question.questionText.trim() ||
                question.questionText.trim().length > 1000 ||
                !Array.isArray(question.options) ||
                question.options.length !== 4 ||
                question.options.some(
                    option =>
                        typeof option !== "string" ||
                        !option.trim()
                )
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Please check question text and all four options."
                });
            }

            const correctAnswer = Number(question.correctAnswer);
            const marks = Number(question.marks);

            if (
                String(question.correctAnswer ?? "").trim() === "" ||
                !Number.isInteger(correctAnswer) ||
                correctAnswer < 0 ||
                correctAnswer > 3
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Every question must have a valid correct answer."
                });
            }

            if (
                String(question.marks ?? "").trim() === "" ||
                !Number.isSafeInteger(marks) ||
                marks < 1
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Every question must have valid positive marks."
                });
            }

            validatedQuestions.push({

                questionText: question.questionText.trim(),

                options: question.options.map(
                    option => option.trim()
                ),

                correctAnswer,

                marks

            });

        }

        // Calculate total marks on the server.
        const totalMarks = validatedQuestions.reduce(
            (total, question) => total + question.marks,
            0
        );

        if (!Number.isSafeInteger(totalMarks)) {
            return res.status(400).json({
                success: false,
                message: "Total marks exceed the allowed limit."
            });
        }

        // Create exam draft.
        const exam = await Exam.create({

            title: title.trim(),

            subject: subject.trim(),

            description: description?.trim() || "",

            duration: examDuration,

            questions: validatedQuestions,

            totalMarks,

            createdBy: req.session.user.id,

            status: "draft"

        });

        return res.status(201).json({

            success: true,

            message: "Exam draft created successfully.",

            examId: exam._id,

            totalQuestions: validatedQuestions.length,

            totalMarks,

            redirectUrl: "/admin/exams"

        });

    } catch (error) {

        console.error("Save Imported Exam Error:", error);

        const isValidationError =
            error.name === "ValidationError" ||
            error.name === "CastError";

        return res.status(isValidationError ? 400 : 500).json({

            success: false,

            message: isValidationError
                ? error.message
                : "Unable to save exam. Please try again."

        });

    }

};


module.exports = {
    previewPdfText,
    saveImportedExam
};
