
const mongoose = require("mongoose");

// ==========================================
// MCQ QUESTION SCHEMA
// ==========================================

const questionSchema = new mongoose.Schema({
    questionText: {
        type: String,
        required: true,
        trim: true,
        maxlength: 1000
    },

    options: {
        type: [String],
        required: true,
        validate: {
            validator: function (options) {
                return (
                    options.length === 4 &&
                    options.every(
                        option =>
                            typeof option === "string" &&
                            option.trim().length > 0
                    )
                );
            },
            message: "Every question must have exactly 4 non-empty options."
        }
    },

    correctAnswer: {
        type: Number,
        required: true,
        min: 0,
        max: 3,
        validate: {
            validator: Number.isInteger,
            message: "Correct answer must be an integer."
        }
    },

    marks: {
        type: Number,
        required: true,
        min: 1,
        default: 1,
        validate: {
            validator: Number.isInteger,
            message: "Question marks must be an integer."
        }
    }
});

// ==========================================
// MAIN EXAM SCHEMA
// ==========================================

const examSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: true,
            trim: true,
            maxlength: 150
        },

        subject: {
            type: String,
            required: true,
            trim: true,
            maxlength: 100
        },

        description: {
            type: String,
            trim: true,
            default: "",
            maxlength: 1000
        },

        duration: {
            type: Number,
            required: true,
            min: 1,
            validate: {
                validator: Number.isInteger,
                message: "Duration must be an integer."
            }
        },

        totalMarks: {
            type: Number,
            required: true,
            min: 1,
            validate: {
                validator: Number.isInteger,
                message: "Total marks must be an integer."
            }
        },

        questions: {
            type: [questionSchema],
            required: true,
            validate: [
                {
                    validator: questions =>
                        questions.length >= 1 &&
                        questions.length <= 100,
                    message: "An exam must contain between 1 and 100 questions."
                },
                {
                    validator: function (questions) {
                        const calculatedMarks = questions.reduce(
                            (total, question) =>
                                total + question.marks,
                            0
                        );

                        return calculatedMarks === this.totalMarks;
                    },
                    message: "Total marks must equal the sum of question marks."
                }
            ]
        },

        status: {
            type: String,
            enum: ["draft", "published"],
            default: "draft"
        },

        // ==========================================
        // RESULT VISIBILITY CONTROL
        // ==========================================

        resultsReleased: {
            type: Boolean,
            default: false
        },

        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        publishedAt: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
);

const Exam = mongoose.model("Exam", examSchema);

module.exports = Exam;
