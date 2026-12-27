
const fs = require("fs/promises");
const os = require("os");
const path = require("path");
const { execFile } = require("child_process");
const { promisify } = require("util");

const execFileAsync = promisify(execFile);

const { parseMcqText } = require("../utils/questionParser");
const Exam = require("../models/Exam");

const MAX_EXTRACTED_TEXT_LENGTH = 5 * 1024 * 1024;
const MAX_PDF_SIZE = 10 * 1024 * 1024;


// ==========================================
// 1. PREVIEW PDF TEXT USING POPPLER
// ==========================================

const previewPdfText = async (req, res) => {

    let tempDir;

    try {

        // 1. Check uploaded PDF

        if (!req.file || !req.file.buffer) {
            return res.status(400).json({
                success: false,
                message: "Please upload a PDF file."
            });
        }

        if (req.file.size > MAX_PDF_SIZE) {
            return res.status(413).json({
                success: false,
                message: "PDF file is too large. Maximum size is 10 MB."
            });
        }


        // 2. Validate PDF signature

        const fileSignature = req.file.buffer
            .subarray(0, 5)
            .toString();

        if (fileSignature !== "%PDF-") {
            return res.status(400).json({
                success: false,
                message: "The uploaded file is not a valid PDF."
            });
        }


        // 3. Create temporary directory

        tempDir = await fs.mkdtemp(
            path.join(os.tmpdir(), "exam-pdf-")
        );

        const inputPath = path.join(tempDir, "input.pdf");
        const outputPath = path.join(tempDir, "output.txt");


        // 4. Save uploaded PDF temporarily

        await fs.writeFile(inputPath, req.file.buffer);


        // 5. Extract text using Poppler

        const popplerExecutable =
            process.env.POPPLER_PDFTOTEXT_PATH || "pdftotext";

        await execFileAsync(
            popplerExecutable,
            [
                "-layout",
                "-enc",
                "UTF-8",
                inputPath,
                outputPath
            ],
            {
                windowsHide: true,
                timeout: 60000,
                maxBuffer: 10 * 1024 * 1024
            }
        );


        // 6. Read extracted text

        let extractedText = await fs.readFile(
            outputPath,
            "utf8"
        );

        extractedText = extractedText.trim();


        // 7. Get original filename safely

        const originalFilename = String(
            req.file.originalname || "question-paper.pdf"
        ).replace(/\\/g, "/");

        const filename = path.posix
            .basename(originalFilename)
            .slice(0, 255);


        // 8. Validate extracted text

        if (extractedText.length > MAX_EXTRACTED_TEXT_LENGTH) {
            return res.status(413).json({
                success: false,
                message: "Extracted PDF text is too large."
            });
        }

        if (!extractedText) {
            return res.status(422).json({
                success: false,
                message: "No selectable text found in this PDF. Scanned PDFs require OCR."
            });
        }


        // 9. Parse MCQ questions

        const parsedResult = parseMcqText(extractedText);


        // 10. Return preview

        return res.status(200).json({

            success: true,

            message: "PDF text extracted successfully using Poppler. Please review the questions.",

            filename,

            characterCount: extractedText.length,

            extractionMethod: "poppler-pdftotext",

            text: extractedText,

            questions: parsedResult.questions,

            totalQuestions: parsedResult.totalQuestions,

            validQuestions: parsedResult.validQuestions,

            needsReview: parsedResult.needsReview,

            answerKeyDetected: parsedResult.answerKeyDetected,

            answerKeyEntries: parsedResult.answerKeyEntries || 0,

            warning:
                "Please review all extracted Hindi characters, questions, options and answers before saving. Scanned PDFs require OCR."

        });

    } catch (error) {

        console.error("Poppler PDF Extraction Error:", error);

        if (error.code === "ENOENT") {
            return res.status(500).json({
                success: false,
                message: "Poppler pdftotext was not found. Please install Poppler and configure its PATH."
            });
        }

        if (error.killed) {
            return res.status(422).json({
                success: false,
                message: "PDF text extraction timed out. Please try another PDF."
            });
        }

        return res.status(422).json({
            success: false,
            message: "Unable to extract text from this PDF."
        });

    } finally {

        // 11. Delete temporary files

        if (tempDir) {

            try {

                await fs.rm(tempDir, {
                    recursive: true,
                    force: true
                });

            } catch (cleanupError) {

                console.error(
                    "Temporary PDF cleanup error:",
                    cleanupError
                );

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


        // Validate title and subject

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


        // Validate description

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


        // Validate duration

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


        // Validate questions count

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


        // Validate individual questions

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


            // Validate correct answer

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


            // Validate marks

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


            // Add validated question

            validatedQuestions.push({

                questionText: question.questionText.trim(),

                options: question.options.map(
                    option => option.trim()
                ),

                correctAnswer,

                marks

            });

        }


        // Calculate total marks on server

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


        // Create exam draft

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


        // Success response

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


// ==========================================
// 3. EXPORT CONTROLLERS
// ==========================================

module.exports = {
    previewPdfText,
    saveImportedExam
};
