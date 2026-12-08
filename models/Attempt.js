
const mongoose = require("mongoose");

const answerSchema = new mongoose.Schema({
    questionId: {
        type: mongoose.Schema.Types.ObjectId,
        required: true
    },

    selectedAnswer: {
        type: Number,
        min: 0,
        max: 3,
        default: null,
        validate: {
            validator: value =>
                value === null || Number.isInteger(value),
            message: "Selected answer must be an integer."
        }
    }
});

const attemptSchema = new mongoose.Schema(
    {
        student: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        exam: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Exam",
            required: true
        },

        answers: {
            type: [answerSchema],
            default: [],
            validate: {
                validator: answers => {
                    const ids = answers.map(answer =>
                        answer.questionId.toString()
                    );

                    return new Set(ids).size === ids.length;
                },
                message: "Duplicate question answers are not allowed."
            }
        },

        score: {
            type: Number,
            default: 0,
            min: 0,
            validate: {
                validator: Number.isInteger,
                message: "Score must be an integer."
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

        status: {
            type: String,
            enum: ["in-progress", "submitted"],
            default: "in-progress"
        },

        submissionLockAt: {
            type: Date,
            default: null
        },

        startedAt: {
            type: Date,
            default: Date.now
        },

        expiresAt: {
            type: Date,
            required: true
        },

        submittedAt: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
);

// Only one in-progress attempt per student per exam.
// Submitted attempts do not conflict with future attempts.
attemptSchema.index(
    { student: 1, exam: 1 },
    {
        unique: true,
        partialFilterExpression: {
            status: "in-progress"
        }
    }
);

attemptSchema.index({
    status: 1,
    expiresAt: 1
});

const Attempt = mongoose.model("Attempt", attemptSchema);

module.exports = Attempt;
