
const multer = require("multer");
const path = require("path");

const upload = multer({

    storage: multer.memoryStorage(),

    limits: {
        fileSize: 10 * 1024 * 1024,
        files: 1,
        fields: 3,
        fieldSize: 5 * 1024 * 1024
    },

    fileFilter: (req, file, cb) => {

        const extension = path
            .extname(file.originalname)
            .toLowerCase();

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
                error.code === "LIMIT_FILE_SIZE" ||
                error.code === "LIMIT_FIELD_VALUE"
                    ? 413
                    : 400;

            return res.status(status).json({

                success: false,

                message:
                    error.code === "LIMIT_FILE_SIZE"
                        ? "PDF size must not exceed 10 MB."
                        : error.code === "LIMIT_FIELD_VALUE"
                            ? "Extracted text is too large."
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
