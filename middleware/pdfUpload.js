const multer = require("multer");
const path = require("path");

const upload = multer({
    storage: multer.memoryStorage(),

    limits: {
        fileSize: 10 * 1024 * 1024, // 10 MB
        files: 1
    },

    fileFilter: (req, file, cb) => {
        const extension = path.extname(file.originalname).toLowerCase();

        if (
            file.mimetype !== "application/pdf" &&
            extension !== ".pdf"
        ) {
            return cb(new Error("Only PDF files are allowed."));
        }

        cb(null, true);
    }
});

const uploadQuestionPaper = (req, res, next) => {

    upload.single("questionPaper")(req, res, (error) => {

        if (!error) {
            return next();
        }

        if (error instanceof multer.MulterError) {

            const status =
                error.code === "LIMIT_FILE_SIZE" ? 413 : 400;

            return res.status(status).json({
                success: false,
                message:
                    error.code === "LIMIT_FILE_SIZE"
                        ? "PDF size must not exceed 10 MB."
                        : "Unable to upload PDF."
            });
        }

        return res.status(400).json({
            success: false,
            message: error.message || "Invalid PDF upload."
        });
    });
};

module.exports = uploadQuestionPaper;